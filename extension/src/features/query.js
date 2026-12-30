// Query engine behind the Filter tool: plain text search, or a JSONPath / jq-style path when the query
// starts with "$" or ".". Paths are parsed by hand and never evaluated as JavaScript.

const MAX_VISITED = 2_000_000;
const NAME = /[\w$\-\u0080-\uffff]+/y;
const NUMBER = /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const OPERATOR = /==|!=|<=|>=|<|>|contains\b/y;

/** Recursive-descent parser producing a list of steps: { descend, selectors }. */
class PathParser {
	constructor(text) {
		this.text = text;
		this.pos = 0;
	}

	fail(message) {
		throw new Error(`${message} at character ${this.pos + 1}`);
	}

	skipSpace() {
		while (/\s/.test(this.text[this.pos] ?? "")) this.pos++;
	}

	/** Consumes `token` (after any whitespace) if it comes next. */
	take(token) {
		this.skipSpace();
		if (!this.text.startsWith(token, this.pos)) return false;
		this.pos += token.length;
		return true;
	}

	expect(token) {
		if (!this.take(token)) this.fail(`Expected "${token}"`);
	}

	match(regex) {
		regex.lastIndex = this.pos;
		const found = regex.exec(this.text);
		if (!found) return undefined;
		this.pos = regex.lastIndex;
		return found[0];
	}

	parseQuery() {
		if (this.text[this.pos] === "$") this.pos++;
		if (this.text.slice(this.pos) === ".") return []; // "." and "$." both mean the root
		const steps = this.parseSteps();
		this.skipSpace();
		if (this.pos < this.text.length) this.fail(`Unexpected "${this.text[this.pos]}"`);
		return steps;
	}

	parseSteps() {
		const steps = [];
		for (;;) {
			const next = this.text[this.pos];
			if (next === "[") {
				steps.push({ descend: false, selectors: this.parseBracket() });
			} else if (next === ".") {
				this.pos++;
				const descend = this.text[this.pos] === ".";
				if (descend) this.pos++;
				if (this.text[this.pos] === "[") {
					steps.push({ descend, selectors: this.parseBracket() });
				} else if (this.text[this.pos] === "*") {
					this.pos++;
					steps.push({ descend, selectors: [{ type: "all" }] });
				} else {
					const name = this.match(NAME);
					if (name === undefined) this.fail("Expected a key name");
					steps.push({ descend, selectors: [{ type: "key", key: name }] });
				}
			} else {
				return steps;
			}
		}
	}

	parseBracket() {
		this.expect("[");
		if (this.take("]")) return [{ type: "all" }]; // jq-style .items[]
		const selectors = [];
		do selectors.push(this.parseSelector());
		while (this.take(","));
		this.expect("]");
		return selectors;
	}

	parseSelector() {
		if (this.take("*")) return { type: "all" };
		if (this.take("?")) return { type: "filter", test: this.parseOr() };
		this.skipSpace();
		const quote = this.text[this.pos];
		if (quote === '"' || quote === "'") return { type: "key", key: this.parseString() };

		const start = this.parseInteger();
		if (this.take(":")) return { type: "slice", start, end: this.parseInteger() };
		if (start === undefined) this.fail("Expected an index, a quoted key, * or a ?(filter)");
		return { type: "index", index: start };
	}

	parseInteger() {
		this.skipSpace();
		const digits = this.match(/-?\d+/y);
		return digits === undefined ? undefined : Number(digits);
	}

	parseString() {
		const quote = this.text[this.pos++];
		let result = "";
		while (this.pos < this.text.length) {
			const char = this.text[this.pos++];
			if (char === quote) return result;
			result += char === "\\" ? (this.text[this.pos++] ?? "") : char;
		}
		return this.fail("Unclosed quote");
	}

	parseOr() {
		let left = this.parseAnd();
		while (this.take("||")) {
			const [a, b] = [left, this.parseAnd()];
			left = node => a(node) || b(node);
		}
		return left;
	}

	parseAnd() {
		let left = this.parseCondition();
		while (this.take("&&")) {
			const [a, b] = [left, this.parseCondition()];
			left = node => a(node) && b(node);
		}
		return left;
	}

	parseCondition() {
		if (this.take("(")) {
			const inner = this.parseOr();
			this.expect(")");
			return inner;
		}
		this.skipSpace();
		if (this.text[this.pos] === "!" && this.text[this.pos + 1] !== "=") {
			this.pos++;
			const inner = this.parseCondition();
			return node => !inner(node);
		}

		const left = this.parseOperand();
		this.skipSpace();
		const operator = this.match(OPERATOR);
		if (!operator) {
			if (!left.isPath) this.fail("Expected a comparison");
			return node => left.read(node) !== undefined; // [?(@.key)] tests that the key exists
		}
		const right = this.parseOperand();
		return node => compare(left.read(node), operator, right.read(node));
	}

	parseOperand() {
		if (this.take("@")) {
			const steps = this.parseSteps();
			return { isPath: true, read: value => runSteps(value, steps)[0]?.value };
		}
		this.skipSpace();
		const quote = this.text[this.pos];
		if (quote === '"' || quote === "'") return literal(this.parseString());
		const number = this.match(NUMBER);
		if (number !== undefined) return literal(Number(number));
		const word = this.match(/true|false|null/y);
		if (word !== undefined) return literal(JSON.parse(word));
		return this.fail("Expected @, a number, a quoted string, true, false or null");
	}
}

function literal(value) {
	return { isPath: false, read: () => value };
}

function compare(left, operator, right) {
	if (operator === "==") return left === right;
	if (operator === "!=") return left !== right;
	if (operator === "contains") return typeof left === "string" && left.toLowerCase().includes(String(right).toLowerCase());
	const comparable = typeof left === typeof right && (typeof left === "number" || typeof left === "string");
	if (!comparable) return false;
	if (operator === "<") return left < right;
	if (operator === "<=") return left <= right;
	if (operator === ">") return left > right;
	return left >= right;
}

export function isContainer(value) {
	return typeof value === "object" && value !== null;
}

/** Results link to their parent instead of carrying a path string, so only displayed rows pay for formatting. */
function childrenOf(node) {
	if (Array.isArray(node.value)) return node.value.map((value, key) => ({ value, key, parent: node }));
	if (isContainer(node.value)) return Object.entries(node.value).map(([key, value]) => ({ value, key, parent: node }));
	return [];
}

/** Visits a node and everything beneath it in document order. */
function walk(root, visit) {
	const stack = [root];
	while (stack.length > 0) {
		const node = stack.pop();
		visit(node);
		const children = childrenOf(node);
		for (let index = children.length - 1; index >= 0; index--) stack.push(children[index]);
	}
}

function select(node, selector) {
	const { value } = node;
	switch (selector.type) {
		case "all":
			return childrenOf(node);
		case "filter":
			return childrenOf(node).filter(child => selector.test(child.value));
		case "key":
			return isContainer(value) && !Array.isArray(value) && Object.hasOwn(value, selector.key)
				? [{ value: value[selector.key], key: selector.key, parent: node }]
				: [];
		case "index": {
			if (!Array.isArray(value)) return [];
			const index = selector.index < 0 ? value.length + selector.index : selector.index;
			return index >= 0 && index < value.length ? [{ value: value[index], key: index, parent: node }] : [];
		}
		default:
			return Array.isArray(value) ? childrenOf(node).slice(selector.start, selector.end) : [];
	}
}

function runSteps(value, steps) {
	let current = [{ value }];
	let visited = 0;
	const count = () => {
		if (++visited > MAX_VISITED) throw new Error("This query matches too much. Try a more specific path");
	};

	for (const step of steps) {
		const next = [];
		const apply = node => {
			count();
			for (const selector of step.selectors) {
				for (const match of select(node, selector)) next.push(match);
			}
		};
		for (const node of current) {
			if (step.descend) walk(node, apply);
			else apply(node);
		}
		current = next;
	}
	return current;
}

function searchText(value, text) {
	const needle = text.toLowerCase();
	const matches = [];
	walk({ value }, node => {
		const inKey = typeof node.key === "string" && node.key.toLowerCase().includes(needle);
		if (inKey || (!isContainer(node.value) && String(node.value).toLowerCase().includes(needle))) matches.push(node);
	});
	return matches;
}

/** Runs a query and returns matching nodes. Throws an Error with a readable message for an invalid path. */
export function runQuery(value, query) {
	const text = query.trim();
	if (!text) return [];
	if (text[0] !== "$" && text[0] !== ".") return searchText(value, text);
	return runSteps(value, new PathParser(text).parseQuery());
}

/** Quotes text the way PathParser.parseString reads it: a backslash makes the next character literal. */
export function quote(text) {
	return `"${text.replace(/[\\"]/g, "\\$&")}"`;
}

/** Formats a key as a path step: .name, or ["odd-key"] when it isn't a plain identifier. */
export function formatKey(key) {
	return /^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `[${quote(key)}]`;
}

export function formatPath(node) {
	const parts = [];
	for (let current = node; current.parent; current = current.parent) {
		const { key } = current;
		parts.push(typeof key === "number" ? `[${key}]` : formatKey(key));
	}
	return `$${parts.reverse().join("")}`;
}
