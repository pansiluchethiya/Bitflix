import { BITFLIX_API_URL } from '$app/env/public';
import type { PlaybackSession } from '@bitflix/shared';

/**
 * Client-side playback calls. The API base is resolved once at module load so
 * every request goes to the same origin the server was configured with.
 */
const BASE = BITFLIX_API_URL.replace(/\/$/, '');

export async function createPlaybackSession(input: {
	titleId: string;
	episodeId?: string | null;
	position?: number;
}): Promise<PlaybackSession> {
	const res = await fetch(`${BASE}/api/v1/playback/sessions`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(input)
	});

	if (!res.ok) throw new Error(`Playback session failed (${res.status})`);
	return (await res.json()) as PlaybackSession;
}

export async function createLivePlaybackSession(channelId: string): Promise<PlaybackSession & { live?: boolean }> {
	const res = await fetch(`${BASE}/api/v1/playback/live/${encodeURIComponent(channelId)}`, {
		method: 'POST'
	});

	if (!res.ok) throw new Error(`Live playback failed (${res.status})`);
	return (await res.json()) as PlaybackSession & { live?: boolean };
}

export function reportProgress(sessionId: string, position: number, duration: number, state: string) {	// Fire-and-forget heartbeat; failures must never interrupt playback.
	void fetch(`${BASE}/api/v1/playback/sessions/${sessionId}`, {
		method: 'PATCH',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ position, duration, state }),
		keepalive: true
	}).catch(() => {});
}
