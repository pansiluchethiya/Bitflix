import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { SCHEMA } from './schema.ts';

const DB_PATH = process.env.BITFLIX_DB ?? resolve(import.meta.dirname, '../../../../data/bitflix.db');

mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

// Concurrent readers, one writer. WAL keeps the API responsive under load.
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec(SCHEMA);

/**
 * Additive migrations for databases created before an artwork column existed.
 * `CREATE TABLE IF NOT EXISTS` leaves old tables untouched, so patch them here.
 */
function ensureColumn(table: string, column: string, definition: string) {
	const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
	if (!columns.some((c) => c.name === column)) {
		db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
	}
}

ensureColumn('people', 'photo_url', 'TEXT');
ensureColumn('titles', 'poster_url', 'TEXT');
ensureColumn('titles', 'backdrop_url', 'TEXT');
ensureColumn('episodes', 'still_url', 'TEXT');
ensureColumn('channels', 'stream_url', 'TEXT');
ensureColumn('studios', 'logo_url', 'TEXT');

export const dbPath = DB_PATH;

export function isSeeded(): boolean {
	const row = db.prepare('SELECT COUNT(*) AS n FROM titles').get() as { n: number } | undefined;
	return (row?.n ?? 0) > 0;
}

/** SQLite has no JSON columns; these helpers keep the boundary honest. */
export function parseJsonArray(value: unknown): string[] {
	if (typeof value !== 'string' || value.length === 0) return [];
	try {
		const parsed = JSON.parse(value);
		return Array.isArray(parsed) ? parsed.map(String) : [];
	} catch {
		return [];
	}
}
