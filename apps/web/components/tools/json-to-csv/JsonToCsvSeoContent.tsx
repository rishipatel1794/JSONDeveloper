import Link from "next/link";

const SECTIONS = [
	{
		title: "What this converter expects",
		body: "The input must be a JSON array of objects — each object becomes one CSV row. Anything else (a single object, a primitive, or an array of non-objects) is reported as an error rather than guessed at, since there'd be no sensible way to derive columns from it.",
	},
	{
		title: "How nested objects are handled",
		body: "Nested objects are flattened into dot-notation columns — for example, address: { city: \"London\" } becomes a column named address.city. Nested arrays are kept as-is and written into a single cell as JSON text rather than exploded into extra rows, since there's no universally correct way to turn a one-to-many relationship into flat rows.",
	},
	{
		title: "Columns come from every row, not just the first",
		body: "If some objects have keys that others don't, the column list is still the union of every key seen across the whole array. Rows missing a given key simply get an empty cell for it, so one inconsistent object early in the array can't silently drop a column that later rows actually use.",
	},
	{
		title: "Delimiters and escaping",
		body: "Choose comma, semicolon, or tab as the delimiter — semicolon is useful for spreadsheets configured for locales where comma is the decimal separator. Any cell containing the chosen delimiter, a double quote, or a line break is automatically wrapped in quotes with internal quotes doubled, matching the CSV escaping rules spreadsheet software expects.",
	},
	{
		title: "Opening the result in Excel or Google Sheets",
		body: "Download the CSV and open it directly, or copy it and paste as values. If a column of numbers (like a zip code or an ID) displays with a leading zero stripped or in scientific notation, that's the spreadsheet application reinterpreting the text on import — the CSV cell itself is unaffected, so no conversion step here can prevent it.",
	},
	{
		title: "Is my data uploaded anywhere?",
		body: "No. Parsing the JSON and building the CSV both happen locally in your browser — nothing is sent to a server, so it's safe to use with real records.",
	},
];

export function JsonToCsvSeoContent() {
	return (
		<section className="border-t border-border">
			<div className="container mx-auto max-w-3xl px-4 py-16">
				<h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Understanding JSON to CSV conversion</h2>

				<div className="mt-6 space-y-6">
					{SECTIONS.map(section => (
						<div key={section.title}>
							<h3 className="text-base font-semibold text-foreground">{section.title}</h3>
							<p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{section.body}</p>
						</div>
					))}
				</div>

				<p className="mt-6 text-sm leading-relaxed text-muted-foreground">
					Need to inspect or reshape the JSON itself before converting it? Try the{" "}
					<Link href="/visualizer" className="text-primary hover:underline">
						JSON Visualizer
					</Link>{" "}
					to explore its structure as a tree or table first.
				</p>
			</div>
		</section>
	);
}
