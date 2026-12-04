import type { HomeFeed, HomeRow } from '@bitflix/shared';
import { getTitle, listStudios, listTitles } from '../repos/catalogue.ts';

/**
 * Composes the homepage in one request so the client never waterfalls.
 * Row order is a product decision (interview Q19).
 */
export function buildHomeFeed(): HomeFeed {
	const trending = listTitles({ sort: 'trending', limit: 18 }).items;
	const newest = listTitles({ sort: 'newest', limit: 18 }).items;
	const movies = listTitles({ types: ['movie'], sort: 'rating', limit: 18 }).items;
	const series = listTitles({ types: ['series'], sort: 'rating', limit: 18 }).items;
	const anime = listTitles({ types: ['anime'], sort: 'rating', limit: 18 }).items;
	const kdrama = listTitles({ types: ['kdrama'], sort: 'rating', limit: 18 }).items;

	const hero = trending
		.slice(0, 5)
		.map((t) => getTitle(t.id))
		.filter((t): t is NonNullable<typeof t> => t !== null);

	const rows: HomeRow[] = [
		{ id: 'trending', title: 'Trending Now', display: 'poster', items: trending, href: null },
		{ id: 'new', title: 'New Releases', display: 'poster', items: newest, href: null },
		{ id: 'movies', title: 'Popular Movies', display: 'poster', items: movies, href: '/movies' },
		{ id: 'series', title: 'Popular Series', display: 'poster', items: series, href: '/series' },
		{ id: 'anime', title: 'Anime', display: 'poster', items: anime, href: '/anime' },
		{ id: 'kdrama', title: 'K-Drama', display: 'poster', items: kdrama, href: '/kdrama' }
	].filter((row) => row.items.length > 0);

	const studios = listStudios().filter((s) => s.titleCount > 0);
	if (studios.length > 0) {
		rows.splice(1, 0, {
			id: 'studios',
			title: 'Studio Selection',
			display: 'studio',
			items: studios.flatMap((s) => listTitles({ studio: s.id, limit: 1 }).items),
			href: '/studios'
		});
	}

	return { hero, rows };
}
