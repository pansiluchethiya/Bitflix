import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import type { ApiErrorCode, ContentType } from '@bitflix/shared';
import { db, dbPath, isSeeded } from './db/client.ts';
import {
	getEpisodes,
	getReviews,
	getTitle,
	listGenres,
	listStudios,
	listTitles
} from './repos/catalogue.ts';
import { buildHomeFeed } from './services/home.ts';
import { registerIptvRoutes } from './routes/iptv.ts';
import { registerPlaybackRoutes } from './routes/playback.ts';
import { registerLiveRoutes } from './routes/discover.ts';
import { registerScraperRoutes } from './routes/scraper.ts';

const app = new Hono();

const startedAt = Date.now();

app.use('*', async (c, next) => {
	const start = performance.now();
	await next();
	const ms = (performance.now() - start).toFixed(1);
	console.log(
		JSON.stringify({
			level: 'info',
			msg: 'request',
			method: c.req.method,
			path: c.req.path,
			status: c.res.status,
			durationMs: Number(ms)
		})
	);
});

// Browser requests come from the SvelteKit origin, which differs from the API
// port in dev. Allow loopback hosts plus any explicitly configured origin(s).
const allowedOrigins = (process.env.WEB_ORIGIN ?? '')
	.split(',')
	.map((o) => o.trim())
	.filter(Boolean);

const originAllowed = (origin: string | undefined): string | null => {
	if (!origin) return null;
	if (allowedOrigins.includes(origin)) return origin;
	try {
		const { protocol, hostname } = new URL(origin);
		if (protocol !== 'http:' && protocol !== 'https:') return null;
		if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return origin;
	} catch {
		return null;
	}
	return null;
};

app.use('/api/*', cors({ origin: originAllowed, credentials: false }));
app.use('/iptv/*', cors({ origin: originAllowed }));

app.get('/health', (c) =>
	c.json({
		status: 'ok',
		version: '3.0.0-alpha.0',
		uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
		db: { path: dbPath, seeded: isSeeded() }
	})
);

app.get('/api/v1/genres', (c) => c.json({ items: listGenres() }));

app.get('/api/v1/studios', (c) => c.json({ items: listStudios() }));

app.get('/api/v1/titles', (c) => {
	const q = c.req.query();
	const types = (q.type ?? '')
		.split(',')
		.map((t) => t.trim())
		.filter(Boolean) as ContentType[];

	const SORTS = ['trending', 'newest', 'rating', 'az'] as const;
	type Sort = (typeof SORTS)[number];
	const sort = SORTS.includes(q.sort as Sort) ? (q.sort as Sort) : 'trending';

	const num = (value: string | undefined): number | undefined => {
		if (!value) return undefined;
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : undefined;
	};

	const result = listTitles({
		types: types.length > 0 ? types : undefined,
		genre: q.genre || undefined,
		studio: q.studio || undefined,
		q: q.q || undefined,
		decade: num(q.decade),
		minRating: num(q.rating),
		sort,
		limit: num(q.limit) ?? 24,
		offset: num(q.offset) ?? 0
	});

	return c.json({
		items: result.items,
		nextCursor: result.nextOffset === null ? null : String(result.nextOffset),
		total: result.total
	});
});

app.get('/api/v1/titles/:id', (c) => {
	const title = getTitle(c.req.param('id'));
	if (!title) {
		return c.json(
			{ error: { code: 'NOT_FOUND', message: 'Title not found', retryable: false } },
			404
		);
	}
	return c.json(title);
});

app.get('/api/v1/titles/:id/episodes', (c) => {
	const season = c.req.query('season');
	return c.json({
		items: getEpisodes(c.req.param('id'), season === undefined ? undefined : Number(season))
	});
});

app.get('/api/v1/titles/:id/reviews', (c) =>
	c.json({ items: getReviews(c.req.param('id'), c.req.query('source') || undefined) })
);

app.get('/api/v1/home', (c) => c.json(buildHomeFeed()));

registerIptvRoutes(app);
registerPlaybackRoutes(app);
registerLiveRoutes(app);
registerScraperRoutes(app);

app.notFound((c) =>
	c.json({ error: { code: 'NOT_FOUND', message: 'Route not found', retryable: false } }, 404)
);

app.onError((err, c) => {
	if (err instanceof HTTPException) {
		return c.json(
			{ error: { code: 'BAD_REQUEST', message: err.message, retryable: false } },
			err.status
		);
	}
	console.error(JSON.stringify({ level: 'error', msg: 'unhandled', error: String(err) }));
	const code: ApiErrorCode = 'INTERNAL';
	return c.json({ error: { code, message: 'Internal server error', retryable: true } }, 500);
});

const port = Number(process.env.PORT ?? 8787);

serve({ fetch: app.fetch, port }, (info) => {
	console.log(
		JSON.stringify({ level: 'info', msg: 'listening', port: info.port, db: dbPath, seeded: isSeeded() })
	);
});

// Keep a handle so the module is not tree-shaken in tooling that imports it.
export { app, db };
