import process from "node:process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { config as loadDotenv } from "dotenv";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// For monorepo builds, populate env from app-local and repo-root files before reading process.env.
loadDotenv({ path: path.resolve(currentDir, ".env"), override: true });
loadDotenv({ path: path.resolve(currentDir, ".env.local"), override: true });
loadDotenv({ path: path.resolve(currentDir, "../../.env"), override: true });
loadDotenv({ path: path.resolve(currentDir, "../../.env.local"), override: true });

/** @type {import('next').NextConfig} */
const isProduction =
	(process.env.NEXT_PUBLIC_APP_MODE ?? process.env.NODE_ENV ?? "development").toLowerCase() === "production";

const isDevRuntime = (process.env.NEXT_PUBLIC_APP_MODE ?? "development") !== "production";
const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? "";

function getOrigin(value) {
	try {
		return new URL(value).origin;
	} catch {
		return "";
	}
}

// This policy only ever applies to `next dev`/`next start` — the production build uses
// `output: "export"`, for which Next's `headers()` is a documented no-op (see src/index.js, the
// Worker that actually serves responses in prod and currently sets no CSP of its own). It's still
// worth keeping accurate so ads aren't silently broken for anyone testing against the dev server.
const adsEnabled = Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID);
const adScriptSrc = adsEnabled ? " https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net" : "";
const adConnectSrc = adsEnabled ? " https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com" : "";
const adImgSrc = adsEnabled ? " https://*.googlesyndication.com https://*.doubleclick.net" : "";

const scriptSrc = isDevRuntime
	? `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net${adScriptSrc}`
	: `script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net${adScriptSrc}`;

// The API Client calls localhost/127.0.0.1 targets directly from the browser (a remote proxy can
// never reach them) — allowed on any port since a local dev server's port varies per user/project.
const connectSrc = ["'self'", getOrigin(apiBaseUrl), "http://localhost:*", "https://localhost:*", "http://127.0.0.1:*", "https://127.0.0.1:*"]
	.filter(Boolean)
	.join(" ");

const contentSecurityPolicy = [
	"default-src 'self'",
	"base-uri 'self'",
	"frame-ancestors 'none'",
	"object-src 'none'",
	"form-action 'self'",
	scriptSrc,
	"style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
	`img-src 'self' data: blob:${adImgSrc}`,
	"font-src 'self' data:",
	`connect-src ${connectSrc}${adConnectSrc}`,
	"worker-src 'self' blob:",
	// Ad creatives render inside a Google-served iframe, which is subject to Google's own CSP, not
	// this one — this directive only controls whether THIS page may embed that iframe at all.
	...(adsEnabled ? ["frame-src https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://www.google.com"] : []),
].join("; ");

const nextConfig = {
	// Produces a self-contained `.next/standalone` output with just the files needed to run the
	// server — makes self-hosting (Docker, a plain VPS) much smaller to deploy. Vercel ignores this.
	output: "export",

	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "Content-Security-Policy", value: contentSecurityPolicy },
					{ key: "X-Content-Type-Options", value: "nosniff" },
					// Every tool here is meant to be opened directly, never embedded — blocking framing
					// removes a class of clickjacking attacks for free.
					{ key: "X-Frame-Options", value: "DENY" },
					{ key: "Cross-Origin-Opener-Policy", value: "same-origin" },
					{ key: "Cross-Origin-Resource-Policy", value: "same-site" },
					{ key: "X-DNS-Prefetch-Control", value: "off" },
					{ key: "X-Permitted-Cross-Domain-Policies", value: "none" },
					{ key: "Origin-Agent-Cluster", value: "?1" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					// None of these tools touch the camera, microphone, or location — deny by default.
					{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
					...(isProduction
						? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" }]
						: []),
				],
			},
		];
	},
};

export default nextConfig;
