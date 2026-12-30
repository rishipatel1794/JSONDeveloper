// Small DOM helpers shared by the lazily loaded viewer tools. Everything goes through textContent,
// never innerHTML, so nothing from a JSON response can be interpreted as markup.

/** Creates elements from `container`'s own document, which keeps the tools testable outside a browser. */
export function createElementFactory(container) {
	const doc = container.ownerDocument;
	return (tag, className, text) => {
		const node = doc.createElement(tag);
		if (className) node.className = className;
		if (tag === "button") node.type = "button";
		if (text !== undefined) node.textContent = text;
		return node;
	};
}

/** Wires a button to copy whatever `getText` returns, reporting the outcome in the button's own label. */
export function wireCopyButton(button, getText) {
	const label = button.textContent;
	button.addEventListener("click", async () => {
		try {
			await button.ownerDocument.defaultView.navigator.clipboard.writeText(getText());
			button.textContent = "Copied!";
		} catch {
			button.textContent = "Copy failed";
			button.classList.add("jd-error-flash");
		}
		setTimeout(() => {
			button.textContent = label;
			button.classList.remove("jd-error-flash");
		}, 1800);
	});
}
