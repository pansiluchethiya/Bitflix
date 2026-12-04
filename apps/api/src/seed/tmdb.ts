/**
 * Seed the catalogue from TMDB.
 *
 * This is the real data path: official public API, no scraping. Every title,
 * rating, review, credit and still stored here comes from TMDB and is labelled
 * as such in the product. Artwork URLs point at TMDB's CDN; the client keeps
 * its generated-art fallback for titles without a poster.
 */

import { db } from '../db/client.ts';
import {
	backdropUrl,
	posterUrl,
	stillUrl,
	tmdb,
	type TmdbCredits,
	type TmdbDiscover,
	type TmdbGenre,
	type TmdbMovie,
	type TmdbReview,
	type TmdbSeason,
	type TmdbSeasonSummary,
	type TmdbSeries
} from '../services/tmdb.ts';

type Kind = 'movie' | 'series' | 'anime' | 'kdrama';

type Pick = { kind: Kind; tmdbId: number; media: 'movie' | 'tv'; popularity: number };

type NormalisedCredit = {
	personId: string;
	name: string;
	photoUrl: string | null;
	role: 'actor' | 'director';
	character: string | null;
	order: number;
};

type NormalisedEpisode = {
	id: string;
	seasonNumber: number;
	episodeNumber: number;
	absoluteNumber: number;
	name: string;
	synopsis: string | null;
	runtimeMinutes: number | null;
	airDate: string | null;
	stillUrl: string | null;
};

type NormalisedTitle = {
	id: string;
	slug: string;
	type: Kind;
	name: string;
	originalName: string | null;
	tagline: string | null;
	synopsis: string;
	year: number | null;
	releaseDate: string | null;
	runtimeMinutes: number | null;
	ageRating: string | null;
	studioId: string | null;
	studioName: string | null;
	studioLogoUrl: string | null;
	status: 'released' | 'airing' | 'upcoming' | 'ended';
	countries: string[];
	languages: string[];
	subtitleLanguages: string[];
	awards: string[];
	keywords: string[];
	posterUrl: string | null;
	backdropUrl: string | null;
	popularity: number;
	addedAt: string;
	genres: string[];
	score: number | null;
	votes: number | null;
	reviews: {
		id: string;
		author: string;
		headline: string | null;
		body: string;
		score: number | null;
		publishedAt: string;
	}[];
	credits: NormalisedCredit[];
	seasons: {
		id: string;
		number: number;
		name: string;
		episodeCount: number;
		airDate: string | null;
	}[];
	episodes: NormalisedEpisode[];
};

const slugify = (value: string) =>
	value
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '') || 'untitled';

const COUNTRY_NAMES: Record<string, string> = {
	US: 'United States',
	GB: 'United Kingdom',
	KR: 'South Korea',
	JP: 'Japan',
	CA: 'Canada',
	AU: 'Australia',
	FR: 'France',
	DE: 'Germany',
	IN: 'India',
	CN: 'China',
	ES: 'Spain',
	IT: 'Italy',
	MX: 'Mexico',
	BR: 'Brazil',
	SE: 'Sweden',
	DK: 'Denmark',
	NO: 'Norway',
	NL: 'Netherlands',
	IE: 'Ireland',
	NZ: 'New Zealand',
	TH: 'Thailand',
	TR: 'Turkey',
	HK: 'Hong Kong',
	TW: 'Taiwan'
};

function languageNames(value: { english_name?: string; name?: string }[] | undefined): string[] {
	const names = (value ?? []).map((l) => l.english_name ?? l.name).filter((n): n is string => Boolean(n));
	return [...new Set(names)];
}

function certification(movie: TmdbMovie): string | null {
	const us = movie.release_dates?.results.find((r) => r.iso_3166_1 === 'US');
	return us?.release_dates.find((d) => d.certification)?.certification ?? null;
}

function tvCertification(series: TmdbSeries): string | null {
	const us = series.content_ratings?.results.find((r) => r.iso_3166_1 === 'US');
	return us?.rating || null;
}

function keywordsOf(media: TmdbMovie | TmdbSeries): string[] {
	const bag = media.keywords;
	const list = bag?.keywords ?? bag?.results ?? [];
	return [...new Set(list.map((k) => k.name))].slice(0, 12);
}

function reviewBody(value: string): string {
	return value.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1600);
}

function normaliseReviews(reviews: TmdbReview[] | undefined): NormalisedTitle['reviews'] {
	return (reviews ?? []).slice(0, 8).map((r) => ({
		id: `rev_tmdb_${r.id}`,
		author: r.author || 'TMDB member',
		headline: null,
		body: reviewBody(r.content),
		score:
			typeof r.author_details?.rating === 'number' && r.author_details.rating > 0
				? r.author_details.rating
				: null,
		publishedAt: new Date(r.created_at).toISOString()
	}));
}

function normaliseCredits(credits: TmdbCredits | undefined): NormalisedCredit[] {
	if (!credits) return [];

	const directors = credits.crew
		.filter((c) => c.job === 'Director')
		.slice(0, 2)
		.map((c, index) => ({
			personId: `p_${c.id}`,
			name: c.name,
			photoUrl: posterUrl(c.profile_path, 'w185'),
			role: 'director' as const,
			character: null,
			order: index
		}));

	const actors = credits.cast.slice(0, 12).map((c, index) => ({
		personId: `p_${c.id}`,
		name: c.name,
		photoUrl: posterUrl(c.profile_path, 'w185'),
		role: 'actor' as const,
		character: c.character || null,
		order: index + 1
	}));

	return [...directors, ...actors];
}

/* -------------------------------------------------------------------------- */
/* Discovery                                                                   */
/* -------------------------------------------------------------------------- */

const PRIORITY: Record<Kind, number> = { movie: 1, series: 1, kdrama: 2, anime: 2 };

async function discover(): Promise<Pick[]> {
	const picks = new Map<string, Pick>();

	const add = (kind: Kind, media: 'movie' | 'tv', id: number, popularity: number) => {
		const key = `${media}:${id}`;
		const existing = picks.get(key);
		if (!existing || PRIORITY[kind] > PRIORITY[existing.kind]) {
			picks.set(key, { kind, tmdbId: id, media, popularity });
		}
	};

	const [moviePopular, movieTop, tvPopular, tvTop, kdrama, anime] = await Promise.all([
		tmdb<TmdbDiscover<TmdbMovie>>('/movie/popular', { page: '1' }),
		tmdb<TmdbDiscover<TmdbMovie>>('/movie/top_rated', { page: '1' }),
		tmdb<TmdbDiscover<TmdbSeries>>('/tv/popular', { page: '1' }),
		tmdb<TmdbDiscover<TmdbSeries>>('/tv/top_rated', { page: '1' }),
		tmdb<TmdbDiscover<TmdbSeries>>('/discover/tv', {
			with_original_language: 'ko',
			sort_by: 'popularity.desc',
			'vote_count.gte': '50',
			page: '1'
		}),
		tmdb<TmdbDiscover<TmdbSeries>>('/discover/tv', {
			with_genres: '16',
			with_original_language: 'ja',
			sort_by: 'popularity.desc',
			'vote_count.gte': '50',
			page: '1'
		})
	]);

	for (const m of moviePopular.results) add('movie', 'movie', m.id, m.popularity);
	for (const m of movieTop.results) add('movie', 'movie', m.id, m.popularity);
	for (const s of tvPopular.results) add('series', 'tv', s.id, s.popularity);
	for (const s of tvTop.results) add('series', 'tv', s.id, s.popularity);
	for (const s of kdrama.results) add('kdrama', 'tv', s.id, s.popularity);
	for (const s of anime.results) add('anime', 'tv', s.id, s.popularity);

	return [...picks.values()];
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
	const results = new Array<R>(items.length);
	let next = 0;

	async function worker() {
		while (next < items.length) {
			const index = next++;
			const item = items[index]!;
			results[index] = await fn(item);
		}
	}

	await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
	return results;
}

/* -------------------------------------------------------------------------- */
/* Normalisation                                                               */
/* -------------------------------------------------------------------------- */

type GenreMap = Map<number, string>;

async function loadGenres(): Promise<GenreMap> {
	const [movies, tv] = await Promise.all([
		tmdb<{ genres: TmdbGenre[] }>('/genre/movie/list'),
		tmdb<{ genres: TmdbGenre[] }>('/genre/tv/list')
	]);

	const map: GenreMap = new Map();
	const stmt = db.prepare('INSERT OR IGNORE INTO genres (id, slug, name) VALUES (?, ?, ?)');

	for (const genre of [...movies.genres, ...tv.genres]) {
		const slug = slugify(genre.name);
		map.set(genre.id, slug);
		stmt.run(slug, slug, genre.name);
	}

	return map;
}

function genreSlugs(genreIds: number[] | undefined, genres: TmdbGenre[] | undefined, map: GenreMap): string[] {
	const filtered = genres !== undefined && genres.length > 0 ? genres : (genreIds ?? []).map((id) => ({ id, name: '' }));
	return [
		...new Set(
			filtered
				.map((g) => map.get(g.id))
				.filter((slug): slug is string => Boolean(slug))
		)
	];
}

async function fetchMovie(pick: Pick, genres: GenreMap, index: number): Promise<NormalisedTitle> {
	const movie = await tmdb<TmdbMovie>(`/movie/${pick.tmdbId}`, {
		append_to_response: 'credits,reviews,release_dates,keywords'
	});

	const studio = movie.production_companies?.[0];
	const releaseDate = movie.release_date || null;
	const released = releaseDate ? Date.parse(releaseDate) <= Date.now() : true;

	return {
		id: `t_m${movie.id}`,
		slug: slugify(movie.title),
		type: 'movie',
		name: movie.title,
		originalName: movie.original_title || null,
		tagline: movie.tagline?.trim() || null,
		synopsis: movie.overview?.trim() || '',
		year: releaseDate ? Number(releaseDate.slice(0, 4)) : null,
		releaseDate,
		runtimeMinutes: movie.runtime && movie.runtime > 0 ? movie.runtime : null,
		ageRating: certification(movie),
		studioId: studio ? `st_${slugify(studio.name)}` : null,
		studioName: studio?.name ?? null,
		studioLogoUrl: posterUrl(studio?.logo_path ?? null, 'w300'),
		status: released ? 'released' : 'upcoming',
		countries: [...new Set((movie.production_countries ?? []).map((c) => c.name))],
		languages: languageNames(movie.spoken_languages),
		subtitleLanguages: ['English'],
		awards: [],
		keywords: keywordsOf(movie),
		posterUrl: posterUrl(movie.poster_path, 'w500'),
		backdropUrl: backdropUrl(movie.backdrop_path, 'w1280'),
		popularity: Number(movie.popularity ?? pick.popularity ?? 0),
		addedAt: new Date(Date.now() - index * 3600_000).toISOString(),
		genres: genreSlugs(movie.genre_ids, movie.genres, genres),
		score: movie.vote_count > 0 ? Number(movie.vote_average.toFixed(1)) : null,
		votes: movie.vote_count > 0 ? movie.vote_count : null,
		reviews: normaliseReviews(movie.reviews?.results),
		credits: normaliseCredits(movie.credits),
		seasons: [],
		episodes: []
	};
}

async function fetchSeries(pick: Pick, genres: GenreMap, index: number): Promise<NormalisedTitle> {
	const series = await tmdb<TmdbSeries>(`/tv/${pick.tmdbId}`, {
		append_to_response: 'credits,reviews,content_ratings,keywords'
	});

	const studio = series.production_companies?.[0];
	const firstAir = series.first_air_date || null;
	const status: NormalisedTitle['status'] =
		series.status === 'Ended' || series.status === 'Canceled'
			? 'ended'
			: firstAir && Date.parse(firstAir) > Date.now()
				? 'upcoming'
				: 'airing';

	const titleId = `t_tv${series.id}`;
	const seasons = (series.seasons ?? [])
		.filter((s: TmdbSeasonSummary) => s.season_number > 0 && s.episode_count > 0)
		.sort((a, b) => a.season_number - b.season_number)
		.slice(0, 2);

	const normalisedSeasons: NormalisedTitle['seasons'] = [];
	const episodes: NormalisedEpisode[] = [];
	let absolute = 0;

	for (const season of seasons) {
		normalisedSeasons.push({
			id: `${titleId}_s${season.season_number}`,
			number: season.season_number,
			name: season.name || `Season ${season.season_number}`,
			episodeCount: season.episode_count,
			airDate: season.air_date ? new Date(season.air_date).toISOString() : null
		});

		try {
			const detail = await tmdb<TmdbSeason>(`/tv/${series.id}/season/${season.season_number}`);
			for (const episode of detail.episodes.slice(0, 24)) {
				absolute += 1;
				episodes.push({
					id: `${titleId}_s${season.season_number}e${episode.episode_number}`,
					seasonNumber: season.season_number,
					episodeNumber: episode.episode_number,
					absoluteNumber: absolute,
					name: episode.name || `Episode ${episode.episode_number}`,
					synopsis: episode.overview?.trim() || null,
					runtimeMinutes: episode.runtime && episode.runtime > 0 ? episode.runtime : null,
					airDate: episode.air_date ? new Date(episode.air_date).toISOString() : null,
					stillUrl: stillUrl(episode.still_path)
				});
			}
		} catch {
			// A missing season must not abort the whole seed.
		}
	}

	const runtime =
		series.episode_run_time?.find((n) => n > 0) ?? series.last_episode_to_air?.runtime ?? null;

	return {
		id: titleId,
		slug: slugify(series.name),
		type: pick.kind,
		name: series.name,
		originalName: series.original_name || null,
		tagline: series.tagline?.trim() || null,
		synopsis: series.overview?.trim() || '',
		year: firstAir ? Number(firstAir.slice(0, 4)) : null,
		releaseDate: firstAir,
		runtimeMinutes: runtime && runtime > 0 ? runtime : null,
		ageRating: tvCertification(series),
		studioId: studio ? `st_${slugify(studio.name)}` : null,
		studioName: studio?.name ?? null,
		studioLogoUrl: posterUrl(studio?.logo_path ?? null, 'w300'),
		status,
		countries: [...new Set((series.origin_country ?? []).map((code) => COUNTRY_NAMES[code] ?? code))],
		languages: languageNames(series.spoken_languages),
		subtitleLanguages: ['English'],
		awards: [],
		keywords: keywordsOf(series),
		posterUrl: posterUrl(series.poster_path, 'w500'),
		backdropUrl: backdropUrl(series.backdrop_path, 'w1280'),
		popularity: Number(series.popularity ?? pick.popularity ?? 0),
		addedAt: new Date(Date.now() - index * 3600_000).toISOString(),
		genres: genreSlugs(series.genre_ids, series.genres, genres),
		score: series.vote_count > 0 ? Number(series.vote_average.toFixed(1)) : null,
		votes: series.vote_count > 0 ? series.vote_count : null,
		reviews: normaliseReviews(series.reviews?.results),
		credits: normaliseCredits(series.credits),
		seasons: normalisedSeasons,
		episodes
	};
}

/* -------------------------------------------------------------------------- */
/* Persistence                                                                 */
/* -------------------------------------------------------------------------- */

function clearCatalogue() {
	// VOD tables only: imported channels and their EPG survive a reseed.
	for (const table of ['reviews', 'ratings', 'credits', 'episodes', 'seasons', 'title_genres', 'titles']) {
		db.exec(`DELETE FROM ${table};`);
	}
	db.exec('DELETE FROM people;');
	db.exec('DELETE FROM studios;');
	db.exec('DELETE FROM genres;');
}

export type TmdbSeedResult = {
	titles: number;
	movies: number;
	series: number;
	episodes: number;
	reviews: number;
	credits: number;
	studios: number;
	skipped: number;
};

export async function seedFromTmdb(): Promise<TmdbSeedResult> {
	// Clear first: `loadGenres` repopulates the taxonomy that the old rows use.
	clearCatalogue();
	const genres = await loadGenres();
	const picks = await discover();

	let skipped = 0;
	let index = 0;

	const titles = await mapLimit(picks, 5, async (pick) => {
		try {
			const normalised =
				pick.media === 'movie'
					? await fetchMovie(pick, genres, index++)
					: await fetchSeries(pick, genres, index++);
			console.log(`  ✓ ${normalised.type.padEnd(7)} ${normalised.name}`);
			return normalised;
		} catch (err) {
			skipped += 1;
			console.warn(`  ✗ ${pick.media}:${pick.tmdbId} — ${String(err)}`);
			return null;
		}
	});

	const rows = titles.filter((t): t is NormalisedTitle => t !== null);

	// Slugs must be unique; disambiguate collisions with the TMDB id.
	const usedSlugs = new Set<string>();
	for (const title of rows) {
		let slug = title.slug;
		if (usedSlugs.has(slug)) slug = `${slug}-${title.id.replace(/^t_/, '')}`;
		while (usedSlugs.has(slug)) slug = `${slug}-x`;
		usedSlugs.add(slug);
		title.slug = slug;
	}

	const studioStmt = db.prepare(
		`INSERT INTO studios (id, slug, name, tagline, logo_url) VALUES (?, ?, ?, NULL, ?)
		 ON CONFLICT(id) DO UPDATE SET logo_url = COALESCE(excluded.logo_url, studios.logo_url)`
	);
	const personStmt = db.prepare('INSERT INTO people (id, name, photo_url) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET photo_url = COALESCE(excluded.photo_url, people.photo_url)');
	const titleStmt = db.prepare(
		`INSERT INTO titles (id, slug, type, name, original_name, tagline, synopsis, year, release_date,
		                     runtime_minutes, age_rating, studio_id, status, countries, languages,
		                     subtitle_languages, awards, keywords, poster_url, backdrop_url, popularity, added_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	);
	const genreStmt = db.prepare('INSERT OR IGNORE INTO title_genres (title_id, genre_id) VALUES (?, ?)');
	const ratingStmt = db.prepare(
		'INSERT INTO ratings (title_id, source, score, scale_max, votes, audience_score, as_of) VALUES (?, ?, ?, ?, ?, NULL, ?)'
	);
	const creditStmt = db.prepare(
		'INSERT OR IGNORE INTO credits (title_id, person_id, role, character, ord) VALUES (?, ?, ?, ?, ?)'
	);
	const seasonStmt = db.prepare(
		'INSERT INTO seasons (id, title_id, number, name, episode_count, air_date) VALUES (?, ?, ?, ?, ?, ?)'
	);
	const episodeStmt = db.prepare(
		`INSERT INTO episodes (id, title_id, season_number, episode_number, absolute_number, name,
		                       synopsis, runtime_minutes, air_date, still_url)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	);
	const reviewStmt = db.prepare(
		`INSERT INTO reviews (id, title_id, source, author, headline, body, score, published_at, is_sample)
		 VALUES (?, ?, 'tmdb', ?, ?, ?, ?, ?, 0)`
	);

	const asOf = new Date().toISOString();
	let episodeCount = 0;
	let reviewCount = 0;
	let creditCount = 0;

	db.exec('BEGIN');
	try {
		for (const title of rows) {
			if (title.studioId && title.studioName) {
				studioStmt.run(title.studioId, title.studioId.replace(/^st_/, ''), title.studioName, title.studioLogoUrl);
			}

			titleStmt.run(
				title.id,
				title.slug,
				title.type,
				title.name,
				title.originalName,
				title.tagline,
				title.synopsis,
				title.year,
				title.releaseDate,
				title.runtimeMinutes,
				title.ageRating,
				title.studioId,
				title.status,
				JSON.stringify(title.countries),
				JSON.stringify(title.languages),
				JSON.stringify(title.subtitleLanguages),
				JSON.stringify(title.awards),
				JSON.stringify(title.keywords),
				title.posterUrl,
				title.backdropUrl,
				title.popularity,
				title.addedAt
			);

			for (const genre of title.genres) genreStmt.run(title.id, genre);

			if (title.score !== null) {
				ratingStmt.run(title.id, 'tmdb', title.score, 10, title.votes, asOf);
			}

			for (const credit of title.credits) {
				personStmt.run(credit.personId, credit.name, credit.photoUrl);
				creditStmt.run(title.id, credit.personId, credit.role, credit.character, credit.order);
				creditCount += 1;
			}

			for (const season of title.seasons) {
				seasonStmt.run(season.id, title.id, season.number, season.name, season.episodeCount, season.airDate);
			}

			for (const episode of title.episodes) {
				episodeStmt.run(
					episode.id,
					title.id,
					episode.seasonNumber,
					episode.episodeNumber,
					episode.absoluteNumber,
					episode.name,
					episode.synopsis,
					episode.runtimeMinutes,
					episode.airDate,
					episode.stillUrl
				);
				episodeCount += 1;
			}

			for (const review of title.reviews) {
				reviewStmt.run(
					review.id,
					title.id,
					review.author,
					review.headline,
					review.body,
					review.score,
					review.publishedAt
				);
				reviewCount += 1;
			}
		}
		db.exec('COMMIT');
	} catch (err) {
		db.exec('ROLLBACK');
		throw err;
	}

	return {
		titles: rows.length,
		movies: rows.filter((t) => t.type === 'movie').length,
		series: rows.filter((t) => t.type !== 'movie').length,
		episodes: episodeCount,
		reviews: reviewCount,
		credits: creditCount,
		studios: (db.prepare('SELECT COUNT(*) AS n FROM studios').get() as { n: number }).n,
		skipped
	};
}
