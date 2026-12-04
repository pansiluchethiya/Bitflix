import { error } from '@sveltejs/kit';
import type { Genre, Studio, TitleDetail, TitleSummary } from '@bitflix/shared';
import { apiGet, ApiError } from '#lib/server/api';

type Episode = {
	id: string;
	seasonNumber: number;
	episodeNumber: number;
	absoluteNumber: number | null;
	name: string;
	synopsis: string | null;
	runtimeMinutes: number | null;
	airDate: string | null;
	still: { url: string | null } | null;
};

type Review = {
	id: string;
	source: 'imdb' | 'rotten_tomatoes' | 'bitflix' | 'tmdb';
	author: string;
	headline: string | null;
	body: string;
	score: number | null;
	publishedAt: string;
	isSample: boolean;
};

export const load = async ({ params }: { params: { slug: string } }) => {
	try {
		const title = await apiGet<TitleDetail>(`/api/v1/titles/${params.slug}`);

		const [episodes, reviews, genres, studios] = await Promise.all([
			title.seasonCount
				? apiGet<{ items: Episode[] }>(`/api/v1/titles/${title.id}/episodes`)
				: Promise.resolve({ items: [] as Episode[] }),
			apiGet<{ items: Review[] }>(`/api/v1/titles/${title.id}/reviews`),
			apiGet<{ items: Genre[] }>('/api/v1/genres'),
			apiGet<{ items: Studio[] }>('/api/v1/studios')
		]);

		const primaryGenre = title.genreIds[0];
		const related = primaryGenre
			? await apiGet<{ items: TitleSummary[] }>(
					`/api/v1/titles?genre=${primaryGenre}&limit=14&sort=rating`
				).catch(() => ({ items: [] as TitleSummary[] }))
			: { items: [] as TitleSummary[] };

		return {
			title,
			episodes: episodes.items,
			reviews: reviews.items,
			genreNames: Object.fromEntries(genres.items.map((g) => [g.id, g.name])),
			studioName: studios.items.find((s) => s.id === title.studioId)?.name ?? null,
			related: related.items.filter((t) => t.id !== title.id).slice(0, 12)
		};
	} catch (err) {
		if (err instanceof ApiError && err.status === 404) throw error(404, 'Title not found');
		throw error(503, 'Catalogue unavailable');
	}
};
