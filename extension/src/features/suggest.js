// Helps people who don't know path syntax: everything here is derived from the JSON on the page, so
// every suggestion refers to keys that really exist.
import { formatKey, isContainer, quote, runQuery } from "./query.js";

const MAX_SUGGESTIONS = 8;
const MAX_SAMPLED = 100; // items inspected per list or per matched set
const MAX_LISTS = 50;
const MAX_VISITED = 20_000;
const MAX_SAMPLE_VALUES = 20;

function isObject(value) {
	return isContainer(value) && !Array.isArray(value);
}

function describeValue(value) {
	if (Array.isArray(value)) return value.length === 1 ? "list of 1 item" : `list of ${value.length} items`;
	if (isObject(value)) return "object";
	if (value === null) return "null";
	return { string: "text", number: "number", boolean: "true / false" }[typeof value];
}

/** Distinct keys of the given objects, each with a hint describing the first value seen. */
function keysOf(values) {
	const keys = new Map();
	for (const value of values.slice(0, MAX_SAMPLED)) {
		if (!isObject(value)) continue;
		for (const [key, child] of Object.entries(value)) if (!keys.has(key)) keys.set(key, describeValue(child));
	}
	return keys;
}

function valuesAt(root, query) {
	try {
		return runQuery(root, query).map(node => node.value);
	} catch {
		return []; // the path is still being typed
	}
}

/** Finds every list of objects, with its simple fields and some sample values for each. */
export function collectLists(root) {
	const lists = new Map();
	let visited = 0;

	function visit(value, path) {
		if (!isContainer(value) || ++visited > MAX_VISITED) return;
		if (!Array.isArray(value)) {
			for (const [key, child] of Object.entries(value)) visit(child, path + formatKey(key));
			return;
		}
		const items = value.slice(0, MAX_SAMPLED);
		if (items.some(isObject) && (lists.has(path) || lists.size < MAX_LISTS)) {
			if (!lists.has(path)) lists.set(path, { path, fields: new Map() });
			const { fields } = lists.get(path);
			for (const item of items.filter(isObject)) {
				for (const [key, child] of Object.entries(item)) {
					if (isContainer(child)) continue;
					if (!fields.has(key)) fields.set(key, { types: new Set(), samples: new Set() });
					const field = fields.get(key);
					if (child !== null) field.types.add(typeof child);
					if (child !== null && field.samples.size < MAX_SAMPLE_VALUES) field.samples.add(child);
				}
			}
		}
		for (const item of items) visit(item, `${path}[*]`);
	}

	visit(root, "$");
	return [...lists.values()].filter(list => list.fields.size > 0);
}

function listName(path) {
	return path === "$" ? "this list" : path.replace(/^\$\.?/, "").replaceAll("[*]", "");
}

/** Ready-made examples for an empty search box. */
export function starterQueries(root) {
	const starters = [];
	const [list] = collectLists(root);
	if (list) {
		const name = listName(list.path);
		const fields = [...list.fields];
		const [firstKey] = fields.find(([, field]) => field.types.has("string")) ?? fields[0];
		starters.push({ query: `${list.path}[*]`, hint: `every item in ${name}` });
		starters.push({ query: `${list.path}[*]${formatKey(firstKey)}`, hint: `only the "${firstKey}" of each item` });
		starters.push({ query: `${list.path}[0]`, hint: `the first item in ${name}` });

		const numeric = fields.find(([key, field]) => field.types.has("number") && !/id$/i.test(key));
		if (numeric) {
			const numbers = [...numeric[1].samples].filter(sample => typeof sample === "number").sort((a, b) => a - b);
			const middle = numbers[Math.floor(numbers.length / 2)];
			starters.push({ query: `${list.path}[?(@${formatKey(numeric[0])} >= ${middle})]`, hint: `items where "${numeric[0]}" is ${middle} or more` });
		}
		const text = [...list.fields.get(firstKey).samples].find(sample => typeof sample === "string" && sample.length <= 40);
		if (text) starters.push({ query: `${list.path}[?(@${formatKey(firstKey)} == ${quote(text)})]`, hint: `items where "${firstKey}" is exactly this` });
		starters.push({ query: `$..${/^[A-Za-z_$][\w$]*$/.test(firstKey) ? firstKey : formatKey(firstKey)}`, hint: `every "${firstKey}", anywhere on the page` });
	}
	for (const [key, hint] of keysOf([root])) starters.push({ query: `$${formatKey(key)}`, hint });
	return [...new Map(starters.map(starter => [starter.query, starter])).values()].slice(0, MAX_SUGGESTIONS);
}

function matching(keys, partial) {
	const lower = partial.toLowerCase();
	return [...keys].filter(([key]) => key.toLowerCase().startsWith(lower) && key !== partial);
}

function descendantKeys(root) {
	return keysOfAll(valuesAt(root, "$..*").concat([root]));
}

function keysOfAll(values) {
	const keys = new Map();
	for (const value of values) {
		if (isObject(value)) for (const key of Object.keys(value)) keys.set(key, `every "${key}", anywhere on the page`);
	}
	return keys;
}

function descendStep(key) {
	return `$..${formatKey(key).replace(/^\./, "")}`;
}

/** Suggests full replacement queries for what has been typed so far. */
export function suggest(root, text) {
	const query = text.trimStart();
	if (!query) return [];
	let items;

	if (query[0] !== "$" && query[0] !== ".") {
		items = matching(descendantKeys(root), query.trim()).map(([key, hint]) => ({ query: descendStep(key), hint }));
		return items.slice(0, MAX_SUGGESTIONS);
	}

	// Inside an unfinished [?( ... ) filter: complete field names of the list being filtered.
	const filter = /^(.*)\[\?(?!.*\)\])(.*)$/s.exec(query);
	if (filter) {
		const partial = /^(.*?)(?:@\.?([\w$-]*))?$/s.exec(filter[2]);
		const expectsField = partial[2] !== undefined || /(^|\(|&&|\|\||!)\s*$/.test(partial[1]);
		if (!expectsField) return [];
		const opening = partial[1] === "" ? "(" : partial[1];
		items = matching(keysOf(valuesAt(root, `${filter[1] || "$"}[*]`)), partial[2] ?? "").map(([key, hint]) => ({
			query: `${filter[1]}[?${opening}@${formatKey(key)}`,
			hint,
		}));
		return items.slice(0, MAX_SUGGESTIONS);
	}

	const descend = /^(.*)\.\.([\w$-]*)$/s.exec(query);
	if (descend) {
		const base = descend[1] || "$";
		items = matching(keysOfAll(valuesAt(root, `${base}..*`).concat(valuesAt(root, base))), descend[2]).map(([key, hint]) => ({
			query: `${base}..${formatKey(key).replace(/^\./, "")}`,
			hint: base === "$" ? hint : `every "${key}" inside ${base}`,
		}));
		return items.slice(0, MAX_SUGGESTIONS);
	}

	items = [];
	const step = /^(.*)\.([\w$-]*)$/s.exec(query);
	if (step) {
		const base = step[1] || (query[0] === "." ? "" : "$");
		for (const [key, hint] of matching(keysOf(valuesAt(root, base || "$")), step[2])) items.push({ query: `${base}${formatKey(key)}`, hint });
	}

	// The path is already complete: offer what can come next.
	if (!query.endsWith(".")) {
		const found = valuesAt(root, query);
		if (found.some(Array.isArray)) {
			items.push({ query: `${query}[*]`, hint: "every item" }, { query: `${query}[0]`, hint: "the first item" }, { query: `${query}[-1]`, hint: "the last item" });
			const fields = keysOf(found.filter(Array.isArray).slice(0, MAX_SAMPLED).flatMap(list => list.slice(0, MAX_SAMPLED)));
			for (const key of fields.keys()) items.push({ query: `${query}[?(@${formatKey(key)}`, hint: `only items matching a condition on "${key}"` });
		}
		for (const [key, hint] of keysOf(found)) items.push({ query: `${query}${formatKey(key)}`, hint });
	}
	return items.slice(0, MAX_SUGGESTIONS);
}

export const NO_VALUE_OPERATORS = new Set(["true", "false", "exists", "missing"]);

/** Conditions that make sense for a field, given the types seen in the data. */
export function operatorsFor(field) {
	const operators = [];
	if (field.types.has("number")) operators.push(["==", "equals"], ["!=", "is not"], ["<", "is less than"], ["<=", "is at most"], [">", "is more than"], [">=", "is at least"]);
	else if (field.types.has("string")) operators.push(["contains", "contains"], ["==", "is exactly"], ["!=", "is not"]);
	if (field.types.has("boolean")) operators.push(["true", "is true"], ["false", "is false"]);
	return [...operators, ["exists", "is present"], ["missing", "is missing"]];
}

/** Turns the form's choices into a path. Without a value yet, the condition is left out. */
export function buildQuery({ list, field, operator, value, show }) {
	const target = `@${formatKey(field)}`;
	let condition;
	if (operator === "exists") condition = target;
	else if (operator === "missing") condition = `!${target}`;
	else if (operator === "true" || operator === "false") condition = `${target} == ${operator}`;
	else if (value.trim() !== "") {
		const numeric = list.fields.get(field).types.has("number") && Number.isFinite(Number(value));
		condition = `${target} ${operator} ${numeric ? Number(value) : quote(value)}`;
	}
	return `${list.path}[${condition ? `?(${condition})` : "*"}]${show ? formatKey(show) : ""}`;
}
