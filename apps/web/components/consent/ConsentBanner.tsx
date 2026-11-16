"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { getStoredAdConsent, onConsentPromptRequested, setStoredAdConsent, type AdConsentChoice } from "@/lib/consent/adConsent";

export function ConsentBanner() {
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		if (getStoredAdConsent() === null) setVisible(true);
		return onConsentPromptRequested(() => setVisible(true));
	}, []);

	function choose(choice: AdConsentChoice) {
		setStoredAdConsent(choice);
		setVisible(false);
		// requestNonPersonalizedAds is read once when adsbygoogle.js loads, so a choice made after
		// that script is already on the page takes effect from the next page view, not this instant —
		// expected for this lightweight mechanism (see app/layout.tsx).
	}

	if (!visible) return null;

	return (
		<div role="dialog" aria-label="Cookie and ad preferences" className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 backdrop-blur">
			<div className="container mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
				<p className="text-sm text-muted-foreground">
					This site shows ads served by Google AdSense, which may use cookies to personalize them. Choose below, or read the{" "}
					<a href="/privacy" className="underline underline-offset-2 hover:text-foreground">
						Privacy Policy
					</a>
					.
				</p>

				<div className="flex shrink-0 gap-2">
					<Button variant="outline" size="sm" onClick={() => choose("rejected")}>
						Non-personalized only
					</Button>
					<Button variant="primary" size="sm" onClick={() => choose("accepted")}>
						Accept
					</Button>
				</div>
			</div>
		</div>
	);
}
