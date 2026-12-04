/**
 * Stream-origin warm-up.
 *
 * A manifest fetch is a full TLS round trip. Doing it after the click costs
 * 100–300 ms on a cold connection, so the title page warms the origin as soon
 * as the stream host is known and the play click only pays for the bytes.
 *
 * All helpers are inert during SSR and idempotent per origin.
 */

const PRELOADED = 'data-bitflix-preload';

function originOf(url: string): string | null {
	try {
		const parsed = new URL(url, typeof location === 'undefined' ? undefined : location.href);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
		return parsed.origin;
	} catch {
		return null;
	}
}

/** Warm DNS, TCP and TLS for the stream host. Safe to call repeatedly. */
export function preconnect(url: string | null | undefined): void {
	if (!url || typeof document === 'undefined') return;
	const origin = originOf(url);
	if (!origin || origin === location.origin) return;

	for (const rel of ['preconnect', 'dns-prefetch'] as const) {
		const selector = `link[rel="${rel}"][href="${origin}"]`;
		if (document.head.querySelector(selector)) continue;
		const link = document.createElement('link');
		link.rel = rel;
		link.href = origin;
		if (rel === 'preconnect') link.crossOrigin = 'anonymous';
		document.head.appendChild(link);
	}
}

/**
 * Fetch the manifest bytes before playback is requested. Only call this on
 * intent (hover, focus, episode selection) so idle browsing costs nothing.
 */
export function preloadManifest(url: string | null | undefined): void {
	if (!url || typeof document === 'undefined') return;
	const origin = originOf(url);
	if (!origin) return;

	preconnect(url);

	const existing = document.head.querySelector(`link[${PRELOADED}][href="${url}"]`);
	if (existing) return;

	const link = document.createElement('link');
	link.rel = 'preload';
	link.as = 'fetch';
	link.href = url;
	link.crossOrigin = 'anonymous';
	link.setAttribute(PRELOADED, '1');
	document.head.appendChild(link);
}
