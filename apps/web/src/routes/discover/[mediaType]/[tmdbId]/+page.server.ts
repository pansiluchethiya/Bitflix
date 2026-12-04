import type { LiveTitleDetail } from '@bitflix/shared';
import { apiGet } from '#lib/server/api';

export const load = async ({ params }: { params: { mediaType: string; tmdbId: string } }) => {
	try {
		const detail = await apiGet<LiveTitleDetail>(
			`/api/v1/tmdb/${params.mediaType}/${params.tmdbId}?region=US`
		);
		return { detail, unavailable: false };
	} catch {
		return { detail: null as LiveTitleDetail | null, unavailable: true };
	}
};