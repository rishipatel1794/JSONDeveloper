// Filter tab: a search box with suggestions, a form that writes the path for you, and the results.
import { createElementFactory, wireCopyButton } from "./dom.js";
import { formatPath, isContainer, runQuery } from "./query.js";
import { NO_VALUE_OPERATORS, buildQuery, collectLists, operatorsFor, starterQueries, suggest } from "./suggest.js";

const MAX_ROWS = 200;
const DEBOUNCE_MS = 200;
const PREVIEW_LENGTH = 200;

function describe(value) {
	if (Array.isArray(value)) return `[${value.length}]`;
	if (isContainer(value)) return `{${Object.keys(value).length}}`;
	const text = JSON.stringify(value);
	return text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}…` : text;
}

function typeName(value) {
	if (value === null) return "null";
	return Array.isArray(value) ? "array" : typeof value;
}

function createSuggestionButton(el, { query, hint }, onPick) {
	const btn = el("button", "jd-suggestion");
	btn.append(el("span", "jd-suggestion-query", query), el("span", "jd-suggestion-hint", hint));
	btn.addEventListener("click", () => onPick(query));
	return btn;
}

/** "In [list] where [field] [condition] [value] show [field]". Returns undefined if the page has no lists. */
function createBuilder(el, value, onChange) {
	const lists = collectLists(value);
	if (lists.length === 0) return undefined;

	const node = el("div", "jd-builder");
	const createSelect = label => {
		const select = el("select", "jd-input");
		select.setAttribute("aria-label", label);
		return select;
	};
	const fill = (select, options) => {
		select.replaceChildren(
			...options.map(([id, label]) => {
				const option = el("option", "", label);
				option.value = id;
				return option;
			}),
		);
	};

	const listSelect = createSelect("List to filter");
	const fieldSelect = createSelect("Field to check");
	const operatorSelect = createSelect("Condition");
	const showSelect = createSelect("What to show");
	const valueInput = el("input", "jd-input");
	valueInput.type = "text";
	valueInput.placeholder = "value";
	valueInput.setAttribute("aria-label", "Value to compare with");
	const samples = el("datalist");
	samples.id = "jd-builder-samples";
	valueInput.setAttribute("list", samples.id);

	const currentList = () => lists[Number(listSelect.value)];

	function updateOperators() {
		const field = currentList().fields.get(fieldSelect.value);
		fill(operatorSelect, operatorsFor(field));
		fill(samples, [...field.samples].map(sample => [String(sample), String(sample)]));
		valueInput.value = "";
		updateValueVisibility();
	}

	function updateValueVisibility() {
		valueInput.hidden = NO_VALUE_OPERATORS.has(operatorSelect.value);
	}

	function updateFields() {
		const keys = [...currentList().fields.keys()];
		fill(fieldSelect, keys.map(key => [key, key]));
		fill(showSelect, [["", "whole item"], ...keys.map(key => [`key:${key}`, key])]);
		updateOperators();
	}

	function emit() {
		onChange(
			buildQuery({
				list: currentList(),
				field: fieldSelect.value,
				operator: operatorSelect.value,
				value: valueInput.value,
				show: showSelect.value.slice("key:".length),
			}),
		);
	}

	const updates = [
		[listSelect, "change", updateFields],
		[fieldSelect, "change", updateOperators],
		[operatorSelect, "change", updateValueVisibility],
		[showSelect, "change", () => {}],
		[valueInput, "input", () => {}],
	];
	for (const [control, event, update] of updates) {
		control.addEventListener(event, () => {
			update();
			emit();
		});
	}

	fill(listSelect, lists.map((list, index) => [String(index), list.path === "$" ? "this list" : list.path.slice(2)]));
	updateFields();
	node.append("Build a filter: in", listSelect, "where", fieldSelect, operatorSelect, valueInput, samples, "show", showSelect);
	return node;
}

/** A result row. Objects and lists open into a tree, which is only built when first opened. */
function createResult(el, match, buildTreeNode) {
	const { value } = match;
	const openable = isContainer(value) && Object.keys(value).length > 0;
	const row = el(openable ? "button" : "div", "jd-result-row");
	const toggle = el("span", "jd-toggle", openable ? "▸" : " ");
	row.append(toggle, el("span", "jd-key", formatPath(match)), el("span", `jd-value jd-${typeName(value)}`, describe(value)));

	const node = el("div");
	node.append(row);
	if (!openable) return node;

	let tree;
	row.setAttribute("aria-expanded", "false");
	row.addEventListener("click", () => {
		if (!tree) {
			tree = el("div", "jd-tree jd-result-tree");
			tree.setAttribute("role", "tree");
			tree.hidden = true;
			const entries = Array.isArray(value) ? value.entries() : Object.entries(value);
			for (const [key, child] of entries) tree.append(buildTreeNode(key, child, 0, []));
			node.append(tree);
		}
		tree.hidden = !tree.hidden;
		toggle.textContent = tree.hidden ? "▸" : "▾";
		row.setAttribute("aria-expanded", String(!tree.hidden));
	});
	return node;
}

/** `buildTreeNode` is the Tree tab's own renderer, passed in because content scripts can't export it. */
export function mount(container, value, { buildTreeNode }) {
	const el = createElementFactory(container);
	const bar = el("div", "jd-tool-bar");
	const combo = el("div", "jd-combo");
	const input = el("input", "jd-input");
	input.type = "text";
	input.spellcheck = false;
	input.autocomplete = "off";
	input.placeholder = "Search any word, or type $ to build a path";
	input.setAttribute("aria-label", "Filter JSON");
	input.setAttribute("role", "combobox");
	input.setAttribute("aria-autocomplete", "list");
	input.setAttribute("aria-controls", "jd-suggestions");
	const popup = el("div", "jd-suggestions");
	popup.id = "jd-suggestions";
	popup.setAttribute("role", "listbox");
	const copyBtn = el("button", "jd-btn", "Copy results");
	const status = el("div", "jd-tool-status");
	status.setAttribute("role", "status");
	const list = el("div", "jd-results");

	const starters = starterQueries(value);
	let matches = [];
	let timer;
	let activeIndex = -1;

	function setActive(index) {
		activeIndex = index;
		[...popup.children].forEach((option, position) => option.setAttribute("aria-selected", String(position === index)));
		const active = popup.children[index];
		if (active) {
			input.setAttribute("aria-activedescendant", active.id);
			active.scrollIntoView?.({ block: "nearest" });
		} else {
			input.removeAttribute("aria-activedescendant");
		}
	}

	function closePopup() {
		popup.hidden = true;
		popup.replaceChildren();
		input.setAttribute("aria-expanded", "false");
		setActive(-1);
	}

	function openPopup() {
		closePopup();
		const options = suggest(value, input.value).map((item, index) => {
			const option = createSuggestionButton(el, item, pick);
			option.id = `jd-suggestion-${index}`;
			option.tabIndex = -1;
			option.setAttribute("role", "option");
			option.setAttribute("aria-selected", "false");
			return option;
		});
		if (options.length === 0) return;
		popup.append(...options);
		popup.hidden = false;
		input.setAttribute("aria-expanded", "true");
	}

	function setQuery(query) {
		clearTimeout(timer);
		input.value = query;
		closePopup();
		run();
	}

	function pick(query) {
		setQuery(query);
		input.focus();
	}

	function showStarters() {
		status.textContent = starters.length > 0 ? "Not sure how to search? Pick an example made from this page:" : "Type to search keys and values.";
		list.append(...starters.map(starter => createSuggestionButton(el, starter, pick)));
	}

	function run() {
		const query = input.value.trim();
		list.replaceChildren();
		status.classList.remove("jd-tool-error");
		matches = [];
		copyBtn.disabled = true;
		if (!query) {
			showStarters();
			return;
		}

		try {
			matches = runQuery(value, query);
		} catch (error) {
			// A half-typed condition isn't a mistake yet, so say what to do instead of showing an error.
			const unfinished = /\[\?(?!.*\)\])/s.test(query);
			status.textContent = unfinished ? 'Finish the condition, for example  < 10)]  or  == "text")]' : error.message;
			status.classList.toggle("jd-tool-error", !unfinished);
			return;
		}

		copyBtn.disabled = matches.length === 0;
		const count = `${matches.length.toLocaleString()} ${matches.length === 1 ? "match" : "matches"}`;
		status.textContent = matches.length > MAX_ROWS ? `${count}, showing the first ${MAX_ROWS}` : count;
		list.append(...matches.slice(0, MAX_ROWS).map(match => createResult(el, match, buildTreeNode)));
		if (matches.length === 1) list.querySelector("button.jd-result-row")?.click(); // a lone result opens itself
	}

	input.addEventListener("input", () => {
		clearTimeout(timer);
		timer = setTimeout(() => {
			run();
			openPopup();
		}, DEBOUNCE_MS);
	});
	input.addEventListener("keydown", event => {
		const count = popup.children.length;
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			if (popup.hidden) openPopup();
			else setActive(event.key === "ArrowDown" ? (activeIndex + 1) % count : (activeIndex <= 0 ? count : activeIndex) - 1);
		} else if (event.key === "Enter") {
			setQuery(popup.children[activeIndex]?.firstChild.textContent ?? input.value);
		} else if (event.key === "Tab" && activeIndex >= 0) {
			event.preventDefault();
			setQuery(popup.children[activeIndex].firstChild.textContent);
		} else if (event.key === "Escape") {
			closePopup();
		}
	});
	input.addEventListener("blur", closePopup);
	popup.addEventListener("mousedown", event => event.preventDefault()); // keep focus so the click lands

	wireCopyButton(copyBtn, () => JSON.stringify(matches.map(match => match.value), null, 2));

	combo.append(input, popup);
	bar.append(combo, copyBtn);
	container.append(bar);
	const builder = createBuilder(el, value, setQuery);
	if (builder) container.append(builder);
	container.append(status, list);
	closePopup();
	run();
	input.focus();
}
