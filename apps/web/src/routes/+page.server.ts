import type { Genre, HomeFeed, Provider } from '@bitflix/shared';
import { apiGet } from '#lib/server/api';

export const load = async () => {
	// One request for the whole homepage: the client never waterfalls.
	try {
		const [feed, providers, genres] = await Promise.all([
			apiGet<HomeFeed>('/api/v1/home'),
			apiGet<{ items: Provider[] }>('/api/v1/providers?region=US').catch(() => ({
				items: [] as Provider[]
			})),
			apiGet<{ items: Genre[] }>('/api/v1/genres').catch(() => ({ items: [] as Genre[] }))
		]);

		return {
			feed,
			providers: providers.items,
			genres: genres.items.filter((g) => g.titleCount > 0),
			unavailable: false
		};
	} catch {
		return {
			feed: { hero: [], rows: [] } as HomeFeed,
			providers: [] as Provider[],
			genres: [] as Genre[],
			unavailable: true
		};
	}
};