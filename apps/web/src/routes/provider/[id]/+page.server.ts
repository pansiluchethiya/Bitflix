import type { LiveTitle, Provider } from '@bitflix/shared';
import { apiGet } from '#lib/server/api';

export const load = async ({ params, url }: { params: { id: string }; url: URL }) => {
	const media = url.searchParams.get('media') === 'tv' ? 'tv' : 'movie';
	const id = params.id;
	const page = Math.max(Number(url.searchParams.get('page') ?? 1) || 1, 1);

	try {
		const [providers, discover] = await Promise.all([
			apiGet<{ items: Provider[]; region: string }>('/api/v1/providers?region=US'),
			apiGet<{ items: LiveTitle[]; totalPages: number }>(
				`/api/v1/discover?media=${media}&provider=${id}&region=US&page=${page}`
			)
		]);

		return {
			provider: providers.items.find((p) => String(p.id) === id) ?? null,
			items: discover.items,
			media,
			region: providers.region,
			page,
			totalPages: discover.totalPages ?? 1,
			unavailable: false
		};
	} catch {
		return {
			provider: null,
			items: [] as LiveTitle[],
			media,
			region: 'US',
			page,
			totalPages: 1,
			unavailable: true
		};
	}
};