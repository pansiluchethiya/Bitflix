import { Hono } from 'hono';
import type { LiveTitle, LiveTitleDetail, Provider } from '@bitflix/shared';
import { backdropUrl, posterUrl, tmdb, TmdbError } from '../services/tmdb.ts';
import { stripLogoBackground } from '../services/logo.ts';

/**
 * Live TMDB endpoints.
 *
 * Search, streaming-service catalogues and title details are fetched from the
 * official TMDB API on demand — nothing here is served from the local
 * catalogue database. The API key stays server-side.
 */

const DEFAULT_REGION = 'US';

/** Local genre slugs → TMDB genre ids (movie + TV share the same taxonomy). */
const GENRE_IDS: Record<string, number> = {
	action: 28,
	'action-adventure': 10759,
	adventure: 12,
	animation: 16,
	comedy: 35,
	crime: 80,
	documentary: 99,
	drama: 18,
	family: 10751,
	fantasy: 14,
	history: 36,
	horror: 27,
	kids: 10762,
	music: 10402,
	mystery: 9648,
	news: 10763,
	reality: 10764,
	romance: 10749,
	'sci-fi-fantasy': 10765,
	'science-fiction': 878,
	soap: 10766,
	'tv-movie': 10770,
	talk: 10767,
	thriller: 53,
	war: 10752,
	'war-politics': 10768,
	western: 37
};

type TmdbList = {
	id: number;
	title?: string;
	name?: string;
	release_date?: string;
	first_air_date?: string;
	poster_path: string | null;
	backdrop_path: string | null;
	vote_average?: number;
	overview?: string;
	media_type?: string;
};

type TmdbProvider = {
	provider_id: number;
	provider_name: string;
	logo_path: string | null;
	display_priority?: number;
};

function year(value?: string): number | null {
	if (!value) return null;
	const parsed = Number(value.slice(0, 4));
	return Number.isFinite(parsed) ? parsed : null;
}

function toLiveTitle(item: TmdbList, fallbackType: 'movie' | 'tv'): LiveTitle {
	const mediaType = (item.media_type === 'tv' || item.media_type === 'movie'
		? item.media_type
		: fallbackType) as 'movie' | 'tv';
	return {
		id: `${mediaType}:${item.id}`,
		tmdbId: item.id,
		mediaType,
		name: item.title ?? item.name ?? 'Untitled',
		year: year(item.release_date ?? item.first_air_date),
		score:
			typeof item.vote_average === 'number' && item.vote_average > 0
				? Math.round(item.vote_average * 10) / 10
				: null,
		poster: item.poster_path
			? { url: posterUrl(item.poster_path, 'w500')!, width: 500, height: 750 }
			: null,
		backdrop: item.backdrop_path
			? { url: backdropUrl(item.backdrop_path, 'w1280')!, width: 1280, height: 720 }
			: null,
		overview: item.overview ?? ''
	};
}

function toProvider(item: TmdbProvider): Provider {
	return {
		id: item.provider_id,
		name: item.provider_name,
		logoUrl: item.logo_path ? posterUrl(item.logo_path, 'w300') : null,
		displayPriority: item.display_priority ?? null
	};
}

const region = (value: string | undefined) => (value && /^[A-Z]{2}$/.test(value) ? value : DEFAULT_REGION);

export const registerLiveRoutes = (app: Hono) => {
	// Live multi-search: movies, series and people, newest and most popular first.
	app.get('/api/v1/search', async (c) => {
		const q = (c.req.query('q') ?? '').trim();
		if (q.length === 0) return c.json({ items: [], page: 1, totalPages: 0 });

		const page = Math.min(Math.max(Number(c.req.query('page') ?? 1) || 1, 1), 500);

		try {
			const data = await tmdb<{ results: TmdbList[]; total_pages: number }>('/search/multi', {
				query: q,
				page: String(page),
				include_adult: 'false'
			});

			const items = data.results
				.filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
				.map((r) => toLiveTitle(r, 'movie'));

			return c.json({ items, page, totalPages: data.total_pages ?? 1 });
		} catch (err) {
			if (err instanceof TmdbError) {
				return c.json(
					{ error: { code: 'UPSTREAM', message: 'TMDB search is unavailable', retryable: true } },
					502
				);
			}
			throw err;
		}
	});

	// Streaming services available in a region, with official TMDB logos.
	app.get('/api/v1/providers', async (c) => {
		const regionCode = region(c.req.query('region'));
		try {
			const data = await tmdb<{ results: TmdbProvider[] }>('/watch/providers/movie', {
				watch_region: regionCode
			});
			const items = data.results
				.map(toProvider)
				.sort((a, b) => (a.displayPriority ?? 999) - (b.displayPriority ?? 999));
			return c.json({ items, region: regionCode });
		} catch (err) {
			if (err instanceof TmdbError) {
				return c.json(
					{ error: { code: 'UPSTREAM', message: 'TMDB providers are unavailable', retryable: true } },
					502
				);
			}
			throw err;
		}
	});

	// Discover by genre, keyword theme or streaming service — always live.
	app.get('/api/v1/discover', async (c) => {
		const media = c.req.query('media') === 'tv' ? 'tv' : 'movie';
		const regionCode = region(c.req.query('region'));
		const page = Math.min(Math.max(Number(c.req.query('page') ?? 1) || 1, 1), 500);

		const params: Record<string, string> = {
			page: String(page),
			watch_region: regionCode,
			sort_by: 'popularity.desc',
			include_adult: 'false'
		};

		const genre = c.req.query('genre');
		if (genre) {
			const genreId = /^\d+$/.test(genre) ? genre : GENRE_IDS[genre];
			if (genreId) params.with_genres = String(genreId);
		}

		const provider = c.req.query('provider');
		if (provider && /^\d+$/.test(provider)) {
			params.with_watch_providers = provider;
			params.watch_region = regionCode;
		}

		const theme = (c.req.query('theme') ?? '').trim();
		if (theme) {
			try {
				const keywords = await tmdb<{ results: { id: number }[] }>('/search/keyword', {
					query: theme
				});
				const match = keywords.results?.[0];
				if (!match) return c.json({ items: [], page, totalPages: 0 });
				params.with_keywords = String(match.id);
			} catch (err) {
				if (err instanceof TmdbError) {
					return c.json(
						{ error: { code: 'UPSTREAM', message: 'TMDB is unavailable', retryable: true } },
						502
					);
				}
				throw err;
			}
		}

		const language = (c.req.query('language') ?? '').trim();
		if (language) params.with_original_language = language;

		const sort = c.req.query('sort');
		if (sort === 'rating') params.sort_by = 'vote_average.desc';
		else if (sort === 'newest') {
			params.sort_by = media === 'tv' ? 'first_air_date.desc' : 'primary_release_date.desc';
		} else if (sort === 'oldest') {
			params.sort_by = media === 'tv' ? 'first_air_date.asc' : 'primary_release_date.asc';
		}

		const voteGte = c.req.query('vote_gte');
		if (voteGte && /^\\d+(\\.\\d+)?$/.test(voteGte)) params['vote_average.gte'] = voteGte;

		const fromYear = c.req.query('from_year');
		if (fromYear && /^\\d{4}$/.test(fromYear)) {
			const key = media === 'tv' ? 'first_air_date.gte' : 'primary_release_date.gte';
			params[key] = `${fromYear}-01-01`;
		}
		const toYear = c.req.query('to_year');
		if (toYear && /^\\d{4}$/.test(toYear)) {
			const key = media === 'tv' ? 'first_air_date.lte' : 'primary_release_date.lte';
			params[key] = `${toYear}-12-31`;
		}

		try {
			const data = await tmdb<{ results: TmdbList[]; total_pages: number }>(
				`/discover/${media}`,
				params
			);
			return c.json({
				items: data.results.map((r) => toLiveTitle(r, media)),
				page,
				totalPages: data.total_pages ?? 1
			});
		} catch (err) {
			if (err instanceof TmdbError) {
				return c.json(
					{ error: { code: 'UPSTREAM', message: 'TMDB is unavailable', retryable: true } },
					502
				);
			}
			throw err;
		}
	});

	// Full live detail for a TMDB title, including cast, trailer and services.
	app.get('/api/v1/tmdb/:mediaType/:tmdbId', async (c) => {
		const mediaType = c.req.param('mediaType');
		const tmdbId = c.req.param('tmdbId');
		if ((mediaType !== 'movie' && mediaType !== 'tv') || !/^\d+$/.test(tmdbId)) {
			return c.json(
				{ error: { code: 'BAD_REQUEST', message: 'Invalid title reference', retryable: false } },
				400
			);
		}

		type Detail = TmdbList & {
			tagline?: string;
			runtime?: number;
			episode_run_time?: number[];
			status?: string;
			genres?: { name: string }[];
			credits?: { cast: { name: string; character?: string; profile_path: string | null }[] };
			videos?: { results: { key: string; site: string; type: string; official?: boolean }[] };
			'watch/providers'?: { results?: Record<string, { link?: string; flatrate?: TmdbProvider[] }> };
		};

		try {
			const data = await tmdb<Detail>(`/${mediaType}/${tmdbId}`, {
				append_to_response: 'credits,videos,watch/providers'
			});

			const trailer = data.videos?.results?.find((v) => v.site === 'YouTube' && v.type === 'Trailer');
			const providerList = data['watch/providers']?.results?.[region(c.req.query('region'))];
			const providers = (providerList?.flatrate ?? []).map(toProvider);

			const detail: LiveTitleDetail = {
				...toLiveTitle({ ...data, media_type: mediaType }, mediaType),
				tagline: data.tagline?.trim() || null,
				genres: (data.genres ?? []).map((g) => g.name),
				runtimeMinutes: data.runtime ?? data.episode_run_time?.[0] ?? null,
				status: data.status ?? null,
				credits: (data.credits?.cast ?? []).slice(0, 12).map((person) => ({
					name: person.name,
					character: person.character ?? null,
					photo: person.profile_path
						? { url: posterUrl(person.profile_path, 'w185')!, width: 185, height: 278 }
						: null
				})),
				trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
				providers
			};

			return c.json(detail);
		} catch (err) {
			if (err instanceof TmdbError) {
				return c.json(
					{ error: { code: 'UPSTREAM', message: 'TMDB title is unavailable', retryable: true } },
					502
				);
			}
			throw err;
		}
	});

	// Monochrome, background-free service logos (original resolution + alpha).
	app.get('/api/v1/logo', async (c) => {
		const src = c.req.query('src');
		if (!src || !src.startsWith('https://image.tmdb.org/')) {
			return c.json(
				{ error: { code: 'BAD_REQUEST', message: 'Invalid logo source', retryable: false } },
				400
			);
		}

		try {
			const res = await fetch(src, { signal: AbortSignal.timeout(15_000) });
			if (!res.ok) throw new Error(String(res.status));
			const input = Buffer.from(await res.arrayBuffer());
			const output = stripLogoBackground(input, c.req.query('tone') === 'light' ? 'light' : 'dark');
			return c.body(output as unknown as ArrayBuffer, 200, {
				'content-type': 'image/png',
				'cache-control': 'public, max-age=86400'
			});
		} catch {
			return c.json(
				{ error: { code: 'UPSTREAM', message: 'Logo unavailable', retryable: true } },
				502
			);
		}
	});
};