import { describe, expect, it } from 'vitest';
import { artworkDataUri, artworkSvg, hashString, initials } from './artwork';

describe('hashString', () => {
	it('is deterministic', () => {
		expect(hashString('t_meridian')).toBe(hashString('t_meridian'));
	});

	it('separates similar inputs', () => {
		expect(hashString('t_meridian')).not.toBe(hashString('t_meridian '));
	});
});

describe('initials', () => {
	it('takes the first and last word', () => {
		expect(initials('Breaking Bad')).toBe('BB');
		expect(initials('The Gilded Age')).toBe('TA');
	});

	it('takes two letters from a single word', () => {
		expect(initials('Arcane')).toBe('AR');
		expect(initials(undefined)).toBe('');
	});
});

describe('artworkSvg', () => {
	it('produces a well-formed svg of the requested size', () => {
		const svg = artworkSvg({ seed: 't_meridian:poster', ratio: 'poster' });
		expect(svg.startsWith('<svg')).toBe(true);
		expect(svg.trimEnd().endsWith('</svg>')).toBe(true);
		expect(svg).toContain('viewBox="0 0 400 600"');
	});

	it('renders a monogram from the label', () => {
		const svg = artworkSvg({ seed: 'x', ratio: 'poster', label: 'Breaking Bad' });
		expect(svg).toContain('>BB<');
	});

	it('drops punctuation from the monogram', () => {
		const svg = artworkSvg({ seed: 'x', label: 'A & B' });
		expect(svg).toContain('>AB<');
		expect(svg).not.toContain('A & B');
	});

	it('is stable across calls', () => {
		const a = artworkSvg({ seed: 't_glasshouse:poster', ratio: 'poster' });
		const b = artworkSvg({ seed: 't_glasshouse:poster', ratio: 'poster' });
		expect(a).toBe(b);
	});

	it('differs between titles', () => {
		const a = artworkSvg({ seed: 't_one:poster' });
		const b = artworkSvg({ seed: 't_two:poster' });
		expect(a).not.toBe(b);
	});

	it('uses the right canvas for each ratio', () => {
		expect(artworkSvg({ seed: 'x', ratio: 'backdrop' })).toContain('viewBox="0 0 1280 720"');
		expect(artworkSvg({ seed: 'x', ratio: 'still' })).toContain('viewBox="0 0 480 270"');
	});
});

describe('artworkDataUri', () => {
	it('returns a usable css url', () => {
		const uri = artworkDataUri({ seed: 'x:poster' });
		expect(uri.startsWith('url("data:image/svg+xml,')).toBe(true);
		expect(uri.endsWith('")')).toBe(true);
	});
});
