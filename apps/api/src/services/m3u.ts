/**
 * M3U / M3U8 playlist import.
 *
 * Operators bring their own playlists (their own subscriptions). We only parse
 * the standard `#EXTINF` metadata and store channel entries. Stream URLs are
 * passed through untouched; Bitflix does not decrypt, restream or scrape.
 */

import { createHash } from 'node:crypto';
import { db } from '../db/client.ts';

export type ParsedM3uChannel = {
	tvgId: string;
	name: string;
	group: string;
	logoUrl: string | null;
	language: string | null;
	streamUrl: string;
};

const MAX_PLAYLIST_BYTES = 8 * 1024 * 1024;
const MAX_CHANNELS = 5000;

function attrs(line: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const match of line.matchAll(/([a-zA-Z0-9_-]+)="([^"]*)"/g)) {
		out[match[1]!.toLowerCase()] = match[2]!;
	}
	return out;
}

export function parseM3u(input: string): ParsedM3uChannel[] {
	if (input.length > MAX_PLAYLIST_BYTES) {
		throw new Error(`Playlist exceeds ${MAX_PLAYLIST_BYTES} bytes`);
	}

	const lines = input.replace(/\r\n/g, '\n').split('\n');
	const channels: ParsedM3uChannel[] = [];
	const seen = new Set<string>();

	let pending: Omit<ParsedM3uChannel, 'streamUrl'> | null = null;
	let pendingGroup: string | null = null;

	for (const raw of lines) {
		const line = raw.trim();
		if (!line) continue;

		if (line.startsWith('#EXTINF')) {
			const meta = attrs(line);
			const comma = line.lastIndexOf(',');
			const name = (comma >= 0 ? line.slice(comma + 1) : '').trim() || meta['tvg-name'] || 'Unnamed channel';

			pending = {
				tvgId: meta['tvg-id'] || meta['tvg-name'] || name,
				name,
				group: pendingGroup || meta['group-title'] || 'Uncategorised',
				logoUrl: meta['tvg-logo'] || null,
				language: meta['tvg-language'] || null
			};
			continue;
		}

		if (line.startsWith('#EXTGRP:')) {
			pendingGroup = line.slice('#EXTGRP:'.length).trim() || null;
			if (pending) pending.group = pendingGroup || pending.group;
			continue;
		}

		if (line.startsWith('#')) continue;

		if (pending) {
			const key = `${pending.tvgId}::${line}`;
			if (!seen.has(key) && channels.length < MAX_CHANNELS) {
				seen.add(key);
				channels.push({ ...pending, streamUrl: line });
			}
			pending = null;
			pendingGroup = null;
		}
	}

	return channels;
}

export type ImportResult = {
	parsed: number;
	upserted: number;
	skippedNoUrl: number;
};

function channelId(tvgId: string): string {
	return `ch_${createHash('sha1').update(tvgId).digest('hex').slice(0, 16)}`;
}

export function importPlaylist(playlist: string, sourceLabel = 'import'): ImportResult {	const parsed = parseM3u(playlist);

	const stmt = db.prepare(
		`INSERT INTO channels (id, tvg_id, name, "group", language, logo_url, stream_url, epg_source_id)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
		 ON CONFLICT(tvg_id) DO UPDATE SET
		   name = excluded.name,
		   "group" = excluded."group",
		   language = COALESCE(excluded.language, channels.language),
		   logo_url = COALESCE(excluded.logo_url, channels.logo_url),
		   stream_url = excluded.stream_url,
		   epg_source_id = COALESCE(excluded.epg_source_id, channels.epg_source_id)`
	);

	let upserted = 0;
	let skippedNoUrl = 0;

	db.exec('BEGIN');
	try {
		for (const channel of parsed) {
			if (!channel.streamUrl) {
				skippedNoUrl += 1;
				continue;
			}
			stmt.run(
				channelId(channel.tvgId),
				channel.tvgId,
				channel.name,
				channel.group,
				channel.language,
				channel.logoUrl,
				channel.streamUrl,
				sourceLabel
			);
			upserted += 1;
		}
		db.exec('COMMIT');
	} catch (err) {
		db.exec('ROLLBACK');
		throw err;
	}

	return { parsed: parsed.length, upserted, skippedNoUrl };
}

/* -------------------------------------------------------------------------- */
/* Reconciliation                                                              */
/* -------------------------------------------------------------------------- */

/** Lowercase, drop quality/market noise, keep the channel's distinctive words. */
export function normaliseChannelName(value: string): string {
	return value
		.toLowerCase()
		.replace(/\([^)]*\)/g, ' ')
		.replace(/\[[^\]]*\]/g, ' ')
		.replace(/\b(1080p|720p|576p|480p|4k|uhd|fhd|hd|sd)\b/g, ' ')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

export type ReconcileResult = {
	matched: number;
	channelsBefore: number;
	channelsAfter: number;
	prunedChannels: number;
	prunedProgrammes: number;
	unmatchedEpg: number;
	unmatchedStreams: number;
};

/**
 * Pair EPG-only channels with stream-only channels by display name.
 *
 * Operators often use an XMLTV guide whose IDs differ from their playlist's
 * `tvg-id`. Exact IDs win (the normal upsert path); this is the fallback for
 * everything else. Pruning is opt-in and removes channels that cannot both
 * stream and show a schedule.
 */
export function reconcileChannels({ prune = false } = {}): ReconcileResult {
	type Row = {
		id: string;
		name: string;
		group: string;
		logo_url: string | null;
		stream_url: string | null;
	};

	const rows = db.prepare('SELECT id, name, "group", logo_url, stream_url FROM channels').all() as Row[];
	const epgOnly = rows.filter((r) => !r.stream_url);
	const streams = rows.filter((r) => r.stream_url);
	const programmesBefore = (db.prepare('SELECT COUNT(*) AS n FROM programmes').get() as { n: number }).n;

	// Prefer playable-looking entries when several streams share a name.
	const byName = new Map<string, Row>();
	for (const stream of [...streams].sort((a, b) => {
		const blocked = (r: Row) => (/geo.?blocked/i.test(r.name) ? 1 : 0);
		return blocked(a) - blocked(b);
	})) {
		const key = normaliseChannelName(stream.name);
		if (!key) continue;
		if (!byName.has(key)) byName.set(key, stream);
	}

	const attach = db.prepare(
		`UPDATE channels
		 SET stream_url = ?, logo_url = COALESCE(?, logo_url), "group" = ?
		 WHERE id = ?`
	);
	const remove = db.prepare('DELETE FROM channels WHERE id = ?');

	let matched = 0;
	const used = new Set<string>();

	db.exec('BEGIN');
	try {
		for (const channel of epgOnly) {
			const stream = byName.get(normaliseChannelName(channel.name));
			if (!stream || used.has(stream.id)) continue;

			used.add(stream.id);
			attach.run(stream.stream_url, stream.logo_url, stream.group, channel.id);
			if (stream.id !== channel.id) remove.run(stream.id);
			matched += 1;
		}

		if (prune) {
			db.exec('DELETE FROM channels WHERE stream_url IS NULL;');
			db.exec(
				'DELETE FROM channels WHERE NOT EXISTS (SELECT 1 FROM programmes p WHERE p.channel_id = channels.id);'
			);
		}

		db.exec('COMMIT');
	} catch (err) {
		db.exec('ROLLBACK');
		throw err;
	}

	const after = db.prepare('SELECT COUNT(*) AS n FROM channels').get() as { n: number };
	const programmesAfter = db.prepare('SELECT COUNT(*) AS n FROM programmes').get() as { n: number };

	return {
		matched,
		channelsBefore: rows.length,
		channelsAfter: after.n,
		prunedChannels: rows.length - after.n,
		prunedProgrammes: programmesBefore - programmesAfter.n,
		unmatchedEpg: epgOnly.length - matched,
		unmatchedStreams: streams.length - matched
	};
}
