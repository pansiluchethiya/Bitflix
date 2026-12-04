import type { Genre, HomeFeed, LiveTitle, Provider, Studio } from '@bitflix/shared';
import { apiGet } from '#lib/server/api';

const discover = (query: string) =>
	apiGet<{ items: LiveTitle[]; totalPages: number }>(`/api/v1/discover?${query}`).catch(() => ({
		items: [] as LiveTitle[],
		totalPages: 0
	}));

export const load = async () => {
	// One request for the whole homepage: the client never waterfalls.
	try {
		const [
			feed,
			providers,
			genres,
			studios,
			aroundWorld,
			timeMachine,
			topRated,
			recent,
			premiered,
			hiddenGems,
			underRadar
		] = await Promise.all([
			apiGet<HomeFeed>('/api/v1/home'),
			apiGet<{ items: Provider[] }>('/api/v1/providers?region=US').catch(() => ({
				items: [] as Provider[]
			})),
			apiGet<{ items: Genre[] }>('/api/v1/genres').catch(() => ({ items: [] as Genre[] })),
			apiGet<{ items: Studio[] }>('/api/v1/studios').catch(() => ({ items: [] as Studio[] })),
			Promise.all([
				discover('media=movie&language=ko&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&language=ja&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&language=es&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&language=fr&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&language=hi&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&language=it&sort=rating&vote_gte=7&page=1')
			]),
			Promise.all([
				discover('media=movie&from_year=2020&to_year=2029&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&from_year=2010&to_year=2019&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&from_year=2000&to_year=2009&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&from_year=1990&to_year=1999&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&from_year=1980&to_year=1989&sort=rating&vote_gte=7&page=1'),
				discover('media=movie&from_year=1970&to_year=1979&sort=rating&vote_gte=7&page=1')
			]),
			discover('media=movie&sort=rating&vote_gte=7.5&page=1'),
			discover('media=movie&sort=newest&vote_gte=7&page=1'),
			discover('media=tv&sort=newest&vote_gte=7&page=1'),
			discover('media=movie&sort=rating&vote_gte=7&page=2'),
			discover('media=tv&sort=rating&vote_gte=7&page=2')
		]);

		return {
			feed,
			providers: providers.items,
			genres: genres.items.filter((g) => g.titleCount > 0),
			studios: studios.items.filter((s) => s.titleCount > 0),
			aroundWorld: aroundWorld.map((r) => r.items),
			timeMachine: timeMachine.map((r) => r.items),
			topRated: topRated.items,
			recent: recent.items,
			premiered: premiered.items,
			hiddenGems: hiddenGems.items,
			underRadar: underRadar.items,
			unavailable: false
		};
	} catch {
		return {
			feed: { hero: [], rows: [] } as HomeFeed,
			providers: [] as Provider[],
			genres: [] as Genre[],
			studios: [] as Studio[],
			aroundWorld: [] as LiveTitle[][],
			timeMachine: [] as LiveTitle[][],
			topRated: [] as LiveTitle[],
			recent: [] as LiveTitle[],
			premiered: [] as LiveTitle[],
			hiddenGems: [] as LiveTitle[],
			underRadar: [] as LiveTitle[],
			unavailable: true
		};
	}
};
