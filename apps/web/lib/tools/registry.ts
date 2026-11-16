import {
	Braces,
	CalendarClock,
	Code2,
	Container,
	Database,
	FileCode2,
	FileSpreadsheet,
	Fingerprint,
	GitCompare,
	Globe,
	KeyRound,
	Regex,
	ScanText,
	Send,
	ShieldAlert,
	ShieldCheck,
	Terminal,
	Waypoints,
	Wrench,
	type LucideIcon,
} from "lucide-react";

import { productConfig } from "@repo/config";

export type CategorySlug = "json" | "api" | "regex" | "database" | "web" | "utilities" | "devops";

export interface CategoryDefinition {
	slug: CategorySlug;
	name: string;
	description: string;
	/** A few sentences of real, category-specific context shown on the category's own page — not a restatement of `description`. */
	longDescription: string;
	icon: LucideIcon;
}

export interface ToolDefinition {
	name: string;
	slug: string;
	href: string;
	description: string;
	category: CategorySlug;
	icon: LucideIcon;
	popular?: boolean;
	available?: boolean;
	/** Extra search terms beyond name/description — synonyms, abbreviations, related concepts. */
	keywords?: string[];
	/** Marks a tool for the "Recently added" section — only while `newUntil` (an ISO date) hasn't passed. */
	isNew?: boolean;
	newUntil?: string;
}

export const categories: CategoryDefinition[] = [
	{
		slug: "json",
		name: "JSON",
		description: "Format, validate, and transform JSON data.",
		longDescription:
			"JSON is the data format behind most APIs, config files, and log entries, but it's unforgiving about syntax and easy to misread when it's minified or deeply nested. These tools cover the full lifecycle: format and validate raw JSON, visualize it as a tree or graph, convert it into CSV for a spreadsheet, or generate TypeScript, Python, PHP, or Java types directly from a sample payload so your code matches the data's actual shape.",
		icon: Braces,
	},
	{
		slug: "api",
		name: "API",
		description: "Decode tokens, generate requests, and inspect responses.",
		longDescription:
			"Working with an API usually means moving between a few different representations of the same request — a curl command to share with a teammate, a JWT to decode and check the claims on, an HTTP status code to look up, and the raw JSON response to pretty-print. These tools handle each of those steps without needing a full API testing suite installed.",
		icon: KeyRound,
	},
	{
		slug: "regex",
		name: "Regex",
		description: "Test, generate, and understand regular expressions.",
		longDescription:
			"Regular expressions are compact enough to be genuinely hard to read back, including your own from a few months ago. Test a pattern against real sample text with live match highlighting, describe what you're trying to match in plain English to get a starting pattern, or paste in an existing regex to get a plain-English breakdown of what each group and token actually does.",
		icon: Regex,
	},
	{
		slug: "database",
		name: "Database",
		description: "Format and validate SQL, and convert between formats.",
		longDescription:
			"A SQL query that works is often still hard to review once it's been minified onto one line or nested a few nested subqueries deep. The SQL Formatter re-indents a query with consistent casing and line breaks so joins, subqueries, and conditions are easy to scan in a code review or a query log.",
		icon: Database,
	},
	{
		slug: "web",
		name: "Web",
		description: "Encode, decode, and format everyday web formats.",
		longDescription:
			"Before shipping a page or an API publicly, it's worth checking the parts that are easy to get wrong and hard to notice from the browser alone. The Website Security Audit checks a public URL's HTTPS setup, security headers, cookie flags, CSP, and CORS configuration, and explains what each finding means and why it matters.",
		icon: Globe,
	},
	{
		slug: "utilities",
		name: "Utilities",
		description: "Generators and converters for common dev tasks.",
		longDescription:
			"A small set of everyday tasks that don't belong to any one data format: converting between Unix timestamps and human-readable dates across timezones, and diffing two versions of code or text line-by-line to see exactly what changed.",
		icon: Wrench,
	},
	{
		slug: "devops",
		name: "DevOps",
		description: "Config generators for servers and containers.",
		longDescription:
			"Server and container config files have strict, easy-to-typo syntax and are rarely written from scratch — these generators build a starting cron schedule, .htaccess rule set, Nginx server block, or docker-compose.yml from a form instead of a blank file, and the Cron Parser explains what an existing schedule expression actually means in plain English.",
		icon: Container,
	},
];

/** How long a tool marked `isNew` keeps showing in "Recently added" once shipped. */
const NEW_TOOL_WINDOW = "2026-11-09";

const allTools: ToolDefinition[] = [
	// JSON
	{
		name: "JSON Formatter",
		slug: "json-formatter",
		href: "/json-formatter",
		description: "Format, validate, minify, and download JSON instantly.",
		category: "json",
		icon: Braces,
		popular: true,
		available: true,
		keywords: ["json", "formatter", "beautifier", "pretty print", "format json"],
	},
	{
		name: "JSON Validator",
		slug: "json-validator",
		href: "/json-validator",
		description: "Validate JSON, debug syntax errors, detect duplicate keys, and analyze structure.",
		category: "json",
		icon: ShieldCheck,
		popular: true,
		available: true,
		keywords: ["json", "validator", "json schema", "lint", "syntax error"],
	},
	{
		name: "JSON Minifier",
		slug: "json-minifier",
		href: "/tools/json-minifier",
		description: "Compress JSON by removing whitespace.",
		category: "json",
		icon: Braces,
		available: true,
		keywords: ["json", "minify", "minifier", "compress json"],
	},
	{
		name: "JSON to TypeScript",
		slug: "json-to-typescript",
		href: "/tools/json-to-typescript",
		description: "Generate TypeScript interfaces from JSON.",
		category: "json",
		icon: FileCode2,
		available: true,
		keywords: ["json", "typescript", "interface", "types", "json to ts"],
	},
	{
		name: "JSON to Zod",
		slug: "json-to-zod",
		href: "/tools/json-to-zod",
		description: "Generate Zod schemas from JSON.",
		category: "json",
		icon: FileCode2,
		available: true,
		keywords: ["json", "zod", "schema", "validation schema"],
	},
	{
		name: "JSON to Python",
		slug: "json-to-python",
		href: "/tools/json-to-python",
		description: "Generate Python dataclasses from JSON.",
		category: "json",
		icon: FileCode2,
		available: true,
		keywords: ["json", "python", "dataclass", "pydantic"],
	},
	{
		name: "JSON to PHP",
		slug: "json-to-php",
		href: "/tools/json-to-php",
		description: "Generate PHP arrays or classes from JSON.",
		category: "json",
		icon: FileCode2,
		available: true,
		keywords: ["json", "php", "class", "array"],
	},
	{
		name: "JSON to Java",
		slug: "json-to-java",
		href: "/tools/json-to-java",
		description: "Generate Java classes from JSON.",
		category: "json",
		icon: FileCode2,
		available: true,
		keywords: ["json", "java", "pojo", "class"],
	},
	{
		name: "OCR to JSON",
		slug: "ocr-to-json",
		href: "/tools/ocr-to-json",
		description: "Convert an OCR/document-parsing response into structured JSON.",
		category: "json",
		icon: ScanText,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["ocr", "paddleocr", "ocr to json", "document parsing", "ocr markdown", "key value extraction"],
	},
	{
		name: "JSON Visualizer",
		slug: "visualizer",
		href: "/visualizer",
		description: "Visualize JSON as an interactive tree, table, or animated connected graph.",
		category: "json",
		icon: Waypoints,
		popular: true,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["json visualizer", "json graph", "json tree viewer", "json to graph", "visualize json", "node graph"],
	},
	{
		name: "JSON to CSV",
		slug: "json-to-csv",
		href: "/tools/json-to-csv",
		description: "Convert a JSON array of objects into CSV.",
		category: "json",
		icon: FileSpreadsheet,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["json to csv", "convert json to csv", "json array to csv", "csv converter"],
	},

	// API
	{
		name: "API Client",
		slug: "api-client",
		href: "/api-client",
		description: "Send and inspect HTTP API requests directly from your browser.",
		category: "api",
		icon: Send,
		popular: true,
		available: true,
		keywords: ["api", "http", "rest", "postman", "request", "client"],
	},
	{
		name: "JWT Decoder",
		slug: "jwt-decoder",
		href: "/jwt-decoder",
		description: "Decode and inspect JSON Web Tokens locally.",
		category: "api",
		icon: KeyRound,
		popular: true,
		available: true,
		keywords: ["jwt", "json web token", "decode", "token", "auth"],
	},
	{
		name: "JWT Generator",
		slug: "jwt-generator",
		href: "/jwt-generator",
		description: "Create and sign JSON Web Tokens for testing.",
		category: "api",
		icon: KeyRound,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["jwt", "token", "generate", "sign", "jwt generator", "create jwt online", "sign jwt hs256"],
	},
	{
		name: "cURL Generator",
		slug: "curl-generator",
		href: "/curl-generator",
		description: "Build and generate cURL commands for HTTP requests.",
		category: "api",
		icon: Terminal,
		popular: true,
		available: true,
		keywords: ["curl", "command", "http request", "terminal"],
	},
	{
		name: "HTTP Status Code Reference",
		slug: "http-status-codes",
		href: "/http-status-codes",
		description: "Look up what each HTTP status code means.",
		category: "api",
		icon: KeyRound,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["http", "status code", "reference", "404", "500", "http status codes list", "http error codes explained"],
	},
	{
		name: "API Response Formatter",
		slug: "api-response-formatter",
		href: "/api-response-formatter",
		description: "Format, validate, and analyze API JSON responses.",
		category: "api",
		icon: Braces,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["api", "response", "format", "pretty print", "api response formatter", "api response analyzer"],
	},

	// Regex
	{
		name: "Regex Tester",
		slug: "regex-tester",
		href: "/regex-tester",
		description: "Test and debug regular expressions instantly.",
		category: "regex",
		icon: Regex,
		popular: true,
		available: true,
		keywords: ["regex", "regular expression", "pattern", "match", "test"],
	},
	{
		name: "Regex Generator",
		slug: "regex-generator",
		href: "/regex-generator",
		description: "Build a regex from a template, requirements, or examples.",
		category: "regex",
		icon: Regex,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["regex", "generate", "pattern from example", "regex generator", "regex builder"],
	},
	{
		name: "Regex Explainer",
		slug: "regex-explainer",
		href: "/regex-explainer",
		description: "Get a plain-English, token-by-token breakdown of a regex.",
		category: "regex",
		icon: Regex,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["regex", "explain", "breakdown", "regex explainer", "regex visualizer", "what does this regex mean"],
	},

	// Database
	{
		name: "SQL Formatter",
		slug: "sql-formatter",
		href: "/sql-formatter",
		description: "Format and beautify SQL queries instantly.",
		category: "database",
		icon: Database,
		popular: true,
		available: true,
		keywords: ["sql", "query", "format", "beautify"],
	},
	{
		name: "SQL Validator",
		slug: "sql-validator",
		href: "/tools/sql-validator",
		description: "Check SQL syntax for errors.",
		category: "database",
		icon: Database,
		keywords: ["sql", "validate", "syntax"],
	},
	{
		name: "JSON to SQL",
		slug: "json-to-sql",
		href: "/tools/json-to-sql",
		description: "Generate SQL insert statements from JSON.",
		category: "database",
		icon: Database,
		keywords: ["json", "sql", "insert", "convert"],
	},
	{
		name: "SQL Explainer",
		slug: "sql-explainer",
		href: "/tools/sql-explainer",
		description: "Get a plain-English breakdown of a SQL query.",
		category: "database",
		icon: Database,
		keywords: ["sql", "explain", "query breakdown"],
	},

	// Web
	{
		name: "Website Security Audit",
		slug: "security-audit",
		href: "/security-audit",
		description: "Check security headers, HTTPS, cookies, CSP, and CORS for any public website.",
		category: "web",
		icon: ShieldAlert,
		popular: true,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["security audit", "security headers", "https checker", "csp checker", "cookie security", "cors checker"],
	},
	{
		name: "URL Encoder",
		slug: "url-encoder",
		href: "/tools/url-encoder",
		description: "Percent-encode URLs and query strings.",
		category: "web",
		icon: Globe,
		keywords: ["url", "encode", "percent encoding"],
	},
	{
		name: "URL Decoder",
		slug: "url-decoder",
		href: "/tools/url-decoder",
		description: "Decode percent-encoded URLs.",
		category: "web",
		icon: Globe,
		keywords: ["url", "decode"],
	},
	{
		name: "HTML Formatter",
		slug: "html-formatter",
		href: "/tools/html-formatter",
		description: "Format and beautify HTML markup.",
		category: "web",
		icon: Code2,
		keywords: ["html", "format", "beautify"],
	},
	{
		name: "CSS Formatter",
		slug: "css-formatter",
		href: "/tools/css-formatter",
		description: "Format and beautify CSS stylesheets.",
		category: "web",
		icon: Code2,
		keywords: ["css", "format", "beautify"],
	},
	{
		name: "JavaScript Formatter",
		slug: "javascript-formatter",
		href: "/tools/javascript-formatter",
		description: "Format and beautify JavaScript code.",
		category: "web",
		icon: Code2,
		keywords: ["javascript", "js", "format", "beautify"],
	},

	// Utilities
	{
		name: "Base64 Encoder",
		slug: "base64-encoder",
		href: "/tools/base64-encoder",
		description: "Encode text or files to Base64.",
		category: "utilities",
		icon: Fingerprint,
		keywords: ["base64", "encode"],
	},
	{
		name: "Base64 Decoder",
		slug: "base64-decoder",
		href: "/tools/base64-decoder",
		description: "Decode Base64 back to text or files.",
		category: "utilities",
		icon: Fingerprint,
		keywords: ["base64", "decode"],
	},
	{
		name: "UUID Generator",
		slug: "uuid-generator",
		href: "/tools/uuid-generator",
		description: "Generate v4 UUIDs in bulk.",
		category: "utilities",
		icon: Fingerprint,
		keywords: ["uuid", "guid", "generate", "unique id"],
	},
	{
		name: "Timestamp Converter",
		slug: "timestamp-converter",
		href: "/timestamp-converter",
		description: "Convert, inspect, and debug Unix timestamps, dates, and timezones.",
		category: "utilities",
		icon: CalendarClock,
		popular: true,
		available: true,
		keywords: ["timestamp", "unix", "epoch", "date", "time"],
	},
	{
		name: "Hash Generator",
		slug: "hash-generator",
		href: "/tools/hash-generator",
		description: "Generate MD5, SHA-1, and SHA-256 hashes.",
		category: "utilities",
		icon: Fingerprint,
		keywords: ["hash", "md5", "sha1", "sha256", "checksum"],
	},
	{
		name: "Code Diff",
		slug: "code-diff",
		href: "/code-diff",
		description: "Compare two versions of code and see added, removed, and modified lines.",
		category: "utilities",
		icon: GitCompare,
		popular: true,
		available: true,
		keywords: ["diff", "compare code", "code comparison", "git diff"],
	},
	{
		name: "Text Diff",
		slug: "text-diff",
		href: "/tools/text-diff",
		description: "Compare two blocks of text side by side.",
		category: "utilities",
		icon: Wrench,
		keywords: ["diff", "text compare"],
	},

	// DevOps
	{
		name: "Cron Generator",
		slug: "cron-generator",
		href: "/tools/cron-generator",
		description: "Build cron expressions from a schedule.",
		category: "devops",
		icon: Terminal,
		popular: true,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["cron", "crontab", "schedule", "cron expression", "cron job"],
	},
	{
		name: "Cron Parser",
		slug: "cron-parser",
		href: "/tools/cron-parser",
		description: "Explain what a cron expression does.",
		category: "devops",
		icon: Terminal,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["cron", "crontab", "explain", "parse", "cron expression"],
	},
	{
		name: ".htaccess Generator",
		slug: "htaccess-generator",
		href: "/tools/htaccess-generator",
		description: "Generate Apache .htaccess rules.",
		category: "devops",
		icon: Container,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["htaccess", "apache", "rewrite", "redirect"],
	},
	{
		name: "Nginx Config Generator",
		slug: "nginx-config-generator",
		href: "/tools/nginx-config-generator",
		description: "Generate Nginx server block configs.",
		category: "devops",
		icon: Container,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["nginx", "server block", "reverse proxy", "config"],
	},
	{
		name: "Docker Compose Generator",
		slug: "docker-compose-generator",
		href: "/tools/docker-compose-generator",
		description: "Generate docker-compose.yml files.",
		category: "devops",
		icon: Container,
		available: true,
		isNew: true,
		newUntil: NEW_TOOL_WINDOW,
		keywords: ["docker", "docker compose", "compose", "yaml", "container"],
	},
];

export const isProductionAppMode = productConfig.isProduction;

export const tools: ToolDefinition[] = isProductionAppMode ? allTools.filter(tool => tool.available) : allTools;

export const popularTools = tools.filter(tool => tool.popular);

/** Tools flagged `isNew` whose `newUntil` date (if set) hasn't passed yet. */
export function getNewTools(now: Date = new Date()): ToolDefinition[] {
	return tools.filter(tool => tool.isNew && (!tool.newUntil || new Date(tool.newUntil) > now));
}

export function getToolsByCategory(category: CategorySlug): ToolDefinition[] {
	return tools.filter(tool => tool.category === category);
}

export function getCategoryToolCount(category: CategorySlug): number {
	return getToolsByCategory(category).length;
}

export function getCategory(slug: CategorySlug): CategoryDefinition | undefined {
	return categories.find(category => category.slug === slug);
}

export function getToolBySlug(slug: string): ToolDefinition | undefined {
	return tools.find(tool => tool.slug === slug);
}
