import type { Hono } from 'hono';
import { randomUUID } from 'node:crypto';
import { db } from '../db/client.ts';
import { getTitle } from '../repos/catalogue.ts';

/**
 * Playback session contract.
 *
 * The stream itself is resolved by the scraper service (`SCRAPER_URL`), which
 * returns a directly playable HLS manifest plus provider subtitles. Bitflix
 * renders that manifest in its own player: no third-party embed, so no ads,
 * popups, or sandbox restrictions.
 */

const SCRAPER_URL = (process.env.SCRAPER_URL ?? 'http://localhost:5180').replace(/\/+$/, '');
const STREAM_TTL = 10 * 60_000;
const streamCache = new Map<
	string,
	{ t: number; provider: string | null; streams: ProviderStream[] }
>();

type ProviderStream = {
	url: string;
	quality?: string;
	provider?: string;
	proxy?: boolean;
	dub?: string;
	subtitles?: Array<{ url: string; label?: string; lang?: string }>;
};

type Target = { tmdbId: string; mediaType: 'movie' | 'tv' };

type SeasonEpisode = { season: number; episode: number };

/**
 * Seeded titles encode their TMDB id in the primary key (`t_m550`,
 * `t_tv1399`), so playback never has to fuzzy-search TMDB at runtime.
 */
function targetFor(titleId: string | undefined, explicitTmdb: string | undefined, mediaHint?: string): Target | null {
	if (explicitTmdb && /^\d+$/.test(explicitTmdb)) {
		const tv =
			mediaHint === 'tv' || /^tmdb-tv-/.test(titleId ?? '') || /^t_tv/.test(titleId ?? '');
		return { tmdbId: explicitTmdb, mediaType: tv ? 'tv' : 'movie' };
	}
	const movie = /^t_m(\d+)$/.exec(titleId ?? '');
	if (movie) return { tmdbId: movie[1], mediaType: 'movie' };
	const tv = /^t_tv(\d+)$/.exec(titleId ?? '');
	if (tv) return { tmdbId: tv[1], mediaType: 'tv' };
	return null;
}

function seasonEpisode(episodeId: string | null | undefined): SeasonEpisode | null {
	if (!episodeId) return null;
	const match = /_s(\d+)e(\d+)$/.exec(episodeId);
	if (match) return { season: Number(match[1]), episode: Number(match[2]) };
	const row = db
		.prepare('SELECT season_number, episode_number FROM episodes WHERE id = ?')
		.get(episodeId) as { season_number: number; episode_number: number } | undefined;
	return row ? { season: row.season_number, episode: row.episode_number } : null;
}

async function resolveStreams(target: Target, se: SeasonEpisode | null) {
	const key = `${target.mediaType}:${target.tmdbId}:${se?.season ?? ''}:${se?.episode ?? ''}`;
	const cached = streamCache.get(key);
	if (cached && Date.now() - cached.t < STREAM_TTL) return cached;

	const params = new URLSearchParams();
	if (se) {
		params.set('season', String(se.season));
		params.set('episode', String(se.episode));
	}
	const query = params.toString();

	try {
		const res = await fetch(
			`${SCRAPER_URL}/api/streams/${target.mediaType}/${target.tmdbId}${query ? `?${query}` : ''}`,
			{ signal: AbortSignal.timeout(12_000) }
		);
		if (!res.ok) return { provider: null, streams: [] as ProviderStream[] };
		const data = (await res.json()) as { provider?: string | null; streams?: ProviderStream[] };
		const entry = {
			t: Date.now(),
			provider: data.provider ?? null,
			streams: Array.isArray(data.streams) ? data.streams : []
		};
		if (entry.streams.length > 0) streamCache.set(key, entry);
		return entry;
	} catch {
		return { provider: null, streams: [] as ProviderStream[] };
	}
}

/** Streams that need Referer/Origin go through the scraper's own proxy. */
function playbackUrl(stream: ProviderStream): string {
	if (!stream.proxy) return stream.url;
	return `${SCRAPER_URL}/m3u8-proxy?url=${encodeURIComponent(stream.url)}`;
}

function pickStream(streams: ProviderStream[]): ProviderStream | null {
	const playable = streams.filter(
		(s) =>
			typeof s.url === 'string' &&
			/^https?:\/\//i.test(s.url) &&
			// Provider placeholders sometimes contain raw title text with spaces;
			// those are never real media URLs.
			!/\s/.test(s.url)
	);
	if (playable.length === 0) return null;
	// Prefer a direct rive HLS hop; only proxy when nothing else is playable.
	return (
		playable.find((s) => !s.proxy && s.provider === 'rive') ??
		playable.find((s) => !s.proxy) ??
		playable[0]
	);
}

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
			tmdbId?: string;
			mediaType?: string;
		};

		if (!body.titleId) {
			return c.json({ error: { code: 'VALIDATION_FAILED', message: 'titleId is required', retryable: false } }, 400);
		}

		const title = getTitle(body.titleId);
		const target = targetFor(body.titleId, body.tmdbId, body.mediaType);
		if (!title && !target) {
			return c.json({ error: { code: 'NOT_FOUND', message: 'Title not found', retryable: false } }, 404);
		}

		const id = `ps_${randomUUID()}`;
		const now = new Date();
		const startPosition = typeof body.position === 'number' ? Math.max(0, body.position) : 0;

		db.prepare(
			`INSERT INTO playback_sessions (id, title_id, episode_id, position, duration, state, updated_at)
			 VALUES (?, ?, ?, ?, NULL, 'playing', ?)`
		).run(id, title?.id ?? body.titleId, body.episodeId ?? null, startPosition, now.toISOString());

		const se = seasonEpisode(body.episodeId);
		const entry = target ? await resolveStreams(target, se) : { provider: null, streams: [] as ProviderStream[] };
		const stream = pickStream(entry.streams);

		const subtitles = (stream?.subtitles ?? [])
			.filter((s) => typeof s.url === 'string' && s.url.length > 0)
			.slice(0, 40)
			.map((s, index) => ({
				url: s.url,
				label: s.label || `Subtitles ${index + 1}`,
				lang: s.lang || 'und'
			}));

		const qualityLabel = stream?.quality && stream.quality !== 'HLS' ? String(stream.quality) : null;

		return c.json({
			id,
			titleId: title?.id ?? body.titleId,
			episodeId: body.episodeId ?? null,
			manifestUrl: stream ? playbackUrl(stream) : null,
			fallbackEmbedUrl: null,
			subtitles,
			startPosition,
			duration: title?.runtimeMinutes ? title.runtimeMinutes * 60 : null,
			qualities: qualityLabel ? ['auto', qualityLabel] : ['auto'],
			audioTracks: [{ id: 'a0', label: stream?.dub ? `${stream.dub} audio` : 'Default audio' }],
			textTracks: subtitles.map((s, index) => ({ id: `s${index}`, label: s.label, lang: s.lang })),
			provider: entry.provider,
			expiresAt: new Date(now.getTime() + 6 * 3600_000).toISOString()
		});
	});

	/** Fire-and-forget warm-up so the next session resolves from cache. */
	app.post('/api/v1/playback/warm', async (c) => {
		const body = (await c.req.json().catch(() => ({}))) as {
			tmdbId?: string;
			titleId?: string;
			episodeId?: string;
			mediaType?: string;
		};
		const target = targetFor(body.titleId, body.tmdbId, body.mediaType);
		if (!target) return c.json({ ok: false });

		const se = seasonEpisode(body.episodeId);
		const params = new URLSearchParams({ warm: '1' });
		if (se) {
			params.set('season', String(se.season));
			params.set('episode', String(se.episode));
		}
		try {
			await fetch(
				`${SCRAPER_URL}/api/streams/${target.mediaType}/${target.tmdbId}?${params.toString()}`,
				{ signal: AbortSignal.timeout(2_000) }
			);
		} catch {
			/* warm-up is best effort */
		}
		return c.json({ ok: true });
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
