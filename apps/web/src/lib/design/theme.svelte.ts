/**
 * Theme and accent controller.
 *
 * The accent is a user setting (interview Q5), not a hard-coded brand constant.
 * Everything is expressed as CSS custom properties so no component needs to
 * know which theme or accent is active.
 */

export const ACCENT_PRESETS = {
	amber: { label: 'Amber', value: '#e08e24' },
	violet: { label: 'Violet', value: '#8b6cf0' },
	lime: { label: 'Lime', value: '#a8d92f' },
	cyan: { label: 'Cyan', value: '#2fc2d8' },
	rose: { label: 'Rose', value: '#f2556f' },
	coral: { label: 'Coral', value: '#f2603c' },
	mono: { label: 'Mono', value: '#c9c9d1' }
} as const;

export type AccentPreset = keyof typeof ACCENT_PRESETS;
export type ThemeMode = 'dark' | 'light' | 'system';

export type ThemeState = {
	mode: ThemeMode;
	accentPreset: AccentPreset;
	accentCustom: string | null;
};

const STORAGE_KEY = 'bitflix.theme.v1';

function prefersLight(): boolean {
	return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches;
}

function resolveMode(mode: ThemeMode): 'dark' | 'light' {
	if (mode === 'system') return prefersLight() ? 'light' : 'dark';
	return mode;
}

/** WCAG relative luminance for a hex colour. */
export function relativeLuminance(hex: string): number {
	const clean = hex.replace('#', '');
	const rgb = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
	const linear = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
	return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0);
}

export function contrastRatio(a: string, b: string): number {
	const l1 = relativeLuminance(a);
	const l2 = relativeLuminance(b);
	const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
	return (hi + 0.05) / (lo + 0.05);
}

/** Best black/white foreground for a given background. */
export function contrastForeground(background: string): string {
	return contrastRatio(background, '#0a0a0b') >= contrastRatio(background, '#ffffff')
		? '#0a0a0b'
		: '#ffffff';
}

/** Mix a hex colour toward black; `amount` is the share of black (0–1). */
export function darken(hex: string, amount: number): string {
	const clean = hex.replace('#', '');
	const parts = [0, 2, 4].map((i) => {
		const channel = parseInt(clean.slice(i, i + 2), 16);
		return Math.round(channel * (1 - amount))
			.toString(16)
			.padStart(2, '0');
	});
	return `#${parts.join('')}`;
}

/** Chosen accent must reach AA against the canvas for text, AAA is ideal. */
export function isAccessibleAccent(accent: string, canvasHex: string): boolean {
	return contrastRatio(accent, canvasHex) >= 4.5;
}

class ThemeController {
	mode = $state<ThemeMode>('dark');
	accentPreset = $state<AccentPreset>('amber');
	accentCustom = $state<string | null>(null);

	get resolved(): 'dark' | 'light' {
		return resolveMode(this.mode);
	}

	get accent(): string {
		if (this.accentCustom) return this.accentCustom;
		return ACCENT_PRESETS[this.accentPreset].value;
	}

	load(): void {
		if (typeof localStorage === 'undefined') return;
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (!raw) return;
			const parsed = JSON.parse(raw) as Partial<ThemeState>;
			if (parsed.mode) this.mode = parsed.mode;
			if (parsed.accentPreset && parsed.accentPreset in ACCENT_PRESETS) {
				this.accentPreset = parsed.accentPreset;
			}
			if (parsed.accentCustom) this.accentCustom = parsed.accentCustom;
		} catch {
			/* corrupt storage is not worth surfacing */
		}
	}

	apply(): void {
		if (typeof document === 'undefined') return;
		const root = document.documentElement;
		root.dataset.theme = this.resolved;

		const accent = this.accent;
		// Light canvases need a deeper accent to stay legible; dark keeps the
		// full-strength brand colour.
		const applied = this.resolved === 'light' ? darken(accent, 0.18) : accent;
		root.style.setProperty('--accent', applied);
		root.style.setProperty('--accent-contrast', contrastForeground(applied));

		const meta = document.querySelector('meta[name="theme-color"]');
		meta?.setAttribute('content', this.resolved === 'dark' ? '#000000' : '#fbfbfc');
	}

	setMode(mode: ThemeMode): void {
		this.mode = mode;
		this.apply();
		this.persist();
	}

	setPreset(preset: AccentPreset): void {
		this.accentPreset = preset;
		this.accentCustom = null;
		this.apply();
		this.persist();
	}

	setCustom(hex: string): void {
		this.accentCustom = hex;
		this.apply();
		this.persist();
	}

	toggle(): void {
		this.setMode(this.resolved === 'dark' ? 'light' : 'dark');
	}

	private persist(): void {
		if (typeof localStorage === 'undefined') return;
		localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({ mode: this.mode, accentPreset: this.accentPreset, accentCustom: this.accentCustom })
		);
	}
}

export const theme = new ThemeController();
