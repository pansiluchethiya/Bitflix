import type { ContentType, Genre, TitleSummary } from '@bitflix/shared';
import { apiGet } from '#lib/server/api';
import type { RequestEvent } from '@sveltejs/kit';

export type BrowseFilters = {
	genre: string | null;
	decade: number | null;
	rating: number | null;
	sort: 'trending' | 'newest' | 'rating' | 'az';
};

const DECADES = [2020, 2010, 2000, 1990];

/**
 * Filters live in the URL so every browse view is linkable and shareable
 * (interview Q24/Q25). The server does the filtering; the client just renders.
 */
export async function loadBrowse(
	type: ContentType[],
	event: RequestEvent,
	heading: string
): Promise<{
	heading: string;
	items: TitleSummary[];
	genres: Genre[];
	filters: BrowseFilters;
	decades: number[];
	total: number;
	page: number;
	totalPages: number;
	unavailable: boolean;
}> {
	const params = event.url.searchParams;
	const filters: BrowseFilters = {
		genre: params.get('genre'),
		decade: params.get('decade') ? Number(params.get('decade')) : null,
		rating: params.get('rating') ? Number(params.get('rating')) : null,
		sort: (params.get('sort') as BrowseFilters['sort']) || 'trending'
	};

	const LIMIT = 24;
	const page = Math.max(Number(params.get('page') ?? 1) || 1, 1);

	const query = new URLSearchParams();
	query.set('type', type.join(','));
	query.set('sort', filters.sort);
	query.set('limit', String(LIMIT));
	query.set('offset', String((page - 1) * LIMIT));
	if (filters.genre) query.set('genre', filters.genre);
	if (filters.decade !== null) query.set('decade', String(filters.decade));
	if (filters.rating !== null) query.set('rating', String(filters.rating));

	try {
		const [titles, genres] = await Promise.all([
			apiGet<{ items: TitleSummary[]; total: number }>(`/api/v1/titles?${query}`),
			apiGet<{ items: Genre[] }>('/api/v1/genres')
		]);

		return {
			heading,
			items: titles.items,
			total: titles.total,
			genres: genres.items.filter((g) => g.titleCount > 0),
			filters,
			decades: DECADES,
			page,
			totalPages: Math.max(Math.ceil(titles.total / LIMIT), 1),
			unavailable: false
		};
	} catch {
		return {
			heading,
			items: [],
			total: 0,
			genres: [],
			filters,
			decades: DECADES,
			page,
			totalPages: 1,
			unavailable: true
		};
	}
}
