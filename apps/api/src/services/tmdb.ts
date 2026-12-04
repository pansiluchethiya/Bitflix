/**
 * TMDB metadata client.
 *
 * Used at seed time and, optionally, for enrichment. This is an official public
 * API with published terms — not scraping. The key is read from the environment
 * and never committed.
 */

const BASE = 'https://api.themoviedb.org/3';
export const IMAGE_BASE = 'https://image.tmdb.org/t/p';

export type TmdbGenre = { id: number; name: string };

export type TmdbMovie = {
	id: number;
	title: string;
	original_title: string;
	overview: string;
	tagline?: string;
	release_date?: string;
	runtime?: number;
	status?: string;
	adult?: boolean;
	vote_average: number;
	vote_count: number;
	popularity: number;
	poster_path: string | null;
	backdrop_path: string | null;
	genre_ids?: number[];
	genres?: TmdbGenre[];
	production_companies?: { id: number; name: string; logo_path: string | null }[];
	production_countries?: { iso_3166_1: string; name: string }[];
	spoken_languages?: { iso_639_1: string; english_name: string }[];
	keywords?: { keywords?: TmdbGenre[]; results?: TmdbGenre[] };
	credits?: TmdbCredits;
	reviews?: { results: TmdbReview[] };
	release_dates?: {
		results: { iso_3166_1: string; release_dates: { certification: string }[] }[];
	};
};

export type TmdbSeries = {
	id: number;
	name: string;
	original_name: string;
	overview: string;
	tagline?: string;
	first_air_date?: string;
	episode_run_time?: number[];
	number_of_seasons?: number;
	number_of_episodes?: number;
	status?: string;
	vote_average: number;
	vote_count: number;
	popularity: number;
	original_language: string;
	poster_path: string | null;
	backdrop_path: string | null;
	genre_ids?: number[];
	genres?: TmdbGenre[];
	production_companies?: { id: number; name: string; logo_path: string | null }[];
	origin_country?: string[];
	spoken_languages?: { iso_639_1: string; english_name: string }[];
	keywords?: { keywords?: TmdbGenre[]; results?: TmdbGenre[] };
	seasons?: TmdbSeasonSummary[];
	last_episode_to_air?: { runtime?: number | null };
	credits?: TmdbCredits;
	reviews?: { results: TmdbReview[] };
	content_ratings?: { results: { iso_3166_1: string; rating: string }[] };
};

export type TmdbSeasonSummary = {
	season_number: number;
	name: string;
	episode_count: number;
	air_date: string | null;
	poster_path: string | null;
};

export type TmdbDiscover<T> = { page: number; results: T[]; total_pages: number };

export type TmdbCredits = {
	cast: { id: number; name: string; character?: string; order: number; profile_path: string | null }[];
	crew: { id: number; name: string; job: string; department: string; profile_path: string | null }[];
};

export type TmdbReview = {
	id: string;
	author: string;
	content: string;
	created_at: string;
	author_details?: { rating: number | null };
};

export type TmdbSeason = {
	episodes: {
		id: number;
		episode_number: number;
		name: string;
		overview: string;
		air_date: string | null;
		runtime: number | null;
		still_path: string | null;
	}[];
};

export class TmdbError extends Error {}

const cache = new Map<string, unknown>();

export async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
	const key = process.env.TMDB_API_KEY;
	if (!key) throw new TmdbError('TMDB_API_KEY is not set');

	const query = new URLSearchParams({ api_key: key, ...params });
	const url = `${BASE}${path}?${query}`;

	const cached = cache.get(url);
	if (cached) return cached as T;

	const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
	if (!res.ok) {
		throw new TmdbError(`TMDB ${path} failed with ${res.status}`);
	}

	const body = (await res.json()) as T;
	cache.set(url, body);
	return body;
}

export const posterUrl = (path: string | null, size = 'w500') =>
	path ? `${IMAGE_BASE}/${size}${path}` : null;

export const backdropUrl = (path: string | null, size = 'w1280') =>
	path ? `${IMAGE_BASE}/${size}${path}` : null;

export const stillUrl = (path: string | null) => (path ? `${IMAGE_BASE}/w300${path}` : null);
