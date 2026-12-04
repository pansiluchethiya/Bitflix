import { error } from '@sveltejs/kit';
import type { Studio, TitleDetail, TitleSummary } from '@bitflix/shared';
import { apiGet } from '#lib/server/api';

export const load = async ({ params, url }: { params: { slug: string }; url: URL }) => {
	try {
		const studios = await apiGet<{ items: Studio[] }>('/api/v1/studios');
		const studio = studios.items.find((s) => s.slug === params.slug);
		if (!studio) throw error(404, 'Studio not found');

		const LIMIT = 24;
		const page = Math.max(Number(url.searchParams.get('page') ?? 1) || 1, 1);

		const titles = await apiGet<{ items: TitleSummary[]; total: number }>(
			`/api/v1/titles?studio=${studio.id}&limit=${LIMIT}&offset=${(page - 1) * LIMIT}&sort=rating`
		);

		const hero = titles.items[0]
			? await apiGet<TitleDetail>(`/api/v1/titles/${titles.items[0].id}`).catch(() => null)
			: null;

		return {
			studio,
			items: titles.items,
			total: titles.total,
			hero,
			page,
			totalPages: Math.max(Math.ceil(titles.total / LIMIT), 1)
		};
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		throw error(503, 'Studio unavailable');
	}
};
