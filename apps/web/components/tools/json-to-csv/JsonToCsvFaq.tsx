import { Accordion } from "@/components/ui/Accordion";

export const FAQ_ITEMS = [
	{
		question: "Why does it say my JSON can't be converted?",
		answer:
			"This converter only accepts a JSON array of objects at the root — each object becomes a row. A single object, a plain array of numbers or strings, or an empty array can't be converted, since there's no consistent way to derive rows and columns from them.",
	},
	{
		question: "What happens to nested objects?",
		answer:
			"They're flattened into dot-notation column names, e.g. a nested address.city field becomes its own column, rather than being dropped or stringified.",
	},
	{
		question: "What happens to nested arrays inside each object?",
		answer:
			"They're written into a single cell as JSON text (e.g. [\"admin\",\"editor\"]) instead of being split into extra rows or columns, since CSV has no native way to represent a one-to-many relationship.",
	},
	{
		question: "Can I use a semicolon instead of a comma?",
		answer: "Yes — the delimiter selector supports comma, semicolon, and tab, so you can match what your spreadsheet locale or downstream tool expects.",
	},
	{
		question: "Will this work if some objects are missing fields that others have?",
		answer:
			"Yes. The column list is built from every key seen across the whole array, not just the first object, so rows missing a particular key get an empty cell for it instead of the column being silently dropped.",
	},
	{
		question: "Is this free, and does my data get uploaded?",
		answer: "Yes, it's free with no sign-up, and the conversion runs entirely in your browser — your JSON is never sent to a server.",
	},
];

export function JsonToCsvFaq() {
	return (
		<section id="faq" className="scroll-mt-16 border-t border-border">
			<div className="container mx-auto max-w-3xl px-4 py-16">
				<h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Frequently asked questions</h2>

				<div className="mt-8">
					<Accordion items={FAQ_ITEMS} />
				</div>
			</div>
		</section>
	);
}
