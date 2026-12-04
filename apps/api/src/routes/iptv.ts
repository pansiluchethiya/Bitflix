import type { Hono } from 'hono';
import { db } from '../db/client.ts';
import { buildM3u, buildXmltv, EPG_SOURCES, refreshSource } from '../services/epg.ts';
import { importPlaylist, reconcileChannels } from '../services/m3u.ts';
const MAX_PLAYLIST_BYTES = 8 * 1024 * 1024;

/** Reject loopback and RFC1918 targets so the import URL cannot probe the host. */
function isPrivateHost(hostname: string): boolean {
	const host = hostname.toLowerCase();
	if (host === 'localhost' || host === '0.0.0.0' || host === '::1' || host.endsWith('.local')) return true;
	if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
	if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
	return false;
}

/**
 * IPTV surface.
 * Both exports are generated from our own tables, so the contract is stable
 * regardless of which upstream XMLTV feeds are configured.
 */
export function registerIptvRoutes(app: Hono) {
	app.get('/iptv/playlist.m3u', (c) => {
		c.header('content-type', 'audio/x-mpegurl; charset=utf-8');
		c.header('cache-control', 'public, max-age=60');
		return c.body(buildM3u());
	});

	app.get('/iptv/epg.xml', (c) => {
		const from = c.req.query('from');
		const to = c.req.query('to');
		const start = from ? new Date(from) : new Date(Date.now() - 12 * 3600_000);
		const end = to ? new Date(to) : new Date(Date.now() + 60 * 3600_000);

		c.header('content-type', 'application/xml; charset=utf-8');
		c.header('cache-control', 'public, max-age=300');
		return c.body(buildXmltv(start.toISOString(), end.toISOString()));
	});

	app.get('/iptv/sources', (c) =>
		c.json({
			items: EPG_SOURCES.map((s) => ({ id: s.id, name: s.name, url: s.url }))
		})
	);

	app.get('/iptv/channels', (c) => {
		const rows = db
			.prepare(
				`SELECT id, tvg_id, name, "group", language, logo_url, stream_url, epg_source_id
				 FROM channels ORDER BY "group", name`
			)
			.all() as Record<string, unknown>[];

		return c.json({
			items: rows.map((r) => ({
				id: String(r.id),
				tvgId: String(r.tvg_id),
				name: String(r.name),
				group: String(r.group),
				language: (r.language as string | null) ?? null,
				logoUrl: (r.logo_url as string | null) ?? null,
				hasStream: Boolean(r.stream_url),
				epgSourceId: (r.epg_source_id as string | null) ?? null
			}))
		});
	});

	/** Channel detail plus whatever is airing now, for the player chrome. */
	app.get('/iptv/channels/:id', (c) => {
		const row = db
			.prepare(
				`SELECT id, tvg_id, name, "group", language, logo_url, stream_url, epg_source_id
				 FROM channels WHERE id = ? OR tvg_id = ?`
			)
			.get(c.req.param('id'), c.req.param('id')) as Record<string, unknown> | undefined;

		if (!row) {
			return c.json({ error: { code: 'NOT_FOUND', message: 'Channel not found', retryable: false } }, 404);
		}

		const nowIso = new Date().toISOString();
		const current = db
			.prepare(
				`SELECT title, description, category, starts_at, ends_at, icon_url
				 FROM programmes WHERE channel_id = ? AND starts_at <= ? AND ends_at > ?
				 ORDER BY starts_at DESC LIMIT 1`
			)
			.get(String(row.id), nowIso, nowIso) as Record<string, unknown> | undefined;

		const upcoming = db
			.prepare(
				`SELECT title, starts_at, ends_at FROM programmes
				 WHERE channel_id = ? AND starts_at > ? ORDER BY starts_at ASC LIMIT 5`
			)
			.all(String(row.id), nowIso) as Record<string, unknown>[];

		return c.json({
			id: String(row.id),
			tvgId: String(row.tvg_id),
			name: String(row.name),
			group: String(row.group),
			language: (row.language as string | null) ?? null,
			logoUrl: (row.logo_url as string | null) ?? null,
			hasStream: Boolean(row.stream_url),
			epgSourceId: (row.epg_source_id as string | null) ?? null,
			now: current
				? {
						title: String(current.title),
						description: (current.description as string | null) ?? null,
						category: (current.category as string | null) ?? null,
						startsAt: String(current.starts_at),
						endsAt: String(current.ends_at),
						iconUrl: (current.icon_url as string | null) ?? null
					}
				: null,
			upcoming: upcoming.map((p) => ({
				title: String(p.title),
				startsAt: String(p.starts_at),
				endsAt: String(p.ends_at)
			}))
		});
	});

	/**
	 * Redirect to the operator-supplied stream. We never proxy or restream:
	 * upstream auth, CORS and DRM stay with the provider the operator pays for.
	 */
	app.get('/iptv/stream/:id', (c) => {
		const row = db.prepare('SELECT stream_url FROM channels WHERE id = ?').get(c.req.param('id')) as
			| { stream_url: string | null }
			| undefined;

		if (!row?.stream_url) {
			return c.json(
				{ error: { code: 'NOT_FOUND', message: 'No stream URL for this channel', retryable: false } },
				404
			);
		}

		return c.redirect(row.stream_url, 302);
	});

	/**
	 * Import an operator playlist. Accepts either raw M3U text (text/plain) or
	 * JSON `{ url }` / `{ playlist }`. Guarded by the operator token when set.
	 */
	app.post('/iptv/import', async (c) => {
		const token = process.env.BITFLIX_ADMIN_TOKEN;
		if (token && c.req.header('authorization') !== `Bearer ${token}`) {
			return c.json({ error: { code: 'FORBIDDEN', message: 'Operator token required' } }, 403);
		}

		const type = c.req.header('content-type') ?? '';
		let playlist: string | null = null;
		let source = 'import';

		if (type.includes('application/json')) {
			const body = (await c.req.json().catch(() => ({}))) as { url?: string; playlist?: string; name?: string };
			source = body.name?.trim() || 'import';

			if (typeof body.playlist === 'string' && body.playlist.trim()) {
				playlist = body.playlist;
			} else if (typeof body.url === 'string' && body.url.trim()) {
				const target = body.url.trim();
				let parsed: URL;
				try {
					parsed = new URL(target);
				} catch {
					return c.json({ error: { code: 'BAD_REQUEST', message: 'Invalid playlist URL', retryable: false } }, 400);
				}

				if (!['http:', 'https:'].includes(parsed.protocol) || isPrivateHost(parsed.hostname)) {
					return c.json(
						{ error: { code: 'BAD_REQUEST', message: 'Playlist URL must be public http(s)', retryable: false } },
						400
					);
				}

				const res = await fetch(target, {
					headers: { 'user-agent': 'Bitflix/3.0 (+playlist-import)', accept: '*/*' },
					signal: AbortSignal.timeout(30_000)
				}).catch(() => null);

				if (!res?.ok) {
					return c.json(
						{ error: { code: 'UPSTREAM_UNAVAILABLE', message: `Playlist fetch failed (${res?.status ?? 'network'})`, retryable: true } },
						502
					);
				}

				const reported = Number(res.headers.get('content-length') ?? 0);
				if (reported > MAX_PLAYLIST_BYTES) {
					return c.json({ error: { code: 'BAD_REQUEST', message: 'Playlist too large', retryable: false } }, 413);
				}

				const bytes = new Uint8Array(await res.arrayBuffer());
				if (bytes.byteLength > MAX_PLAYLIST_BYTES) {
					return c.json({ error: { code: 'BAD_REQUEST', message: 'Playlist too large', retryable: false } }, 413);
				}
				playlist = new TextDecoder().decode(bytes);
			}
		} else {
			playlist = await c.req.text();
		}

		if (!playlist || !playlist.trim()) {
			return c.json({ error: { code: 'BAD_REQUEST', message: 'No playlist provided', retryable: false } }, 400);
		}

		try {
			const result = importPlaylist(playlist, source);
			return c.json({ ok: true, ...result });
		} catch (err) {
			return c.json(
				{ error: { code: 'BAD_REQUEST', message: String(err), retryable: false } },
				400
			);
		}
	});

	app.get('/iptv/epg', (c) => {
		const date = c.req.query('date') ?? new Date().toISOString().slice(0, 10);
		const channel = c.req.query('channel');

		const dayStart = new Date(`${date}T00:00:00.000Z`);
		const dayEnd = new Date(dayStart.getTime() + 24 * 3600_000);

		const params: unknown[] = [dayStart.toISOString(), dayEnd.toISOString()];
		let channelClause = '';
		if (channel) {
			channelClause = 'AND c.id = ?';
			params.push(channel);
		}

		const rows = db
			.prepare(
				`SELECT c.id AS channel_id, c.tvg_id, c.name AS channel_name, c."group",
				        p.title, p.description, p.category, p.starts_at, p.ends_at, p.icon_url, p.catch_up
				 FROM programmes p JOIN channels c ON c.id = p.channel_id
				 WHERE p.starts_at >= ? AND p.starts_at < ? ${channelClause}
				 ORDER BY c.name ASC, p.starts_at ASC`
			)
			.all(...(params as never[])) as Record<string, unknown>[];

		return c.json({
			date,
			items: rows.map((r) => ({
				channelId: String(r.channel_id),
				channelTvgId: String(r.tvg_id),
				channelName: String(r.channel_name),
				group: String(r.group),
				title: String(r.title),
				description: (r.description as string | null) ?? null,
				category: (r.category as string | null) ?? null,
				startsAt: String(r.starts_at),
				endsAt: String(r.ends_at),
				iconUrl: (r.icon_url as string | null) ?? null,
				catchUp: Number(r.catch_up ?? 0) === 1
			}))
		});
	});

	/**
	 * Operator reconciliation: pair guide-only channels with stream-only
	 * channels by name when the two sources use different ID schemes.
	 */
	app.post('/iptv/match', async (c) => {
		const token = process.env.BITFLIX_ADMIN_TOKEN;
		if (token && c.req.header('authorization') !== `Bearer ${token}`) {
			return c.json({ error: { code: 'FORBIDDEN', message: 'Operator token required' } }, 403);
		}

		const body = (await c.req.json().catch(() => ({}))) as { prune?: boolean };
		return c.json({ ok: true, ...reconcileChannels({ prune: body.prune === true }) });
	});

	app.get('/iptv/status', (c) => {
		const counts = db
			.prepare(
				`SELECT
				   (SELECT COUNT(*) FROM channels) AS channels,
				   (SELECT COUNT(*) FROM channels WHERE stream_url IS NOT NULL) AS channelsWithStream,
				   (SELECT COUNT(*) FROM programmes) AS programmes,
				   (SELECT COUNT(*) FROM epg_sources) AS epgSources`
			)
			.get() as Record<string, number>;

		return c.json({
			...counts,
			sources: EPG_SOURCES.map((s) => ({ id: s.id, name: s.name, url: s.url }))
		});
	});

	/** Manual sync. In production this should require an operator token. */
	app.post('/iptv/refresh', async (c) => {
		const token = process.env.BITFLIX_ADMIN_TOKEN;
		if (token && c.req.header('authorization') !== `Bearer ${token}`) {
			return c.json({ error: { code: 'FORBIDDEN', message: 'Operator token required' } }, 403);
		}

		const only = c.req.query('source');
		const sources = only ? EPG_SOURCES.filter((s) => s.id === only) : EPG_SOURCES;
		const results = [];
		for (const source of sources) results.push(await refreshSource(source));

		return c.json({ results, totalBytes: results.reduce((n, r) => n + r.bytes, 0) });
	});
}
