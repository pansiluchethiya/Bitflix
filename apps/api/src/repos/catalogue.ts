import type { ContentType, TitleDetail, TitleSummary } from '@bitflix/shared';
import { db, parseJsonArray } from '../db/client.ts';

type Row = Record<string, unknown>;

const SUMMARY_COLUMNS = /* sql */ `
	t.id, t.slug, t.type, t.name, t.year, t.age_rating, t.runtime_minutes,
	t.studio_id, t.added_at, t.popularity, t.poster_url, t.backdrop_url,
	(SELECT r.score FROM ratings r WHERE r.title_id = t.id AND r.source = 'tmdb') AS score,
	(SELECT GROUP_CONCAT(g.genre_id, ',') FROM title_genres g WHERE g.title_id = t.id) AS genre_ids
`;

function mapSummary(row: Row): TitleSummary {
	const genreIds = typeof row.genre_ids === 'string' && row.genre_ids.length > 0 ? row.genre_ids.split(',') : [];
	return {
		id: String(row.id),
		slug: String(row.slug),
		type: row.type as ContentType,
		name: String(row.name),
		year: row.year === null || row.year === undefined ? null : Number(row.year),
		ageRating: (row.age_rating as string | null) ?? null,
		runtimeMinutes: row.runtime_minutes === null || row.runtime_minutes === undefined ? null : Number(row.runtime_minutes),
		genreIds,
		studioId: (row.studio_id as string | null) ?? null,
		score: row.score === null || row.score === undefined ? null : Number(row.score),
		poster: imageRef(row.poster_url as string | null, 500, 750),
		backdrop: imageRef(row.backdrop_url as string | null, 1280, 720),
		progress: null
	};
}

/** Null means "no real artwork": the client falls back to generated art. */
function imageRef(url: string | null | undefined, width: number, height: number) {
	if (!url) return null;
	return { url, width, height, blurHash: null };
}

export type ListQuery = {
	types?: ContentType[];
	genre?: string;
	decade?: number;
	minRating?: number;
	studio?: string;
	q?: string;
	sort?: 'trending' | 'newest' | 'rating' | 'az';
	limit?: number;
	offset?: number;
};

export type ListResult = { items: TitleSummary[]; nextOffset: number | null; total: number };

function buildWhere(query: ListQuery): { clause: string; params: unknown[] } {
	const where: string[] = [];
	const params: unknown[] = [];

	if (query.types && query.types.length > 0) {
		where.push(`t.type IN (${query.types.map(() => '?').join(',')})`);
		params.push(...query.types);
	}
	if (query.genre) {
		where.push('EXISTS (SELECT 1 FROM title_genres g WHERE g.title_id = t.id AND g.genre_id = ?)');
		params.push(query.genre);
	}
	if (query.studio) {
		where.push('t.studio_id = ?');
		params.push(query.studio);
	}
	if (typeof query.decade === 'number') {
		where.push('t.year >= ? AND t.year <= ?');
		params.push(query.decade, query.decade + 9);
	}
	if (typeof query.minRating === 'number') {
		where.push(`(SELECT r.score FROM ratings r WHERE r.title_id = t.id AND r.source = 'tmdb') >= ?`);
		params.push(query.minRating);
	}
	if (query.q && query.q.trim().length > 0) {
		// Match the title itself, plus the taxonomy and people users type into
		// the search box (genres like "Sci-Fi", studios, cast names).
		where.push(`(
			t.name LIKE ? OR t.original_name LIKE ? OR t.tagline LIKE ?
			OR t.synopsis LIKE ? OR t.keywords LIKE ?
			OR EXISTS (
				SELECT 1 FROM title_genres tg JOIN genres g ON g.id = tg.genre_id
				WHERE tg.title_id = t.id AND g.name LIKE ?
			)
			OR EXISTS (SELECT 1 FROM studios s WHERE s.id = t.studio_id AND s.name LIKE ?)
			OR EXISTS (
				SELECT 1 FROM credits c JOIN people p ON p.id = c.person_id
				WHERE c.title_id = t.id AND p.name LIKE ?
			)
		)`);
		const term = `%${query.q.trim()}%`;
		params.push(term, term, term, term, term, term, term, term);
	}

	return {
		clause: where.length > 0 ? `WHERE ${where.join(' AND ')}` : '',
		params
	};
}

const ORDER_BY: Record<NonNullable<ListQuery['sort']>, string> = {
	trending: 't.popularity DESC, t.name ASC',
	newest: 't.added_at DESC, t.name ASC',
	rating: 'score DESC NULLS LAST, t.popularity DESC',
	az: 't.name ASC'
};

export function listTitles(query: ListQuery): ListResult {
	const { clause, params } = buildWhere(query);
	const limit = Math.min(Math.max(query.limit ?? 24, 1), 100);
	const offset = Math.max(query.offset ?? 0, 0);
	const order = ORDER_BY[query.sort ?? 'trending'];

	const totalRow = db
		.prepare(`SELECT COUNT(*) AS n FROM titles t ${clause}`)
		.get(...(params as never[])) as { n: number } | undefined;

	const rows = db
		.prepare(
			`SELECT ${SUMMARY_COLUMNS} FROM titles t ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`
		)
		.all(...(params as never[]), limit, offset) as Row[];

	const total = totalRow?.n ?? 0;
	const nextOffset = offset + rows.length < total ? offset + rows.length : null;

	return { items: rows.map(mapSummary), nextOffset, total };
}

export function getTitle(idOrSlug: string): TitleDetail | null {
	const row = db
		.prepare(
			`SELECT ${SUMMARY_COLUMNS}, t.original_name, t.tagline, t.synopsis, t.release_date,
			        t.countries, t.languages, t.subtitle_languages, t.awards, t.keywords, t.status
			 FROM titles t WHERE t.id = ? OR t.slug = ?`
		)
		.get(idOrSlug, idOrSlug) as Row | undefined;

	if (!row) return null;
	const id = String(row.id);
	const summary = mapSummary(row);

	const seasons = db
		.prepare('SELECT number, name, episode_count, air_date FROM seasons WHERE title_id = ? ORDER BY number')
		.all(id) as Row[];

	const ratings = db
		.prepare('SELECT source, score, scale_max, votes, audience_score, as_of FROM ratings WHERE title_id = ?')
		.all(id) as Row[];

	const credits = db
		.prepare(
			`SELECT c.person_id, p.name, p.photo_url, c.role, c.character, c.ord
			 FROM credits c JOIN people p ON p.id = c.person_id
			 WHERE c.title_id = ? ORDER BY c.ord ASC`
		)
		.all(id) as Row[];

	return {
		...summary,
		originalName: (row.original_name as string | null) ?? null,
		tagline: (row.tagline as string | null) ?? null,
		synopsis: String(row.synopsis ?? ''),
		releaseDate: (row.release_date as string | null) ?? null,
		countries: parseJsonArray(row.countries),
		languages: parseJsonArray(row.languages),
		subtitleLanguages: parseJsonArray(row.subtitle_languages),
		status: (row.status as TitleDetail['status']) ?? null,
		seasonCount: seasons.length > 0 ? seasons.length : null,
		episodeCount: seasons.reduce<number>((sum, s) => sum + Number(s.episode_count ?? 0), 0) || null,
		awards: parseJsonArray(row.awards),
		keywords: parseJsonArray(row.keywords),
		ratings: ratings.map((r) => ({
			source: r.source as 'imdb' | 'rotten_tomatoes' | 'bitflix' | 'tmdb',
			score: Number(r.score),
			scaleMax: Number(r.scale_max),
			votes: r.votes === null ? null : Number(r.votes),
			audienceScore: r.audience_score === null ? null : Number(r.audience_score),
			asOf: (r.as_of as string | null) ?? null
		})),
		credits: credits.map((c) => ({
			personId: String(c.person_id),
			name: String(c.name),
			role: c.role as 'actor',
			character: (c.character as string | null) ?? null,
			order: Number(c.ord ?? 0),
			photo: imageRef(c.photo_url as string | null, 185, 185)
		})),
		seasons: seasons.map((s) => ({
			number: Number(s.number),
			name: (s.name as string | null) ?? null,
			episodeCount: Number(s.episode_count ?? 0),
			airDate: (s.air_date as string | null) ?? null
		}))
	};
}

export function getEpisodes(titleId: string, season?: number) {
	const rows = (
		season === undefined
			? db
					.prepare(
						`SELECT * FROM episodes WHERE title_id = ?
						 ORDER BY season_number ASC, episode_number ASC`
					)
					.all(titleId)
			: db
					.prepare(
						`SELECT * FROM episodes WHERE title_id = ? AND season_number = ?
						 ORDER BY episode_number ASC`
					)
					.all(titleId, season)
	) as Row[];

	return rows.map((r) => ({
		id: String(r.id),
		titleId: String(r.title_id),
		seasonNumber: Number(r.season_number),
		episodeNumber: Number(r.episode_number),
		absoluteNumber: r.absolute_number === null ? null : Number(r.absolute_number),
		name: String(r.name),
		synopsis: (r.synopsis as string | null) ?? null,
		runtimeMinutes: r.runtime_minutes === null ? null : Number(r.runtime_minutes),
		airDate: (r.air_date as string | null) ?? null,
		still: imageRef(r.still_url as string | null, 300, 169)
	}));
}

export function getReviews(titleId: string, source?: string) {
	const rows = (
		source
			? db
					.prepare(
						`SELECT * FROM reviews WHERE title_id = ? AND source = ? ORDER BY published_at DESC`
					)
					.all(titleId, source)
			: db.prepare('SELECT * FROM reviews WHERE title_id = ? ORDER BY published_at DESC').all(titleId)
	) as Row[];

	return rows.map((r) => ({
		id: String(r.id),
		titleId: String(r.title_id),
		source: r.source as 'imdb' | 'rotten_tomatoes' | 'bitflix' | 'tmdb',
		author: String(r.author),
		headline: (r.headline as string | null) ?? null,
		body: String(r.body),
		score: r.score === null ? null : Number(r.score),
		publishedAt: String(r.published_at),
		isSample: Number(r.is_sample) === 1
	}));
}

export function listGenres() {
	const rows = db
		.prepare(
			`SELECT g.id, g.slug, g.name, COUNT(tg.title_id) AS title_count
			 FROM genres g LEFT JOIN title_genres tg ON tg.genre_id = g.id
			 GROUP BY g.id ORDER BY g.name ASC`
		)
		.all() as Row[];

	return rows.map((r) => ({
		id: String(r.id),
		slug: String(r.slug),
		name: String(r.name),
		titleCount: Number(r.title_count ?? 0)
	}));
}

export function listStudios() {
	const rows = db
		.prepare(
			`SELECT s.id, s.slug, s.name, s.tagline, s.logo_url, COUNT(t.id) AS title_count
			 FROM studios s LEFT JOIN titles t ON t.studio_id = s.id
			 GROUP BY s.id ORDER BY title_count DESC, s.name ASC`
		)
		.all() as Row[];

	return rows.map((r) => ({
		id: String(r.id),
		slug: String(r.slug),
		name: String(r.name),
		tagline: (r.tagline as string | null) ?? null,
		logoUrl: (r.logo_url as string | null) ?? null,
		titleCount: Number(r.title_count ?? 0)
	}));
}
