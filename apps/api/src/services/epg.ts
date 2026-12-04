import { gunzipSync } from 'node:zlib';
import { db } from '../db/client.ts';

/* ============================================================================
   EPG ingestion and export.

   Providers publish XMLTV (gzip). We fetch, normalise into SQLite, and re-emit
   XMLTV from our own tables so the public contract is stable regardless of
   which upstream feeds are configured.

   Configured sources are third-party XMLTV feeds. They are optional: if a
   fetch fails the previously cached programmes keep serving.
   ========================================================================= */

export type EpgSource = {
	id: string;
	name: string;
	url: string;
	/** TVG-ID prefix convention used by the provider, e.g. `ts` for Tata Play. */
	prefix: string;
};

export const EPG_SOURCES: EpgSource[] = [
	{ id: 'ott-aio', name: 'TS AIO OTT EPG', url: 'https://avkb.short.gy/epg.xml.gz', prefix: '' },
	{ id: 'jio', name: 'JioTV EPG', url: 'https://avkb.short.gy/jioepg.xml.gz', prefix: '' },
	{ id: 'tata', name: 'Tata Play EPG', url: 'https://avkb.short.gy/tsepg.xml.gz', prefix: 'ts' }
];

const parenthetical = /\s*\([^)]*\)\s*/g;

/** Hard caps so a hostile or broken feed cannot exhaust memory or the data budget. */
const MAX_COMPRESSED_BYTES = 80 * 1024 * 1024;
const MAX_DECOMPRESSED_BYTES = 200 * 1024 * 1024;

function decodeEntities(value: string): string {
	return value
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
		.replace(/&amp;/g, '&');
}

function text(block: string, tag: string): string | null {
	const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
	return match ? decodeEntities(match[1].trim()) : null;
}

function attr(block: string, name: string): string | null {
	const match = block.match(new RegExp(`${name}="([^"]*)"`));
	return match ? decodeEntities(match[1]) : null;
}

/** XMLTV timestamps: `20261201180000 +0530`. Returns an ISO 8601 string. */
function parseXmltvTime(value: string): string | null {
	const m = value.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?$/);
	if (!m) return null;
	const [, y, mo, d, h, mi, s, tz] = m;
	const offset = tz ? `${tz.slice(0, 3)}:${tz.slice(3)}` : 'Z';
	const iso = `${y}-${mo}-${d}T${h}:${mi}:${s ?? '00'}${offset}`;
	const date = new Date(iso);
	return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export type ParsedChannel = { tvgId: string; name: string; logoUrl: string | null };
export type ParsedProgramme = {
	channelTvgId: string;
	title: string;
	description: string | null;
	category: string | null;
	startsAt: string;
	endsAt: string;
	iconUrl: string | null;
	catchUp: boolean;
};

export function parseXmltv(
	xml: string,
	baseUrl?: string
): { channels: ParsedChannel[]; programmes: ParsedProgramme[] } {
	const channels: ParsedChannel[] = [];
	const programmes: ParsedProgramme[] = [];
	const absolute = (src: string | null): string | null => {
		if (!src) return null;
		if (!baseUrl) return src;
		try {
			return new URL(src, baseUrl).toString();
		} catch {
			return src;
		}
	};

	for (const match of xml.matchAll(/<channel\b([^>]*)>([\s\S]*?)<\/channel>/g)) {
		const attrs = match[1] ?? '';
		const body = match[2] ?? '';
		const id = attr(attrs, 'id');
		if (!id) continue;
		const display = text(body, 'display-name');
		channels.push({
			tvgId: id,
			name: display ? display.replace(parenthetical, ' ').trim() : id,
			logoUrl: absolute(/<icon[^>]*src="([^"]+)"/.exec(body)?.[1] ?? null)
		});
	}

	for (const match of xml.matchAll(/<programme\b([^>]*)>([\s\S]*?)<\/programme>/g)) {
		const attrs = match[1];
		const body = match[2];
		const channelTvgId = attr(attrs, 'channel');
		const start = attr(attrs, 'start');
		const stop = attr(attrs, 'stop');
		if (!channelTvgId || !start || !stop) continue;

		const startsAt = parseXmltvTime(start);
		const endsAt = parseXmltvTime(stop);
		if (!startsAt || !endsAt) continue;

		programmes.push({
			channelTvgId,
			title: text(body, 'title') ?? 'Untitled',
			description: text(body, 'desc'),
			category: text(body, 'category'),
			startsAt,
			endsAt,
			iconUrl: absolute(/<icon[^>]*src="([^"]+)"/.exec(body)?.[1] ?? null),
			catchUp: /<catchup\b/.test(body) || /catchup/i.test(attrs)
		});
	}

	return { channels, programmes };
}

export type RefreshResult = {
	source: string;
	ok: boolean;
	channels: number;
	programmes: number;
	bytes: number;
	error?: string;
};

/** Fetches one upstream feed and replaces its programmes in SQLite. */
export async function refreshSource(source: EpgSource): Promise<RefreshResult> {
	try {
		const res = await fetch(source.url, {
			headers: { 'user-agent': 'Bitflix/3.0 (+epg-sync)' },
			signal: AbortSignal.timeout(120_000)
		});
		if (!res.ok) throw new Error(`HTTP ${res.status}`);

		const reported = Number(res.headers.get('content-length') ?? 0);
		if (reported > MAX_COMPRESSED_BYTES) throw new Error(`Feed too large: ${reported} bytes`);

		const compressed = new Uint8Array(await res.arrayBuffer());
		if (compressed.byteLength > MAX_COMPRESSED_BYTES) {
			throw new Error(`Feed too large: ${compressed.byteLength} bytes`);
		}

		const xml = gunzipSync(compressed, { maxOutputLength: MAX_DECOMPRESSED_BYTES }).toString('utf8');
		const { channels, programmes } = parseXmltv(xml, res.url);

		const channelUpsert = db.prepare(
			`INSERT INTO channels (id, tvg_id, name, "group", language, logo_url, epg_source_id)
			 VALUES (?, ?, ?, ?, NULL, ?, ?)
			 ON CONFLICT(tvg_id) DO UPDATE SET
			   name = excluded.name,
			   logo_url = COALESCE(excluded.logo_url, channels.logo_url),
			   epg_source_id = excluded.epg_source_id`
		);

		const programmeInsert = db.prepare(
			`INSERT INTO programmes (id, channel_id, title, description, category, starts_at, ends_at, icon_url, catch_up)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
			 ON CONFLICT(id) DO UPDATE SET
			   title = excluded.title,
			   description = excluded.description,
			   starts_at = excluded.starts_at,
			   ends_at = excluded.ends_at`
		);

		let programmeCount = 0;

		db.exec('BEGIN');
		try {
			for (const ch of channels) {
				channelUpsert.run(`ch_${source.id}_${ch.tvgId}`, ch.tvgId, ch.name, source.name, ch.logoUrl, source.id);
			}

			const idByTvg = new Map<string, string>();
			for (const row of db.prepare('SELECT id, tvg_id FROM channels').all() as {
				id: string;
				tvg_id: string;
			}[]) {
				idByTvg.set(row.tvg_id, row.id);
			}

			for (const p of programmes) {
				const channelId = idByTvg.get(p.channelTvgId);
				if (!channelId) continue;
				programmeInsert.run(
					`pg_${channelId}_${p.startsAt}`,
					channelId,
					p.title,
					p.description,
					p.category,
					p.startsAt,
					p.endsAt,
					p.iconUrl,
					p.catchUp ? 1 : 0
				);
				programmeCount++;
			}

			db.prepare(
				`INSERT INTO epg_sources (id, name, url, enabled, fetched_at)
				 VALUES (?, ?, ?, 1, ?)
				 ON CONFLICT(id) DO UPDATE SET fetched_at = excluded.fetched_at`
			).run(source.id, source.name, source.url, new Date().toISOString());

			db.exec('COMMIT');
		} catch (err) {
			db.exec('ROLLBACK');
			throw err;
		}

		return {
			source: source.id,
			ok: true,
			channels: channels.length,
			programmes: programmeCount,
			bytes: compressed.byteLength
		};
	} catch (err) {
		return { source: source.id, ok: false, channels: 0, programmes: 0, bytes: 0, error: String(err) };
	}
}

export async function refreshAllSources(): Promise<RefreshResult[]> {
	const results: RefreshResult[] = [];
	for (const source of EPG_SOURCES) results.push(await refreshSource(source));
	return results;
}

/* -------------------------------------------------------------------------- */
/* Export                                                                      */
/* -------------------------------------------------------------------------- */

export function buildM3u(): string {
	const rows = db
		.prepare('SELECT id, tvg_id, name, "group", stream_url FROM channels ORDER BY "group", name')
		.all() as { id: string; tvg_id: string; name: string; group: string; stream_url: string | null }[];

	const lines = ['#EXTM3U x-tvg-url="/iptv/epg.xml"'];
	for (const ch of rows) {
		lines.push(`#EXTINF:-1 tvg-id="${ch.tvg_id}" group-title="${ch.group}",${ch.name}`);
		// Imported channels carry their own upstream URL; channels that exist only
		// for EPG resolve through our redirect endpoint.
		lines.push(ch.stream_url || `/iptv/stream/${ch.id}`);
	}
	return `${lines.join('\n')}\n`;
}

function xmlEscape(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

function toXmltvTime(iso: string): string {
	const d = new Date(iso);
	const pad = (n: number) => String(n).padStart(2, '0');
	return (
		`${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
		`${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())} +0000`
	);
}

export function buildXmltv(fromIso: string, toIso: string): string {
	const channels = db.prepare('SELECT tvg_id, name, logo_url FROM channels ORDER BY name').all() as {
		tvg_id: string;
		name: string;
		logo_url: string | null;
	}[];

	const programmes = db
		.prepare(
			`SELECT c.tvg_id, p.title, p.description, p.category, p.starts_at, p.ends_at, p.icon_url, p.catch_up
			 FROM programmes p JOIN channels c ON c.id = p.channel_id
			 WHERE p.starts_at >= ? AND p.starts_at < ?
			 ORDER BY p.starts_at ASC`
		)
		.all(fromIso, toIso) as {
		tvg_id: string;
		title: string;
		description: string | null;
		category: string | null;
		starts_at: string;
		ends_at: string;
		icon_url: string | null;
		catch_up: number;
	}[];

	const out: string[] = ['<?xml version="1.0" encoding="UTF-8"?>', '<tv generator-info-name="Bitflix 3.0">'];

	for (const ch of channels) {
		out.push(`  <channel id="${xmlEscape(ch.tvg_id)}">`);
		if (ch.logo_url) out.push(`    <icon src="${xmlEscape(ch.logo_url)}" />`);
		out.push(`    <display-name>${xmlEscape(ch.name)}</display-name>`);
		out.push('  </channel>');
	}

	for (const p of programmes) {
		out.push(
			`  <programme start="${toXmltvTime(p.starts_at)}" stop="${toXmltvTime(p.ends_at)}" channel="${xmlEscape(p.tvg_id)}">`
		);
		out.push(`    <title>${xmlEscape(p.title)}</title>`);
		if (p.description) out.push(`    <desc>${xmlEscape(p.description)}</desc>`);
		if (p.category) out.push(`    <category>${xmlEscape(p.category)}</category>`);
		if (p.icon_url) out.push(`    <icon src="${xmlEscape(p.icon_url)}" />`);
		out.push('  </programme>');
	}

	out.push('</tv>');
	return out.join('\n');
}
