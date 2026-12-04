import type { Hono } from 'hono';
import { randomUUID } from 'node:crypto';
import { db } from '../db/client.ts';
import { getTitle } from '../repos/catalogue.ts';

/**
 * Playback session contract.
 *
 * The media itself is resolved by a provider the operator owns. In alpha that
 * provider returns a public HLS test stream so the player can be built and
 * measured end to end. No source extraction, no DRM handling, no scraping.
 */

const TEST_MANIFEST = process.env.BITFLIX_TEST_MANIFEST ?? 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';

export function registerPlaybackRoutes(app: Hono) {
	app.get('/api/v1/playback/capabilities', (c) =>
		c.json({
			container: 'hls',
			variants: ['auto', '1080p', '720p', '480p'],
			audio: ['stereo'],
			subtitles: ['en'],
			seekable: true
		})
	);

	app.post('/api/v1/playback/sessions', async (c) => {
		const body = (await c.req.json().catch(() => ({}))) as {
			titleId?: string;
			episodeId?: string;
			position?: number;
		};

		if (!body.titleId) {
			return c.json({ error: { code: 'VALIDATION_FAILED', message: 'titleId is required', retryable: false } }, 400);
		}

		const title = getTitle(body.titleId);
		if (!title) {
			return c.json({ error: { code: 'NOT_FOUND', message: 'Title not found', retryable: false } }, 404);
		}

		const id = `ps_${randomUUID()}`;
		const now = new Date();
		const startPosition = typeof body.position === 'number' ? Math.max(0, body.position) : 0;

		db.prepare(
			`INSERT INTO playback_sessions (id, title_id, episode_id, position, duration, state, updated_at)
			 VALUES (?, ?, ?, ?, NULL, 'playing', ?)`
		).run(id, title.id, body.episodeId ?? null, startPosition, now.toISOString());

		return c.json({
			id,
			titleId: title.id,
			episodeId: body.episodeId ?? null,
			manifestUrl: TEST_MANIFEST,
			startPosition,
			duration: title.runtimeMinutes ? title.runtimeMinutes * 60 : null,
			qualities: ['auto', '1080p', '720p', '480p'],
			audioTracks: [{ id: 'a0', label: 'English stereo' }],
			textTracks: [{ id: 's0', label: 'English', lang: 'en' }],
			expiresAt: new Date(now.getTime() + 6 * 3600_000).toISOString()
		});
	});

	/**
	 * Live TV session. The manifest is the operator's own stream URL; we do not
	 * proxy or restream it. Channels without a stream return 503 so the player
	 * can show a precise "no source" state instead of a generic failure.
	 */
	app.post('/api/v1/playback/live/:channelId', (c) => {
		const row = db
			.prepare('SELECT id, name, stream_url FROM channels WHERE id = ? OR tvg_id = ?')
			.get(c.req.param('channelId'), c.req.param('channelId')) as
			| { id: string; name: string; stream_url: string | null }
			| undefined;

		if (!row) {
			return c.json({ error: { code: 'NOT_FOUND', message: 'Channel not found', retryable: false } }, 404);
		}

		if (!row.stream_url) {
			return c.json(
				{
					error: {
						code: 'PLAYBACK_UNAVAILABLE',
						message: 'This channel has no stream URL. Import an operator playlist first.',
						retryable: false
					}
				},
				503
			);
		}

		const id = `ps_${randomUUID()}`;
		const now = new Date();

		db.prepare(
			`INSERT INTO playback_sessions (id, title_id, episode_id, position, duration, state, updated_at)
			 VALUES (?, ?, NULL, 0, NULL, 'playing', ?)`
		).run(id, row.id, now.toISOString());

		return c.json({
			id,
			titleId: row.id,
			episodeId: null,
			live: true,
			channelName: row.name,
			manifestUrl: row.stream_url,
			startPosition: 0,
			duration: null,
			qualities: ['auto'],
			audioTracks: [],
			textTracks: [],
			expiresAt: new Date(now.getTime() + 6 * 3600_000).toISOString()
		});
	});

	app.patch('/api/v1/playback/sessions/:id', async (c) => {		const body = (await c.req.json().catch(() => ({}))) as {
			position?: number;
			duration?: number;
			state?: 'playing' | 'paused' | 'ended';
		};

		db.prepare(
			`UPDATE playback_sessions
			 SET position = COALESCE(?, position),
			     duration = COALESCE(?, duration),
			     state = COALESCE(?, state),
			     updated_at = ?
			 WHERE id = ?`
		).run(
			body.position ?? null,
			body.duration ?? null,
			body.state ?? null,
			new Date().toISOString(),
			c.req.param('id')
		);

		return c.json({ ok: true });
	});
}
