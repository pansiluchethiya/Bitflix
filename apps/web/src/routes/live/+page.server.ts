import { apiGet } from '#lib/server/api';

type Channel = {
	id: string;
	tvgId: string;
	name: string;
	group: string;
	logoUrl: string | null;
};

type Programme = {
	channelId: string;
	title: string;
	description: string | null;
	category: string | null;
	startsAt: string;
	endsAt: string;
	catchUp: boolean;
};

export const load = async ({ url }: { url: URL }) => {
	const requested = url.searchParams.get('date');
	const today = new Date().toISOString().slice(0, 10);
	const date = requested ?? today;
	const nowMs = Date.now();

	// Seven-day window centred on the selected day, newest first.
	const days = Array.from({ length: 7 }, (_, i) => {
		const d = new Date(`${date}T00:00:00.000Z`);
		d.setUTCDate(d.getUTCDate() + i - 1);
		return d.toISOString().slice(0, 10);
	});

	try {
		const [channels, epg] = await Promise.all([
			apiGet<{ items: Channel[] }>('/iptv/channels'),
			apiGet<{ items: Programme[] }>(`/iptv/epg?date=${date}`)
		]);

		// On today's guide, start each row at what is on now (plus a short
		// back-window) so the live programme is visible without scrolling.
		const horizon = date === today ? nowMs - 60 * 60 * 1000 : -Infinity;

		const byChannel = new Map<string, Programme[]>();
		for (const p of epg.items) {
			if (Date.parse(p.endsAt) <= horizon) continue;
			const list = byChannel.get(p.channelId) ?? [];
			list.push(p);
			byChannel.set(p.channelId, list);
		}

		return {
			date,
			days,
			now: new Date().toISOString(),
			channels: channels.items.map((c) => ({ ...c, programmes: byChannel.get(c.id) ?? [] })),
			unavailable: false
		};
	} catch {
		return { date, days, now: new Date().toISOString(), channels: [], unavailable: true };
	}
};
