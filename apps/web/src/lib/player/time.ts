/** Player time formatting. Kept out of components so both chrome and menus agree. */

export function formatTime(seconds: number): string {
	if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
	const total = Math.floor(seconds);
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	return h > 0
		? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
		: `${m}:${String(s).padStart(2, '0')}`;
}

/** Live windows have no meaningful duration, so callers use this instead. */
export function formatBehind(seconds: number | null): string {
	if (seconds === null || !Number.isFinite(seconds) || seconds <= 2) return 'LIVE';
	if (seconds < 60) return `${Math.round(seconds)}s behind`;
	if (seconds < 3600) return `${Math.round(seconds / 60)}m behind`;
	return `${Math.round(seconds / 3600)}h behind`;
}
