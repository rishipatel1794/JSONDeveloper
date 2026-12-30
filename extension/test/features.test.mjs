import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { JSDOM } from "jsdom";

import { generateTypeScript, generateZod } from "../src/features/codegen.js";
import { diffJson, mount as mountDiff } from "../src/features/diff.js";
import { appendHighlighted } from "../src/features/highlight.js";
import { mount as mountFilter } from "../src/features/filter.js";
import { formatPath, runQuery } from "../src/features/query.js";
import { buildQuery, collectLists, starterQueries, suggest } from "../src/features/suggest.js";

const STORE = {
	items: [
		{ name: "pen", price: 2, tags: ["a"] },
		{ name: "book", price: 12 },
		{ name: "cup", price: 7, "odd-key": null },
	],
	owner: { name: "Sam" },
};
const values = query => runQuery(STORE, query).map(node => node.value);

describe("filter", () => {
	it("supports keys, indexes, slices, wildcards and recursive descent", () => {
		assert.deepEqual(values("$.owner.name"), ["Sam"]);
		assert.deepEqual(values(".items[].name"), ["pen", "book", "cup"]);
		assert.deepEqual(values("$.items[-1].name"), ["cup"]);
		assert.deepEqual(values("$.items[0:2].price"), [2, 12]);
		assert.deepEqual(values("$.items[0,2].price"), [2, 7]);
		assert.deepEqual(values("$..name"), ["pen", "book", "cup", "Sam"]);
		assert.deepEqual(values("$.items[2]['odd-key']"), [null]);
		assert.deepEqual(values("$"), [STORE]);
		assert.deepEqual(values("."), [STORE]);
	});

	it("supports filter expressions", () => {
		assert.deepEqual(values("$.items[?(@.price < 10)].name"), ["pen", "cup"]);
		assert.deepEqual(values("$.items[?(@.price > 5 && @.name != 'cup')].name"), ["book"]);
		assert.deepEqual(values("$.items[?(@.price == 2 || @.price == 12)].name"), ["pen", "book"]);
		assert.deepEqual(values("$.items[?(@.tags)].name"), ["pen"]);
		assert.deepEqual(values("$.items[?(!@.tags)].name"), ["book", "cup"]);
	});

	it("reports invalid paths, and never resolves inherited properties", () => {
		for (const query of ["$.items[", "$.items[?(@.price <)]", "$x", "$.items[abc]", "$.a.."]) {
			assert.throws(() => runQuery(STORE, query), /at character \d+/, query);
		}
		assert.deepEqual(values("$.constructor"), []);
	});

	it("searches keys and values as plain text and formats paths", () => {
		assert.deepEqual(runQuery(STORE, "SAM").map(formatPath), ["$.owner.name"]);
		assert.deepEqual(runQuery(STORE, "odd-").map(formatPath), ['$.items[2]["odd-key"]']);
	});

	it("shows results as inert text", () => {
		const { document, KeyboardEvent } = new JSDOM("<div></div>").window;
		const container = document.querySelector("div");
		mountFilter(container, { html: "<img src=x>" }, { buildTreeNode: () => assert.fail("text results have nothing to open") });
		const input = container.querySelector("input");
		input.value = "$.html";
		input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
		assert.equal(container.querySelectorAll(".jd-result-row").length, 1);
		assert.equal(container.querySelector("img"), null);
	});
});

describe("filter suggestions", () => {
	const queries = text => suggest(STORE, text).map(item => item.query);

	it("completes keys from the data", () => {
		assert.deepEqual(queries("$.ow"), ["$.owner"]);
		assert.deepEqual(queries("$."), ["$.items", "$.owner"]);
		assert.ok(queries("$.items[*].").includes("$.items[*].price"));
		assert.ok(queries("$.items[2].od").includes('$.items[2]["odd-key"]'));
		assert.deepEqual(queries("$..pr"), ["$..price"]);
	});

	it("offers next steps for a list, and fields inside a filter", () => {
		assert.ok(queries("$.items").includes("$.items[*]"));
		assert.deepEqual(queries("$.items[?(@.pr"), ["$.items[?(@.price"]);
		assert.deepEqual(queries("$.items[?(@.price > 5 && @.na"), ["$.items[?(@.price > 5 && @.name"]);
	});

	it("turns plain words into a path that finds that key everywhere", () => {
		assert.deepEqual(queries("PRI"), ["$..price"]);
		assert.deepEqual(queries("nothing-like-this"), []);
	});

	it("only offers starter examples that find something", () => {
		for (const data of [STORE, [{ id: 1 }, { id: 2 }], { a: { b: 1 } }]) {
			const starters = starterQueries(data);
			assert.ok(starters.length > 0);
			for (const { query } of starters) assert.ok(runQuery(data, query).length > 0, query);
		}
	});

	it("builds working filters from the form's choices", () => {
		const [list] = collectLists(STORE);
		assert.equal(list.path, "$.items");
		assert.deepEqual([...list.fields.keys()], ["name", "price", "odd-key"]);
		const build = (field, operator, value, show) => buildQuery({ list, field, operator, value, show });
		assert.deepEqual(values(build("price", "<", "10", "name")), ["pen", "cup"]);
		assert.deepEqual(values(build("name", "contains", "OO", "name")), ["book"]);
		assert.deepEqual(values(build("name", "==", "cup", "price")), [7]);
		assert.deepEqual(values(build("odd-key", "exists", "", "name")), ["cup"]);
		assert.deepEqual(values(build("odd-key", "missing", "", "name")), ["pen", "book"]);
		assert.deepEqual(runQuery([{ n: 'say "hi" \\' }], buildQuery({ list: { path: "$", fields: new Map([["n", { types: new Set(["string"]) }]]) }, field: "n", operator: "==", value: 'say "hi" \\', show: "" })).length, 1);
	});
});

describe("codegen", () => {
	it("marks missing keys optional and quotes keys that are not identifiers", () => {
		const code = generateTypeScript(STORE);
		assert.match(code, /export interface Item \{/);
		assert.match(code, /tags\?: string\[\];/);
		assert.match(code, /"odd-key"\?: null;/);
		assert.match(code, /items: Item\[\];/);
	});

	it("handles array roots, mixed arrays and names starting with a digit", () => {
		assert.equal(generateTypeScript([1, "a"]), "export type RootList = (number | string)[];");
		assert.equal(generateTypeScript([]), "export type RootList = unknown[];");
		assert.match(generateTypeScript({ "2fa": { on: true } }), /"2fa": Type2fa;/);
	});

	it("generates Zod schemas with children declared before parents", () => {
		const code = generateZod(STORE);
		assert.ok(code.indexOf("ItemSchema =") < code.indexOf("RootSchema ="));
		assert.match(code, /"odd-key": z\.null\(\)\.optional\(\),/);
		assert.match(code, /items: z\.array\(ItemSchema\),/);
	});
});

describe("highlight", () => {
	it("colors tokens without changing the text", () => {
		const { document } = new JSDOM("<pre></pre>").window;
		const pre = document.querySelector("pre");
		const text = `${JSON.stringify({ "a: b": 'x " <b>', n: -1.5e3, t: true, z: null }, null, 2)}\n${generateZod(STORE)}`;
		appendHighlighted(pre, text);
		assert.equal(pre.textContent, text);
		assert.equal(pre.querySelector("b"), null);
		const classOf = token => [...pre.querySelectorAll("span")].find(span => span.textContent === token)?.className;
		assert.equal(classOf('"a: b"'), "jd-key");
		assert.equal(classOf("-1500"), "jd-value jd-number");
		assert.equal(classOf("null"), "jd-value jd-null");
		assert.equal(classOf("export"), "jd-token-keyword");
	});
});

describe("diff", () => {
	it("ignores object key order", () => {
		assert.deepEqual(diffJson({ a: 1, b: [{ c: 1, d: 2 }] }, { b: [{ d: 2, c: 1 }], a: 1 }).counts, { added: 0, removed: 0, changed: 0 });
	});

	it("counts changed, added and removed values", () => {
		assert.deepEqual(diffJson({ a: 1, b: 2 }, { a: "1", c: { d: 1 } }).counts, { added: 1, removed: 1, changed: 1 });
	});

	it("aligns arrays around insertions, removals and edits", () => {
		assert.deepEqual(diffJson([1, 2, 3], [0, 1, 2, 3]).counts, { added: 1, removed: 0, changed: 0 });
		assert.deepEqual(diffJson([1, 2, 3, 4], [1, 3, 4]).counts, { added: 0, removed: 1, changed: 0 });
		const edited = diffJson([{ id: 1, n: "a" }, { id: 2, n: "b" }], [{ id: 1, n: "z" }, { id: 2, n: "b" }]);
		assert.deepEqual(edited.counts, { added: 0, removed: 0, changed: 1 });
	});

	it("aligns large arrays with edits far apart", () => {
		const left = Array.from({ length: 5000 }, (_, id) => ({ id, group: id % 7 }));
		const right = structuredClone(left);
		right.splice(5, 1);
		right[4000].group = "edited";
		assert.deepEqual(diffJson(left, right).counts, { added: 0, removed: 1, changed: 1 });
	});

	it("reconstructs both documents from its rows", () => {
		const left = [5, { a: [1, 2, 3], b: {} }, 7, 8, "x"];
		const right = [{ a: [2, 3, 9], c: [] }, 7, 10, 8];
		const { rows } = diffJson(left, right);
		const strip = text => text.replace(/[\s,]/g, "");
		const side = name => strip(rows.map(row => row[name] ?? "").join(""));
		assert.equal(side("left"), strip(JSON.stringify(left)));
		assert.equal(side("right"), strip(JSON.stringify(right)));
	});

	it("reports invalid pasted JSON instead of throwing", () => {
		const { document } = new JSDOM("<div></div>").window;
		const container = document.querySelector("div");
		mountDiff(container, { a: 1 });
		container.querySelector("textarea").value = "{nope";
		container.querySelector("button").click();
		assert.match(container.querySelector(".jd-tool-error").textContent, /isn't valid JSON/);
	});
});
