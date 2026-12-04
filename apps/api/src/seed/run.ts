import { db } from '../db/client.ts';
import { GENRES, REVIEWERS, REVIEW_BODIES, STUDIOS, TITLES } from './data.ts';
import { seedFromTmdb } from './tmdb.ts';

/**
 * Seed entry point.
 *
 * With `TMDB_API_KEY` set (or `--tmdb` passed), the catalogue is built from the
 * real TMDB API. Without a key it falls back to the bundled fixture set so a
 * contributor can still boot the app offline. Channels are never fabricated:
 * they arrive from `/iptv/import` or an XMLTV sync.
 */

const slugify = (value: string) =>
	value
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

const now = Date.now();
const iso = (ms: number) => new Date(ms).toISOString();

function clearFictional() {
	// Keep channels/programmes: they are operator data, not fixtures.
	for (const table of [
		'reviews',
		'ratings',
		'credits',
		'episodes',
		'seasons',
		'title_genres',
		'titles',
		'people',
		'studios',
		'genres',
		'playback_sessions'
	]) {
		db.exec(`DELETE FROM ${table};`);
	}
}

function seedTaxonomy() {
	const genreStmt = db.prepare('INSERT INTO genres (id, slug, name) VALUES (?, ?, ?)');
	for (const [id, name] of GENRES) genreStmt.run(id, id, name);

	const studioStmt = db.prepare('INSERT INTO studios (id, slug, name, tagline) VALUES (?, ?, ?, ?)');
	for (const [id, name, tagline] of STUDIOS) studioStmt.run(id, id, name, tagline);
}

function seedPeople() {
	const stmt = db.prepare('INSERT OR IGNORE INTO people (id, name) VALUES (?, ?)');
	for (const title of TITLES) {
		stmt.run(`p_${slugify(title.director)}`, title.director);
		for (const [id, name] of title.cast) stmt.run(`p_${id}`, name);
	}
}

function seedTitles() {
	const titleStmt = db.prepare(
		`INSERT INTO titles (id, slug, type, name, tagline, synopsis, year, runtime_minutes, age_rating,
		                     studio_id, status, countries, languages, subtitle_languages, awards, keywords,
		                     popularity, added_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	);
	const genreStmt = db.prepare('INSERT INTO title_genres (title_id, genre_id) VALUES (?, ?)');
	const ratingStmt = db.prepare(
		'INSERT INTO ratings (title_id, source, score, scale_max, votes, audience_score, as_of) VALUES (?, ?, ?, ?, ?, ?, ?)'
	);
	const creditStmt = db.prepare(
		'INSERT INTO credits (title_id, person_id, role, character, ord) VALUES (?, ?, ?, ?, ?)'
	);
	const seasonStmt = db.prepare(
		'INSERT INTO seasons (id, title_id, number, name, episode_count, air_date) VALUES (?, ?, ?, ?, ?, ?)'
	);
	const episodeStmt = db.prepare(
		`INSERT INTO episodes (id, title_id, season_number, episode_number, absolute_number, name, synopsis, runtime_minutes, air_date)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
	);
	const reviewStmt = db.prepare(
		`INSERT INTO reviews (id, title_id, source, author, headline, body, score, published_at, is_sample)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
	);

	let absolute = 0;

	TITLES.forEach((title, index) => {
		const addedAt = iso(now - index * 36 * 3600_000);
		titleStmt.run(
			title.id,
			title.slug,
			title.type,
			title.name,
			title.tagline,
			title.synopsis,
			title.year,
			title.runtime,
			title.ageRating,
			title.studio,
			title.type === 'movie' ? 'released' : 'airing',
			JSON.stringify(['US']),
			JSON.stringify(['en']),
			JSON.stringify(['en', 'es', 'fr']),
			JSON.stringify([]),
			JSON.stringify(title.keywords),
			title.popularity,
			addedAt
		);

		for (const genre of title.genres) genreStmt.run(title.id, genre);

		ratingStmt.run(title.id, 'imdb', title.imdb, 10, Math.round(title.popularity * 12_000), null, iso(now - 86400_000));
		ratingStmt.run(title.id, 'rotten_tomatoes', title.rtCritic / 10, 10, null, title.rtAudience / 10, iso(now - 86400_000));

		creditStmt.run(title.id, `p_${slugify(title.director)}`, 'director', null, 0);
		title.cast.forEach(([id, character], i) => {
			creditStmt.run(title.id, `p_${id}`, 'actor', character, i + 1);
		});

		if (title.seasons) {
			for (const season of title.seasons) {
				seasonStmt.run(
					`${title.id}_s${season.number}`,
					title.id,
					season.number,
					season.number === 1 ? 'Season One' : `Season ${season.number}`,
					season.episodes,
					iso(now - 200 * 86400_000)
				);

				for (let e = 1; e <= season.episodes; e++) {
					absolute += 1;
					episodeStmt.run(
						`${title.id}_s${season.number}e${e}`,
						title.id,
						season.number,
						e,
						absolute,
						season.names[e - 1] ?? `Episode ${e}`,
						`${title.name} continues. ${title.tagline}`,
						season.runtime,
						iso(now - (30 - e) * 7 * 86400_000)
					);
				}
			}
		}

		const reviewCount = 2 + (index % 2);
		for (let r = 0; r < reviewCount; r++) {
			const [source, author] = REVIEWERS[(index + r) % REVIEWERS.length];
			reviewStmt.run(
				`rev_${title.id}_${r}`,
				title.id,
				source,
				author,
				r === 0 ? `A confident ${title.genres[0]} that earns its ending` : null,
				REVIEW_BODIES[(index + r) % REVIEW_BODIES.length],
				Math.max(5, Math.min(10, title.imdb - 0.4 + r * 0.3)),
				iso(now - (r + 1) * 4 * 86400_000)
			);
		}
	});
}

function seedFictional() {
	clearFictional();
	seedTaxonomy();
	seedPeople();
	seedTitles();
}

function report() {
	const counts = db
		.prepare(
			`SELECT (SELECT COUNT(*) FROM titles) AS titles,
			        (SELECT COUNT(*) FROM episodes) AS episodes,
			        (SELECT COUNT(*) FROM reviews) AS reviews,
			        (SELECT COUNT(*) FROM credits) AS credits,
			        (SELECT COUNT(*) FROM channels) AS channels,
			        (SELECT COUNT(*) FROM programmes) AS programmes`
		)
		.get() as Record<string, number>;

	console.log(JSON.stringify({ level: 'info', msg: 'seeded', ...counts }, null, 2));
}

const wantsTmdb = process.argv.includes('--tmdb') || Boolean(process.env.TMDB_API_KEY);

if (wantsTmdb) {
	if (!process.env.TMDB_API_KEY) {
		console.error('TMDB_API_KEY is required for a real seed (set it in .env).');
		process.exit(1);
	}

	console.log(JSON.stringify({ level: 'info', msg: 'seeding from TMDB' }));
	const started = Date.now();
	const result = await seedFromTmdb();
	console.log(
		JSON.stringify(
			{ level: 'info', msg: 'tmdb seed complete', durationMs: Date.now() - started, ...result },
			null,
			2
		)
	);
	report();
} else {
	console.warn(
		JSON.stringify({
			level: 'warn',
			msg: 'TMDB_API_KEY not set — seeding fixture data. Set the key and rerun for real titles.'
		})
	);
	seedFictional();
	report();
}
