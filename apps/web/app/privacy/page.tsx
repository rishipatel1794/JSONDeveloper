import { Shield } from "lucide-react";

import { productConfig } from "@repo/config";

import { createPageMetadata } from "@/lib/seo";
import { ToolPageHeader } from "@/components/tools/shared/ToolPageHeader";

const CONTACT_EMAIL = "rishipatel1794@gmail.com";
const LAST_UPDATED = "December 29, 2026";

export const metadata = createPageMetadata({
	title: "Privacy Policy",
	description: `How ${productConfig.name} handles your data. Short version: it doesn't leave your browser.`,
	path: "/privacy",
});

const SECTIONS = [
	{
		title: "The short version",
		body: "Every tool on this site — the JSON formatter, code diff, regex tester, timestamp converter, JWT decoder, and the rest — runs entirely as JavaScript in your own browser. Whatever you paste, upload, or type into them is processed on your device and is never uploaded to a server, logged, or stored remotely.",
	},
	{
		title: "The API Client is the one exception",
		body: "Browsers can't send arbitrary cross-origin HTTP requests directly (CORS), so the API Client relays the request you build through a small proxy server purely to make the outbound network call and return the response to you. The proxy does not log request or response bodies, headers, or URLs — it exists only to forward traffic, not to inspect or retain it.",
	},
	{
		title: "What's stored on your device",
		body: "Some tools save small amounts of data locally in your browser, using localStorage or IndexedDB, so your work survives a page refresh — for example, the API Client's saved requests, or the Timestamp Converter's recent history. This data lives only in your browser, is never transmitted anywhere, and can be cleared at any time from your browser's site settings.",
	},
	{
		title: "The Chrome extension",
		body: `The ${productConfig.name} Chrome extension checks whether each page you open is a raw JSON document, and does nothing on any other page. JSON is formatted, searched, converted, and compared entirely on your device; the extension never sends it to us or anyone else, and collects no browsing history. Your display preferences are saved in Chrome's storage, which Chrome may sync between your own devices if you have sync turned on. When you choose to open JSON in our editor, it is held briefly in the extension's local storage, passed directly to the editor tab in your browser, and then deleted. The extension's use of information complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.`,
	},
	{
		title: "Analytics",
		body: "This site does not run any analytics or tracking scripts, and your usage of these tools isn't monitored.",
	},
	...(productConfig.adsenseClientId
		? [
				{
					title: "Advertising",
					body: `${productConfig.name} shows ads served by Google AdSense to help cover the cost of running these tools for free. AdSense may set cookies and use your device's advertising identifiers to measure ad performance and, if you allow it, personalize which ads you see. It does this independently of the tools on this page — pasting JSON into the formatter, for instance, has nothing to do with how ads are chosen. The first time you visit, a banner lets you choose "Accept" (personalized ads) or "Non-personalized only"; you can change that choice anytime via "Cookie preferences" in the footer. Google explains what it collects and how to opt out more broadly at https://adssettings.google.com and https://policies.google.com/technologies/partner-sites.`,
				},
			]
		: []),
	{
		title: "Server logs",
		body: "Like any web server, the hosting infrastructure may generate standard, short-lived technical logs (e.g. IP address and timestamp) for security and abuse prevention. These are operational logs, not analytics, and are not used to identify individual users or their activity.",
	},
	{
		title: "Changes to this policy",
		body: "If this policy changes, the update will be reflected on this page with a new date below. Continued use of the site after a change means you accept the revised policy.",
	},
	{
		title: "Questions",
		body: `If you have any questions about this policy, email ${CONTACT_EMAIL}.`,
	},
];

export default function PrivacyPage() {
	return (
		<main>
			<div className="container mx-auto max-w-3xl px-4 py-10">
				<ToolPageHeader icon={Shield} title="Privacy Policy" description={`Last updated ${LAST_UPDATED}.`} />

				<div className="space-y-8">
					{SECTIONS.map(section => (
						<div key={section.title}>
							<h2 className="text-lg font-semibold text-foreground">{section.title}</h2>
							<p className="mt-2 text-sm leading-relaxed text-muted-foreground">{section.body}</p>
						</div>
					))}
				</div>
			</div>
		</main>
	);
}
