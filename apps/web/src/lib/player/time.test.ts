import { describe, expect, it } from 'vitest';
import { formatBehind, formatTime } from './time';

describe('formatTime', () => {
	it('formats sub-hour durations as m:ss', () => {
		expect(formatTime(0)).toBe('0:00');
		expect(formatTime(9)).toBe('0:09');
		expect(formatTime(65)).toBe('1:05');
		expect(formatTime(599)).toBe('9:59');
	});

	it('formats hour-long durations as h:mm:ss', () => {
		expect(formatTime(3600)).toBe('1:00:00');
		expect(formatTime(3661)).toBe('1:01:01');
	});

	it('guards against non-finite and negative input', () => {
		expect(formatTime(Number.NaN)).toBe('0:00');
		expect(formatTime(-10)).toBe('0:00');
		expect(formatTime(Number.POSITIVE_INFINITY)).toBe('0:00');
	});
});

describe('formatBehind', () => {
	it('reports LIVE inside the tolerance window', () => {
		expect(formatBehind(null)).toBe('LIVE');
		expect(formatBehind(0)).toBe('LIVE');
		expect(formatBehind(2)).toBe('LIVE');
	});

	it('describes how far playback trails the edge', () => {
		expect(formatBehind(12)).toBe('12s behind');
		expect(formatBehind(90)).toBe('2m behind');
		expect(formatBehind(7200)).toBe('2h behind');
	});
});
