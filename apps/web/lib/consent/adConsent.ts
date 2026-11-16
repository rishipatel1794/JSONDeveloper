// A deliberately small, dependency-free consent mechanism for ad personalization — not a full IAB
// TCF / Google-certified CMP. It controls exactly one signal: whether AdSense is allowed to serve
// personalized ads for this visitor. Until a choice is made (or if it's ever rejected), AdSense is
// told to request non-personalized ads only via `adsbygoogle.requestNonPersonalizedAds`, which is
// Google's own documented mechanism for sites that don't run Google Tag Manager / gtag.js Consent
// Mode. See app/layout.tsx for where this flag is read before the AdSense script loads.
export type AdConsentChoice = "accepted" | "rejected";

const STORAGE_KEY = "jd-ad-consent";
const OPEN_PROMPT_EVENT = "jd:open-consent";

export function getStoredAdConsent(): AdConsentChoice | null {
	try {
		const value = localStorage.getItem(STORAGE_KEY);
		return value === "accepted" || value === "rejected" ? value : null;
	} catch {
		return null;
	}
}

export function setStoredAdConsent(choice: AdConsentChoice): void {
	try {
		localStorage.setItem(STORAGE_KEY, choice);
	} catch {
		// localStorage may be unavailable (private browsing) — the prompt will just reappear next visit
	}
}

/** Lets the footer's "Cookie Preferences" link reopen the banner from anywhere in the tree. */
export function requestConsentPrompt(): void {
	window.dispatchEvent(new Event(OPEN_PROMPT_EVENT));
}

export function onConsentPromptRequested(callback: () => void): () => void {
	window.addEventListener(OPEN_PROMPT_EVENT, callback);
	return () => window.removeEventListener(OPEN_PROMPT_EVENT, callback);
}
