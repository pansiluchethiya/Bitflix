import { json } from '@sveltejs/kit';
import { getRiveStreams } from '$lib/server/rive.js';
import { getVidlinkStreams } from '$lib/server/vidlink.js';

/**
 * Stream resolver.
 *
 * Resolves a TMDB id to a directly playable HLS manifest. The result is cached
 * for a few minutes because a cold resolve costs an upstream scrape; a warm
 * one is a single in-memory lookup. `?warm=1` resolves in the background so a
 * click on Play does not pay the cost.
 */

const CACHE_TTL = 15 * 60_000;
const RESOLVE_DEADLINE = 10_000;

const cache = new Map(); // key -> { t, provider, streams }
const inflight = new Map(); // key -> Promise
const health = new Map(); // provider -> { fails, t }

const PROVIDERS = [
	{ name: 'rive', fn: (id, type, s, e) => getRiveStreams(id, type, s, e) },
	{ name: 'vidlink', fn: (id, type, s, e) => getVidlinkStreams(id, type, s, e) }
];
function healthOk(name) {
	const h = health.get(name);
	if (!h) return true;
	if (h.fails >= 3 && Date.now() - h.t < 120_000) return false;
	return true;
}
function markOk(name) {
	health.set(name, { fails: 0, t: Date.now() });
}
function markFail(name) {
	const h = health.get(name) || { fails: 0, t: Date.now() };
	h.fails += 1;
	h.t = Date.now();
	health.set(name, h);
}

function keyOf(type, id, season, episode) {
	return `${type}:${id}:${season ?? ''}:${episode ?? ''}`;
}

async function resolve(key, type, id, season, episode) {
	const existing = inflight.get(key);
	if (existing) return existing;

	const run = (async () => {
		const active = PROVIDERS.filter((p) => healthOk(p.name));
		if (active.length === 0) return null;

		// Start everything at once, but honour provider priority: rive carries
		// subtitles and plays without extra headers, so wait for it first and
		// only fall through to vidlink if it comes back empty.
		const attempts = active.map((p) =>
			p
				.fn(id, type, season, episode)
				.then((streams) => (streams && streams.length > 0 ? streams : null))
				.catch(() => null)
		);

		const deadline = Date.now() + RESOLVE_DEADLINE;
		for (let i = 0; i < active.length; i += 1) {
			const remaining = Math.max(0, deadline - Date.now());
			const streams = await Promise.race([
				attempts[i],
				new Promise((r) => setTimeout(() => r(null), remaining))
			]);

			if (streams && streams.length > 0) {
				markOk(active[i].name);
				const winner = { provider: active[i].name, streams };
				cache.set(key, { t: Date.now(), ...winner });
				return winner;
			}
			markFail(active[i].name);
			if (Date.now() >= deadline) break;
		}

		return null;
	})().finally(() => inflight.delete(key));

	inflight.set(key, run);
	return run;
}

export async function GET({ params, url }) {
	const { type, id } = params;
	const season = url.searchParams.get('season') ?? undefined;
	const episode = url.searchParams.get('episode') ?? undefined;
	const key = keyOf(type, id, season, episode);
	const cached = cache.get(key);
	const cachedFresh = Boolean(cached && Date.now() - cached.t < CACHE_TTL);

	if (url.searchParams.get('warm') === '1') {
		if (!cachedFresh) void resolve(key, type, id, season, episode);
		return json({ success: true, warm: true, cached: cachedFresh });
	}

	if (cached && cachedFresh && !url.searchParams.get('fresh')) {
		return json(
			{
				success: true,
				tmdbId: id,
				provider: cached.provider,
				streams: cached.streams,
				count: cached.streams.length,
				cached: true
			},
			{ headers: { 'cache-control': 'public, max-age=60' } }
		);
	}

	const winner = await resolve(key, type, id, season, episode);
	const streams = winner?.streams ?? [];

	return json({
		success: true,
		tmdbId: id,
		provider: winner?.provider ?? null,
		streams,
		count: streams.length,
		cached: false
	});
}
