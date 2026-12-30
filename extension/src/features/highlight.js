// Syntax coloring for the Code and Diff tools. Colors come from the active theme's CSS variables, so
// switching themes recolors text that is already on screen.

// One token per match: a quoted string, a word, or a number.
const TOKEN = /"(?:\\.|[^"\\])*"|[A-Za-z_$][\w$]*|-?\d[\w.+-]*/g;
const KEYWORDS = new Set(["export", "import", "from", "interface", "type", "const", "typeof"]);
const PRIMITIVES = new Set(["string", "number", "boolean", "unknown"]);
const MAX_LENGTH = 200_000; // beyond this, thousands of extra elements cost more than color is worth

function classify(token, next) {
	if (/^\]?\??:/.test(next)) return "jd-key";
	if (token[0] === '"') return "jd-value jd-string";
	if (/^[-\d]/.test(token)) return "jd-value jd-number";
	if (token === "true" || token === "false") return "jd-value jd-boolean";
	if (token === "null") return "jd-value jd-null";
	if (KEYWORDS.has(token)) return "jd-token-keyword";
	if (PRIMITIVES.has(token)) return "jd-token-primitive";
	return /^[A-Z]/.test(token) ? "jd-token-type" : undefined;
}

/** Appends JSON, TypeScript or Zod source to `target` as colored text. Its textContent is always exactly `text`. */
export function appendHighlighted(target, text) {
	if (text.length > MAX_LENGTH) {
		target.append(text);
		return;
	}
	const parts = [];
	let plainFrom = 0;
	for (const match of text.matchAll(TOKEN)) {
		const token = match[0];
		const end = match.index + token.length;
		const className = classify(token, text.slice(end, end + 3));
		if (!className) continue;
		const span = target.ownerDocument.createElement("span");
		span.className = className;
		span.textContent = token;
		parts.push(text.slice(plainFrom, match.index), span);
		plainFrom = end;
	}
	parts.push(text.slice(plainFrom));
	// Appended through a fragment: spreading a large list into append() can exceed the argument limit.
	const fragment = target.ownerDocument.createDocumentFragment();
	for (const part of parts) if (part !== "") fragment.append(part);
	target.append(fragment);
}
