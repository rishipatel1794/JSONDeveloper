// Structural side-by-side diff: object key order is ignored, and array items are aligned so that
// inserting one element doesn't mark every later element as changed.
import { createElementFactory } from "./dom.js";
import { appendHighlighted } from "./highlight.js";

const MAX_ALIGN_CELLS = 1_000_000;
const MAX_ROWS = 3000;
const CONTEXT_ROWS = 3;

function isObject(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Serializes with sorted keys, so equal data gives equal text regardless of key order. */
function canonical(value) {
	if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
	if (isObject(value)) {
		const entries = Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`);
		return `{${entries.join(",")}}`;
	}
	return JSON.stringify(value);
}

/** Exact longest common subsequence of two ranges, as index pairs. Returns none if the ranges are too large. */
function commonSubsequence(a, fromA, toA, b, fromB, toB) {
	const rows = toA - fromA;
	const cols = toB - fromB;
	if (rows === 0 || cols === 0 || rows * cols > MAX_ALIGN_CELLS) return [];

	const width = cols + 1;
	const lengths = new Uint32Array((rows + 1) * width); // LCS length of each pair of suffixes
	for (let i = rows - 1; i >= 0; i--) {
		for (let j = cols - 1; j >= 0; j--) {
			lengths[i * width + j] =
				a[fromA + i] === b[fromB + j]
					? lengths[(i + 1) * width + j + 1] + 1
					: Math.max(lengths[(i + 1) * width + j], lengths[i * width + j + 1]);
		}
	}

	const matches = [];
	let i = 0;
	let j = 0;
	while (i < rows && j < cols) {
		if (a[fromA + i] === b[fromB + j]) matches.push([fromA + i++, fromB + j++]);
		else if (lengths[(i + 1) * width + j] >= lengths[i * width + j + 1]) i++;
		else j++;
	}
	return matches;
}

/** Items appearing exactly once on each side, reduced to the longest run that is in order on both (patience diff). */
function uniqueAnchors(a, b, start, endA, endB) {
	const indexUnique = (items, end) => {
		const positions = new Map();
		for (let index = start; index < end; index++) positions.set(items[index], positions.has(items[index]) ? -1 : index);
		return positions;
	};
	const inA = indexUnique(a, endA);
	const inB = indexUnique(b, endB);

	const tails = []; // tails[n] ends the best increasing run of length n + 1
	for (const [text, i] of inA) {
		const j = inB.get(text) ?? -1;
		if (i < 0 || j < 0) continue;
		let low = 0;
		let high = tails.length;
		while (low < high) {
			const middle = (low + high) >> 1;
			if (tails[middle].j < j) low = middle + 1;
			else high = middle;
		}
		tails[low] = { i, j, previous: tails[low - 1] };
	}

	const anchors = [];
	for (let node = tails.at(-1); node; node = node.previous) anchors.push([node.i, node.j]);
	return anchors.reverse();
}

/** Pairs up array items as [leftIndex, rightIndex]; undefined marks an item that exists on one side only. */
function alignArrays(left, right) {
	const a = left.map(canonical);
	const b = right.map(canonical);
	let start = 0;
	while (start < a.length && start < b.length && a[start] === b[start]) start++;
	let endA = a.length;
	let endB = b.length;
	while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
		endA--;
		endB--;
	}

	const pairs = [];
	for (let index = 0; index < start; index++) pairs.push([index, index]);

	// Items between two exact matches are paired by position, so an edited item shows as edited.
	const pairGap = (fromA, toA, fromB, toB) => {
		for (let offset = 0; offset < Math.max(toA - fromA, toB - fromB); offset++) {
			pairs.push([fromA + offset < toA ? fromA + offset : undefined, fromB + offset < toB ? fromB + offset : undefined]);
		}
	};

	let gapA = start;
	let gapB = start;
	const closeGap = (toA, toB) => {
		for (const [i, j] of commonSubsequence(a, gapA, toA, b, gapB, toB)) {
			pairGap(gapA, i, gapB, j);
			pairs.push([i, j]);
			gapA = i + 1;
			gapB = j + 1;
		}
		pairGap(gapA, toA, gapB, toB);
	};

	// The exact alignment is quadratic, so large ranges are first split at items unique to both sides.
	if ((endA - start) * (endB - start) > MAX_ALIGN_CELLS) {
		for (const [i, j] of uniqueAnchors(a, b, start, endA, endB)) {
			closeGap(i, j);
			pairs.push([i, j]);
			gapA = i + 1;
			gapB = j + 1;
		}
	}
	closeGap(endA, endB);

	for (let offset = 0; endA + offset < a.length; offset++) pairs.push([endA + offset, endB + offset]);
	return pairs;
}

/**
 * Returns display rows ({ kind, left, right }) plus counts of differing values.
 * kind is "same", "changed", "added" or "removed"; the absent side of a row is undefined.
 */
export function diffJson(leftRoot, rightRoot) {
	const rows = [];
	const counts = { added: 0, removed: 0, changed: 0 };
	const indent = depth => "  ".repeat(depth);
	const linesOf = (value, prefix, depth) => (prefix + JSON.stringify(value, null, 2)).split("\n").map(line => indent(depth) + line);

	function addRows(kind, leftLines, rightLines) {
		counts[kind]++;
		for (let index = 0; index < Math.max(leftLines.length, rightLines.length); index++) {
			rows.push({ kind, left: leftLines[index], right: rightLines[index] });
		}
	}

	function same(text) {
		rows.push({ kind: "same", left: text, right: text });
	}

	function visit(left, right, prefix, depth) {
		if (Array.isArray(left) && Array.isArray(right)) {
			same(`${indent(depth)}${prefix}[`);
			for (const [leftIndex, rightIndex] of alignArrays(left, right)) {
				if (leftIndex === undefined) addRows("added", [], linesOf(right[rightIndex], "", depth + 1));
				else if (rightIndex === undefined) addRows("removed", linesOf(left[leftIndex], "", depth + 1), []);
				else visit(left[leftIndex], right[rightIndex], "", depth + 1);
			}
			same(`${indent(depth)}]`);
		} else if (isObject(left) && isObject(right)) {
			same(`${indent(depth)}${prefix}{`);
			for (const key of Object.keys(left)) {
				const keyPrefix = `${JSON.stringify(key)}: `;
				if (Object.hasOwn(right, key)) visit(left[key], right[key], keyPrefix, depth + 1);
				else addRows("removed", linesOf(left[key], keyPrefix, depth + 1), []);
			}
			for (const key of Object.keys(right)) {
				if (!Object.hasOwn(left, key)) addRows("added", [], linesOf(right[key], `${JSON.stringify(key)}: `, depth + 1));
			}
			same(`${indent(depth)}}`);
		} else if (left === right) {
			same(`${indent(depth)}${prefix}${JSON.stringify(left)}`);
		} else {
			addRows("changed", linesOf(left, prefix, depth), linesOf(right, prefix, depth));
		}
	}

	visit(leftRoot, rightRoot, "", 0);
	return { rows, counts };
}

/** Splits rows into visible runs and collapsible runs of unchanged rows far from any difference. */
function groupRows(rows) {
	const visible = new Uint8Array(rows.length);
	rows.forEach((row, index) => {
		if (row.kind === "same") return;
		visible.fill(1, Math.max(0, index - CONTEXT_ROWS), index + CONTEXT_ROWS + 1);
	});

	const groups = [];
	for (let index = 0; index < rows.length; index++) {
		const collapsed = visible[index] === 0;
		const last = groups.at(-1);
		if (last?.collapsed === collapsed) last.rows.push(rows[index]);
		else groups.push({ collapsed, rows: [rows[index]] });
	}
	return groups;
}

const MARKERS = { same: [" ", " "], changed: ["~", "~"], added: [" ", "+"], removed: ["-", " "] };

export function mount(container, value) {
	const el = createElementFactory(container);
	const input = el("textarea", "jd-input jd-diff-input");
	input.placeholder = "Paste the JSON to compare with this page";
	input.spellcheck = false;
	input.setAttribute("aria-label", "JSON to compare");
	const bar = el("div", "jd-tool-bar");
	const compareBtn = el("button", "jd-btn jd-primary", "Compare");
	const status = el("div", "jd-tool-status");
	status.setAttribute("role", "status");
	const output = el("div", "jd-diff");

	function renderRow(row) {
		const [leftMarker, rightMarker] = MARKERS[row.kind];
		const node = el("div", `jd-diff-row jd-diff-${row.kind}`);
		const cell = (text, marker) => {
			if (text === undefined) return el("div", "jd-diff-cell jd-diff-blank");
			const cellNode = el("div", "jd-diff-cell", `${marker} `);
			appendHighlighted(cellNode, text);
			return cellNode;
		};
		node.append(cell(row.left, leftMarker), cell(row.right, rightMarker));
		return node;
	}

	function compare() {
		output.replaceChildren();
		status.classList.remove("jd-tool-error");

		let other;
		try {
			other = JSON.parse(input.value);
		} catch (error) {
			status.textContent = input.value.trim() ? `The pasted text isn't valid JSON: ${error.message}` : "Paste some JSON first.";
			status.classList.add("jd-tool-error");
			return;
		}

		const { rows, counts } = diffJson(value, other);
		if (counts.added + counts.removed + counts.changed === 0) {
			status.textContent = "No differences. Object key order is ignored.";
			return;
		}
		status.textContent = `${counts.changed} changed, ${counts.added} added, ${counts.removed} removed`;

		const header = el("div", "jd-diff-row jd-diff-header");
		header.append(el("div", "jd-diff-cell", "This page"), el("div", "jd-diff-cell", "Pasted JSON"));
		output.append(header);

		let remaining = MAX_ROWS;
		for (const group of groupRows(rows)) {
			if (remaining <= 0) {
				status.textContent += `. Showing the first ${MAX_ROWS.toLocaleString()} lines`;
				break;
			}
			if (group.collapsed) {
				const expandBtn = el("button", "jd-diff-expand", `Show ${group.rows.length.toLocaleString()} unchanged ${group.rows.length === 1 ? "line" : "lines"}`);
				// Expands in batches so one click on a huge unchanged run can't freeze the page.
				expandBtn.addEventListener("click", () => {
					expandBtn.before(...group.rows.splice(0, MAX_ROWS).map(renderRow));
					if (group.rows.length === 0) expandBtn.remove();
					else expandBtn.textContent = `Show ${group.rows.length.toLocaleString()} more unchanged lines`;
				});
				output.append(expandBtn);
				remaining--;
			} else {
				output.append(...group.rows.slice(0, remaining).map(renderRow));
				remaining -= group.rows.length;
			}
		}
	}

	compareBtn.addEventListener("click", compare);
	input.addEventListener("keydown", event => {
		if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) compare();
	});

	bar.append(compareBtn, status);
	container.append(input, bar, output);
	input.focus();
}
