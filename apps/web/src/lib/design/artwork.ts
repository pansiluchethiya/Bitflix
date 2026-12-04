/**
 * Deterministic fallback artwork.
 *
 * Used only when a title, person, episode or studio has no real image from the
 * API. Rather than abstract shapes, it renders a calm neutral surface with a
 * rounded monogram tile — the same convention YouTube uses for missing channel
 * and video imagery. Output is an inline SVG data URI: resolution-independent,
 * a few hundred bytes, zero network.
 *
 * `ArtworkSource` is the seam for real imagery: components render the API's
 * image URL when present and fall back to this generator otherwise.
 */

export type ArtworkRatio = 'poster' | 'backdrop' | 'still';

const RATIOS: Record<ArtworkRatio, { w: number; h: number }> = {
	poster: { w: 400, h: 600 },
	backdrop: { w: 1280, h: 720 },
	still: { w: 480, h: 270 }
};

/** FNV-1a — small, fast, well-distributed for short strings. */
export function hashString(input: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < input.length; i++) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

/** First letters of the first and last word, capped at two glyphs. */
export function initials(label: string | undefined): string {
	if (!label) return '';
	const words = label
		.replace(/[^\p{L}\p{N}\s]/gu, ' ')
		.trim()
		.split(/\s+/)
		.filter(Boolean);
	if (words.length === 0) return '';

	const first = words[0] ?? '';
	const last = words[words.length - 1] ?? '';
	if (words.length === 1) {
		return [...first].slice(0, 2).join('').toUpperCase();
	}
	const a = [...first][0] ?? '';
	const b = [...last][0] ?? '';
	return (a + b).toUpperCase();
}

function escapeXml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

export type ArtworkOptions = {
	seed: string;
	ratio?: ArtworkRatio;
	/** Lower chroma for subdued surfaces like episode stills. */
	muted?: boolean;
	/** Human label used to derive the monogram (title, person, studio…). */
	label?: string;
};

export function artworkSvg({ seed, ratio = 'poster', muted = false, label }: ArtworkOptions): string {
	const { w, h } = RATIOS[ratio];
	// A whisper of hue keeps cards distinguishable without looking decorative.
	const hue = hashString(seed) % 360;
	const chroma = muted ? 0.004 : 0.008;

	const top = `oklch(0.21 ${chroma} ${hue})`;
	const bottom = `oklch(0.11 ${chroma} ${hue})`;

	const mark = initials(label);
	const min = Math.min(w, h);
	const tile = Math.round(min * (ratio === 'backdrop' ? 0.26 : 0.32));
	const radius = Math.round(tile * 0.24);
	const fontSize = Math.round(tile * 0.4);
	const mutedMark = `oklch(0.68 ${chroma * 2} ${hue})`;

	const monogram = mark
		? `<g>
<rect x="${(w - tile) / 2}" y="${(h - tile) / 2}" width="${tile}" height="${tile}" rx="${radius}" fill="oklch(0.27 ${chroma} ${hue})" stroke="oklch(0.34 ${chroma} ${hue})" stroke-width="2"/>
<text x="${w / 2}" y="${h / 2}" text-anchor="middle" dominant-baseline="central" font-family="ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="${fontSize}" font-weight="600" letter-spacing="${(fontSize * 0.03).toFixed(1)}" fill="${mutedMark}">${escapeXml(mark)}</text>
</g>`
		: '';

	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
<stop offset="0%" stop-color="${top}"/>
<stop offset="100%" stop-color="${bottom}"/>
</linearGradient>
</defs>
<rect width="${w}" height="${h}" fill="url(#bg)"/>
${monogram}
</svg>`;
}

export function artworkDataUri(options: ArtworkOptions): string {
	return `url("data:image/svg+xml,${encodeURIComponent(artworkSvg(options))}")`;
}
