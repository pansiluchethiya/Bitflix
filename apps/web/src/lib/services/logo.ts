import { BITFLIX_API_URL } from '$app/env/public';
	import { theme } from '#lib/design/theme.svelte';

const BASE = BITFLIX_API_URL.replace(/\/$/, '');

/**
 * Service logos are delivered as clean monochrome silhouettes with a
 * transparent background. The API removes the matte and repaints the mark;
 * dark themes invert the black source to white.
 */
export function logoSrc(url: string | null | undefined): string | null {
	return url
		? `${BASE}/api/v1/logo?src=${encodeURIComponent(url)}&tone=${theme.resolved}&v=7`
		: null;
}