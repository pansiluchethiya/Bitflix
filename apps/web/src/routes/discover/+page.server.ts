import type { LiveTitle } from '@bitflix/shared';
import { apiGet } from '#lib/server/api';

export const load = async ({ url }: { url: URL }) => {
	const media = url.searchParams.get('media') === 'tv' ? 'tv' : 'movie';
	const genre = url.searchParams.get('genre') ?? '';
	const theme = url.searchParams.get('theme') ?? '';
	const provider = url.searchParams.get('provider') ?? '';
	const page = Math.max(Number(url.searchParams.get('page') ?? 1) || 1, 1);

	const params = new URLSearchParams({ media, page: String(page), region: 'US' });
	if (genre) params.set('genre', genre);
	if (theme) params.set('theme', theme);
	if (provider) params.set('provider', provider);

	try {
		const data = await apiGet<{ items: LiveTitle[]; totalPages: number }>(
			`/api/v1/discover?${params.toString()}`
		);
		return {
			items: data.items,
			media,
			genre,
			theme,
			provider,
			page,
			totalPages: data.totalPages ?? 1,
			unavailable: false
		};
	} catch {
		return {
			items: [] as LiveTitle[],
			media,
			genre,
			theme,
			provider,
			page,
			totalPages: 1,
			unavailable: true
		};
	}
};