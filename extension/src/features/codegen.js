// JSON to TypeScript / Zod. Ported from the website's generators in
// apps/web/lib/tools/json-validator/ (type-inference.ts, typescript-generator.ts, zod-generator.ts).
// Differences from the website: keys that aren't valid identifiers are quoted, type names never start
// with a digit, arrays of unions are parenthesized, and declarations are exported.
import { createElementFactory, wireCopyButton } from "./dom.js";
import { appendHighlighted } from "./highlight.js";

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

function isPlainObject(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toPascalCase(key) {
	const name = key
		.split(/[^a-zA-Z0-9]+/)
		.filter(Boolean)
		.map(part => part.charAt(0).toUpperCase() + part.slice(1))
		.join("");
	if (!name) return "Value";
	return /^\d/.test(name) ? `Type${name}` : name;
}

function singularize(word) {
	if (/[^aeiou]ies$/i.test(word)) return `${word.slice(0, -3)}y`;
	if (/(ses|xes|ches|shes|zes)$/i.test(word)) return word.slice(0, -2);
	if (/s$/i.test(word) && !/ss$/i.test(word)) return word.slice(0, -1);
	return word;
}

function typeSignature(type) {
	if (type.kind === "array") return `array<${typeSignature(type.items)}>`;
	if (type.kind === "union") return `union<${type.options.map(typeSignature).sort().join("|")}>`;
	if (type.kind === "object") return `ref<${type.ref}>`;
	return type.kind;
}

function unionOf(types) {
	if (types.length === 0) return { kind: "unknown" };
	const options = [...new Map(types.map(type => [typeSignature(type), type])).values()];
	return options.length === 1 ? options[0] : { kind: "union", options };
}

/** Infers named object shapes (children before parents) plus the root type. */
export function inferShapes(value, rootName = "Root") {
	const shapes = [];
	const signatureToName = new Map();
	const usedNames = new Set();

	function register(desiredName, properties) {
		const signature = properties
			.map(property => `${JSON.stringify(property.key)}${property.optional ? "?" : ""}:${typeSignature(property.type)}`)
			.sort()
			.join(",");
		const existing = signatureToName.get(signature);
		if (existing) return { kind: "object", ref: existing };

		const base = toPascalCase(desiredName);
		let name = base;
		for (let suffix = 2; usedNames.has(name); suffix++) name = `${base}${suffix}`;
		usedNames.add(name);
		signatureToName.set(signature, name);
		shapes.push({ name, properties });
		return { kind: "object", ref: name };
	}

	/** Merges every object in an array into one shape; keys missing from some of them become optional. */
	function mergeObjects(objects, desiredName) {
		const valuesByKey = new Map();
		for (const object of objects) {
			for (const [key, child] of Object.entries(object)) {
				if (!valuesByKey.has(key)) valuesByKey.set(key, []);
				valuesByKey.get(key).push(child);
			}
		}
		const properties = [...valuesByKey].map(([key, values]) => ({
			key,
			type: unionOf(values.map(child => infer(child, key))),
			optional: values.length < objects.length,
		}));
		return register(desiredName, properties);
	}

	function inferItems(items, itemName) {
		if (items.length > 0 && items.every(isPlainObject)) return mergeObjects(items, itemName);
		return unionOf(items.map(item => infer(item, itemName)));
	}

	function infer(node, desiredName) {
		if (node === null) return { kind: "null" };
		if (Array.isArray(node)) return { kind: "array", items: inferItems(node, singularize(desiredName)) };
		if (typeof node !== "object") return { kind: typeof node };
		return register(
			desiredName,
			Object.entries(node).map(([key, child]) => ({ key, type: infer(child, key), optional: false })),
		);
	}

	const rootIsArray = Array.isArray(value);
	const root = rootIsArray ? inferItems(value, rootName) : infer(value, rootName);
	return { shapes, root, rootIsArray };
}

function renderKey(key) {
	return IDENTIFIER.test(key) ? key : JSON.stringify(key);
}

function renderTypeScript(type) {
	if (type.kind === "object") return type.ref;
	if (type.kind === "union") return type.options.map(renderTypeScript).join(" | ");
	if (type.kind === "array") {
		const items = renderTypeScript(type.items);
		return type.items.kind === "union" ? `(${items})[]` : `${items}[]`;
	}
	return type.kind;
}

export function generateTypeScript(value, rootName = "Root") {
	const { shapes, root, rootIsArray } = inferShapes(value, rootName);
	const blocks = shapes.map(shape => {
		const lines = shape.properties.map(({ key, optional, type }) => `  ${renderKey(key)}${optional ? "?" : ""}: ${renderTypeScript(type)};\n`);
		return `export interface ${shape.name} {\n${lines.join("")}}`;
	});

	if (rootIsArray) blocks.push(`export type ${rootName}List = ${renderTypeScript({ kind: "array", items: root })};`);
	else if (root.kind !== "object") blocks.push(`export type ${rootName} = ${renderTypeScript(root)};`);
	return blocks.join("\n\n");
}

function renderZod(type) {
	if (type.kind === "object") return `${type.ref}Schema`;
	if (type.kind === "array") return `z.array(${renderZod(type.items)})`;
	if (type.kind === "union") return `z.union([${type.options.map(renderZod).join(", ")}])`;
	return `z.${type.kind}()`;
}

export function generateZod(value, rootName = "Root") {
	const { shapes, root, rootIsArray } = inferShapes(value, rootName);
	const declare = (name, schema) => `export const ${name}Schema = ${schema};\nexport type ${name} = z.infer<typeof ${name}Schema>;`;

	const blocks = [`import { z } from "zod";`];
	for (const shape of shapes) {
		const lines = shape.properties.map(({ key, optional, type }) => {
			// A plain "__proto__" key in an object literal sets the prototype instead of a property.
			const renderedKey = key === "__proto__" ? `["__proto__"]` : renderKey(key);
			return `  ${renderedKey}: ${renderZod(type)}${optional ? ".optional()" : ""},\n`;
		});
		blocks.push(declare(shape.name, `z.object({\n${lines.join("")}})`));
	}

	if (rootIsArray) blocks.push(declare(`${rootName}List`, renderZod({ kind: "array", items: root })));
	else if (root.kind !== "object") blocks.push(declare(rootName, renderZod(root)));
	return blocks.join("\n\n");
}

const LANGUAGES = [
	{ label: "TypeScript", generate: generateTypeScript },
	{ label: "Zod", generate: generateZod },
];

export function mount(container, value) {
	const el = createElementFactory(container);
	const bar = el("div", "jd-tool-bar");
	const picker = el("div", "jd-mode-toggle");
	const copyBtn = el("button", "jd-btn", "Copy code");
	const output = el("pre", "jd-raw");
	const cache = new Map();

	const buttons = LANGUAGES.map(language => {
		const btn = el("button", "jd-btn", language.label);
		btn.addEventListener("click", () => show(language));
		return btn;
	});

	function show(language) {
		if (!cache.has(language)) cache.set(language, language.generate(value));
		output.textContent = "";
		appendHighlighted(output, cache.get(language));
		buttons.forEach((btn, index) => btn.classList.toggle("jd-active", LANGUAGES[index] === language));
	}

	wireCopyButton(copyBtn, () => output.textContent);
	picker.append(...buttons);
	bar.append(picker, copyBtn);
	show(LANGUAGES[0]);
	container.append(bar, output);
}
