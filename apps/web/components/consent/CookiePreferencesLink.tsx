"use client";

import { requestConsentPrompt } from "@/lib/consent/adConsent";

// Footer.tsx is a server component; this is split out purely so the onClick handler (reopening the
// ad-consent banner) has somewhere to live without making the whole footer a client component.
export function CookiePreferencesLink() {
	return (
		<button type="button" onClick={requestConsentPrompt} className="text-subtle-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline">
			Cookie preferences
		</button>
	);
}
