import { error } from '@sveltejs/kit';
import type { TitleDetail } from '@bitflix/shared';
import { apiGet, ApiError } from '#lib/server/api';

type Episode = {
	id: string;
	seasonNumber: number;
	episodeNumber: number;
	name: string;
	runtimeMinutes: number | null;
};

type ChannelDetail = {
	id: string;
	name: string;
	group: string;
	logoUrl: string | null;
	hasStream: boolean;
	now: { title: string; description: string | null; startsAt: string; endsAt: string } | null;
};

type TmdbDetail = {
	name: string;
	year: number | null;
	backdrop: { url: string } | null;
	poster: { url: string } | null;
	mediaType: 'movie' | 'tv';
};

/** Discover links use `tmdb-<mediaType>-<id>`; older links use `tmdb-<id>`. */
function parseTmdbId(id: string): { tmdbId: string; mediaType: 'movie' | 'tv' } | null {
	const typed = /^tmdb-(movie|tv)-(\d+)$/.exec(id);
	if (typed) return { mediaType: typed[1] as 'movie' | 'tv', tmdbId: typed[2]! };
	const legacy = /^tmdb-(\d+)$/.exec(id);
	if (legacy) return { mediaType: 'movie', tmdbId: legacy[1]! };
	return null;
}

export const load = async ({ params, url }: { params: { id: string }; url: URL }) => {
	// Direct TMDB id from discover: `tmdb-movie-969681`.
	const tmdb = parseTmdbId(params.id);
	if (tmdb) {
		let detail: TmdbDetail | null = null;
		try {
			detail = await apiGet<TmdbDetail>(`/api/v1/tmdb/${tmdb.mediaType}/${tmdb.tmdbId}`);
		} catch {
			/* fall back to a synthetic title */
		}

		const title = {
			id: `tmdb-${tmdb.mediaType}-${tmdb.tmdbId}`,
			slug: '',
			type: (tmdb.mediaType === 'tv' ? 'series' : 'movie') as 'movie' | 'series',
			name: detail?.name ?? 'Now Playing',
			year: detail?.year ?? null,
			backdrop: detail?.backdrop ?? null,
			poster: detail?.poster ?? null
		};

		return {
			title,
			episodes: [] as Episode[],
			currentEpisode: null,
			live: false,
			channel: null,
			playback: tmdb
		};
	}

	// Live channels arrive as `live-ch_…` from the guide.
	if (params.id.startsWith('live-')) {
		const channelId = params.id.slice('live-'.length);
		try {
			const channel = await apiGet<ChannelDetail>(`/iptv/channels/${encodeURIComponent(channelId)}`);

			const title = {
				id: channel.id,
				slug: '',
				type: 'live' as const,
				name: channel.name,
				backdrop: null,
				poster: null
			};

			return { title, episodes: [] as Episode[], currentEpisode: null, live: true, channel, playback: null };
		} catch (err) {
			if (err instanceof ApiError && err.status === 404) throw error(404, 'Channel not found');
			throw error(503, 'Live TV unavailable');
		}
	}

	try {
		const title = await apiGet<TitleDetail>(`/api/v1/titles/${params.id}`);

		const episodes = title.seasonCount
			? await apiGet<{ items: Episode[] }>(`/api/v1/titles/${title.id}/episodes`)
			: { items: [] as Episode[] };

		const requested = url.searchParams.get('ep');
		const current =
			episodes.items.find((e) => e.id === requested) ?? episodes.items[0] ?? null;

		return {
			title,
			episodes: episodes.items,
			currentEpisode: current,
			live: false,
			channel: null,
			playback: null
		};
	} catch (err) {
		if (err instanceof ApiError && err.status === 404) throw error(404, 'Title not found');
		throw error(503, 'Playback unavailable');
	}
};
