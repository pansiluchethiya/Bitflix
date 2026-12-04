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

export const load = async ({ params, url }: { params: { id: string }; url: URL }) => {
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

			return { title, episodes: [] as Episode[], currentEpisode: null, live: true, channel };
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

		return { title, episodes: episodes.items, currentEpisode: current, live: false, channel: null };
	} catch (err) {
		if (err instanceof ApiError && err.status === 404) throw error(404, 'Title not found');
		throw error(503, 'Playback unavailable');
	}
};
