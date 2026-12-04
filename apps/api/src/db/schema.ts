/**
 * Bitflix V3 — database schema.
 * SQLite via node:sqlite. Foreign keys are enforced; see db/client.ts.
 */
export const SCHEMA = /* sql */ `
CREATE TABLE IF NOT EXISTS genres (
	id   TEXT PRIMARY KEY,
	slug TEXT NOT NULL UNIQUE,
	name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS studios (
	id      TEXT PRIMARY KEY,
	slug    TEXT NOT NULL UNIQUE,
	name    TEXT NOT NULL,
	tagline TEXT,
	logo_url TEXT
);

CREATE TABLE IF NOT EXISTS people (
	id        TEXT PRIMARY KEY,
	name      TEXT NOT NULL,
	photo_url TEXT
);

CREATE TABLE IF NOT EXISTS titles (
	id                 TEXT PRIMARY KEY,
	slug               TEXT NOT NULL UNIQUE,
	type               TEXT NOT NULL CHECK (type IN ('movie','series','live','anime','kdrama')),
	name               TEXT NOT NULL,
	original_name      TEXT,
	tagline            TEXT,
	synopsis           TEXT NOT NULL DEFAULT '',
	year               INTEGER,
	release_date       TEXT,
	runtime_minutes    INTEGER,
	age_rating         TEXT,
	studio_id          TEXT REFERENCES studios(id) ON DELETE SET NULL,
	status             TEXT,
	countries          TEXT NOT NULL DEFAULT '[]',
	languages          TEXT NOT NULL DEFAULT '[]',
	subtitle_languages TEXT NOT NULL DEFAULT '[]',
	awards             TEXT NOT NULL DEFAULT '[]',
	keywords           TEXT NOT NULL DEFAULT '[]',
	poster_url         TEXT,
	backdrop_url       TEXT,
	popularity         REAL NOT NULL DEFAULT 0,
	added_at           TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_titles_type ON titles(type);
CREATE INDEX IF NOT EXISTS idx_titles_year ON titles(year);
CREATE INDEX IF NOT EXISTS idx_titles_popularity ON titles(popularity DESC);
CREATE INDEX IF NOT EXISTS idx_titles_studio ON titles(studio_id);

CREATE TABLE IF NOT EXISTS title_genres (
	title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
	genre_id TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
	PRIMARY KEY (title_id, genre_id)
);

CREATE INDEX IF NOT EXISTS idx_title_genres_genre ON title_genres(genre_id);

CREATE TABLE IF NOT EXISTS seasons (
	id            TEXT PRIMARY KEY,
	title_id      TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
	number        INTEGER NOT NULL,
	name          TEXT,
	episode_count INTEGER NOT NULL DEFAULT 0,
	air_date      TEXT,
	UNIQUE (title_id, number)
);

CREATE TABLE IF NOT EXISTS episodes (
	id              TEXT PRIMARY KEY,
	title_id        TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
	season_number   INTEGER NOT NULL,
	episode_number  INTEGER NOT NULL,
	absolute_number INTEGER,
	name            TEXT NOT NULL,
	synopsis        TEXT,
	runtime_minutes INTEGER,
	air_date        TEXT,
	still_url       TEXT,
	UNIQUE (title_id, season_number, episode_number)
);

CREATE INDEX IF NOT EXISTS idx_episodes_title ON episodes(title_id, season_number, episode_number);

CREATE TABLE IF NOT EXISTS credits (
	title_id  TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
	person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
	role      TEXT NOT NULL,
	character TEXT,
	ord       INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (title_id, person_id, role)
);

CREATE TABLE IF NOT EXISTS ratings (
	title_id       TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
	source         TEXT NOT NULL,
	score          REAL NOT NULL,
	scale_max      REAL NOT NULL,
	votes          INTEGER,
	audience_score REAL,
	as_of          TEXT,
	PRIMARY KEY (title_id, source)
);

CREATE TABLE IF NOT EXISTS reviews (
	id           TEXT PRIMARY KEY,
	title_id     TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
	source       TEXT NOT NULL,
	author       TEXT NOT NULL,
	headline     TEXT,
	body         TEXT NOT NULL,
	score        REAL,
	published_at TEXT NOT NULL,
	is_sample    INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_reviews_title ON reviews(title_id, published_at DESC);

CREATE TABLE IF NOT EXISTS channels (
	id            TEXT PRIMARY KEY,
	tvg_id        TEXT NOT NULL UNIQUE,
	name          TEXT NOT NULL,
	"group"       TEXT NOT NULL,
	language      TEXT,
	logo_url      TEXT,
	stream_url    TEXT,
	epg_source_id TEXT
);

CREATE TABLE IF NOT EXISTS programmes (
	id          TEXT PRIMARY KEY,
	channel_id  TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
	title       TEXT NOT NULL,
	description TEXT,
	category    TEXT,
	starts_at   TEXT NOT NULL,
	ends_at     TEXT NOT NULL,
	icon_url    TEXT,
	catch_up    INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_programmes_channel_time ON programmes(channel_id, starts_at);

CREATE TABLE IF NOT EXISTS epg_sources (
	id         TEXT PRIMARY KEY,
	name       TEXT NOT NULL,
	url        TEXT NOT NULL,
	enabled    INTEGER NOT NULL DEFAULT 1,
	fetched_at TEXT,
	etag       TEXT
);

CREATE TABLE IF NOT EXISTS playback_sessions (
	id           TEXT PRIMARY KEY,
	title_id     TEXT NOT NULL,
	episode_id   TEXT,
	position     REAL NOT NULL DEFAULT 0,
	duration     REAL,
	state        TEXT NOT NULL DEFAULT 'playing',
	updated_at   TEXT NOT NULL
);
`;
