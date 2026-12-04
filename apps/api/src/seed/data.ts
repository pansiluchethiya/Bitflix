/** Seed dataset for Bitflix alpha. Fictional titles, deterministic metadata. */

export const GENRES = [
	['action', 'Action'],
	['adventure', 'Adventure'],
	['animation', 'Animation'],
	['comedy', 'Comedy'],
	['crime', 'Crime'],
	['documentary', 'Documentary'],
	['drama', 'Drama'],
	['family', 'Family'],
	['fantasy', 'Fantasy'],
	['history', 'History'],
	['horror', 'Horror'],
	['music', 'Music'],
	['mystery', 'Mystery'],
	['romance', 'Romance'],
	['sci-fi', 'Sci-Fi'],
	['sport', 'Sport'],
	['thriller', 'Thriller'],
	['war', 'War'],
	['western', 'Western']
] as const;

export const STUDIOS = [
	['a24', 'A24', 'Bold, director-led cinema'],
	['netflix', 'Netflix Originals', 'Stories without borders'],
	['prime', 'Prime Studio', 'Big-canvas entertainment'],
	['apple', 'Apple Original Films', 'Premium, quietly ambitious'],
	['ghibli', 'Studio Hikari', 'Hand-drawn wonder'],
	['hbo', 'HBO Signature', 'It’s not TV. It’s prestige.'],
	['pixar', 'Lumen Animation', 'Animation for everyone'],
	['dragon', 'Studio Hanul', 'The best of Korean drama'],
	['toei', 'Kaiju Works', 'Anime at full volume']
] as const;

export type SeedTitle = {
	id: string;
	slug: string;
	type: 'movie' | 'series' | 'anime' | 'kdrama' | 'live';
	name: string;
	tagline: string;
	synopsis: string;
	year: number;
	runtime: number | null;
	ageRating: string;
	genres: string[];
	studio: string;
	imdb: number;
	rtCritic: number;
	rtAudience: number;
	popularity: number;
	keywords: string[];
	cast: [string, string][];
	director: string;
	seasons?: { number: number; episodes: number; runtime: number; names: string[] }[];
};

const s = (
	id: string,
	slug: string,
	type: SeedTitle['type'],
	name: string,
	tagline: string,
	synopsis: string,
	year: number,
	runtime: number | null,
	ageRating: string,
	genres: string[],
	studio: string,
	imdb: number,
	rtCritic: number,
	rtAudience: number,
	popularity: number,
	keywords: string[],
	cast: [string, string][],
	director: string,
	seasons?: SeedTitle['seasons']
): SeedTitle => ({
	id,
	slug,
	type,
	name,
	tagline,
	synopsis,
	year,
	runtime,
	ageRating,
	genres,
	studio,
	imdb,
	rtCritic,
	rtAudience,
	popularity,
	keywords,
	cast,
	director,
	seasons
});

export const TITLES: SeedTitle[] = [
	s(
		't_meridian', 'meridian', 'movie', 'Meridian',
		'Every signal leaves a shadow.',
		'A deep-space listening station picks up a transmission that has not been sent yet. As the crew races to decode it, they realise the message is a warning about themselves.',
		2025, 128, 'PG-13', ['sci-fi', 'thriller', 'drama'], 'a24', 8.2, 92, 88, 98,
		['space', 'time', 'isolation'], [['odessa-reyes', 'Capt. Odessa Reyes'], ['malik-osei', 'Dr. Malik Osei'], ['june-halloran', 'June Halloran']], 'Ines Varga',
	),
	s(
		't_glasshouse', 'glasshouse', 'series', 'Glasshouse',
		'Nobody in this building is who they say.',
		'A structural engineer uncovers a second blueprint for the tower she built — one that describes a building that does not exist. Her investigation unravels a decade of quiet decisions.',
		2024, null, 'TV-MA', ['drama', 'mystery', 'thriller'], 'hbo', 8.9, 96, 91, 95,
		['architecture', 'conspiracy', 'family'], [['nadia-kim', 'Nadia Kim'], ['tom-reyes', 'Tom Reyes'], ['ines-varga', 'Ines Varga']], 'Rowan Ellis',
		[{ number: 1, episodes: 8, runtime: 52, names: ['Foundation', 'Load Bearing', 'The Second Blueprint', 'Settlement', 'Cantilever', 'Common Areas', 'Occupancy', 'Demolition'] }],
	),
	s(
		't_saltwater', 'saltwater', 'movie', 'Saltwater',
		'The tide always comes back.',
		'Two estranged sisters return to the fishing town they fled at seventeen, to settle a debt neither of them can name.',
		2023, 111, 'R', ['drama', 'family'], 'prime', 7.6, 84, 79, 71,
		['family', 'coast', 'grief'], [['nadia-kim', 'Wren'], ['saoirse-lund', 'Mabel']], 'Priya Raghunathan',
	),
	s(
		't_neon', 'neon-district', 'series', 'Neon District',
		'The city runs on borrowed light.',
		'A courier in a flooded megacity discovers that the curfew is not a law — it is a schedule, and she is on it.',
		2025, null, 'TV-MA', ['action', 'sci-fi', 'crime'], 'netflix', 8.4, 89, 93, 92,
		['cyberpunk', 'chase', 'city'], [['kaito-mori', 'Rin'], ['odessa-reyes', 'The Broker']], 'Jae-won Park',
		[
			{ number: 1, episodes: 6, runtime: 48, names: ['Curfew', 'Dead Drop', 'Third Rail', 'Blackout', 'Handoff', 'Daylight'] },
			{ number: 2, episodes: 6, runtime: 48, names: ['Floodline', 'Payload', 'Static', 'Two Names', 'Overpass', 'Last Light'] }
		],
	),
	s(
		't_quiet', 'the-quiet-hour', 'movie', 'The Quiet Hour',
		'Silence is a skill.',
		'A sound designer takes a job restoring a lost silent film and begins hearing a score nobody else can.',
		2024, 97, 'PG-13', ['horror', 'mystery'], 'a24', 7.9, 88, 74, 66,
		['sound', 'cinema', 'obsession'], [['june-halloran', 'Ada Pell'], ['malik-osei', 'Elias']], 'Ines Varga',
	),
	s(
		't_kite', 'kite-season', 'movie', 'Kite Season',
		'One summer. Three rooftops.',
		'In a coastal town where the wind never stops, three kids build a kite large enough to carry a secret.',
		2022, 104, 'PG', ['family', 'adventure', 'drama'], 'pixar', 8.6, 94, 95, 78,
		['childhood', 'summer', 'wind'], [['saoirse-lund', 'Ada'], ['tom-reyes', 'Mr. Byrne']], 'Hana Ito',
	),
	s(
		't_orchard', 'orchard-of-small-gods', 'anime', 'Orchard of Small Gods',
		'Even a small god has a harvest.',
		'A village girl inherits the care of a forgotten orchard where every tree holds a minor deity — and a grudge.',
		2025, null, 'TV-14', ['animation', 'fantasy', 'adventure'], 'toei', 9.0, 97, 96, 90,
		['mythology', 'village', 'gods'], [['hana-ito', 'Yuki'], ['kaito-mori', 'The Keeper']], 'Masa Tanaka',
		[{ number: 1, episodes: 12, runtime: 24, names: Array.from({ length: 12 }, (_, i) => `Act ${i + 1}`) }],
	),
	s(
		't_hanyang', 'hanyang-nights', 'kdrama', 'Hanyang Nights',
		'A city that never sleeps still keeps secrets.',
		'A night-shift detective and a radio host trade information across three unsolved cases in modern Seoul.',
		2024, null, 'TV-14', ['crime', 'mystery', 'romance'], 'dragon', 8.7, 93, 94, 85,
		['seoul', 'radio', 'detective'], [['seo-jin', 'Det. Seo'], ['ji-woo', 'Host Ji-woo']], 'Min-soo Choi',
		[{ number: 1, episodes: 16, runtime: 65, names: Array.from({ length: 16 }, (_, i) => `Night ${i + 1}`) }],
	),
	s(
		't_lantern', 'lantern-keepers', 'anime', 'Lantern Keepers',
		'Light the way home.',
		'Two siblings inherit a lighthouse that guides things that are not ships.',
		2023, null, 'TV-14', ['animation', 'fantasy', 'drama'], 'toei', 8.8, 95, 92, 82,
		['lighthouse', 'siblings', 'sea'], [['hana-ito', 'Nao'], ['masa-tanaka', 'Ren']], 'Masa Tanaka',
		[{ number: 1, episodes: 13, runtime: 24, names: Array.from({ length: 13 }, (_, i) => `Tide ${i + 1}`) }],
	),
	s(
		't_ferrous', 'ferrous', 'movie', 'Ferrous',
		'Steel remembers.',
		'A welder rebuilding a decommissioned shipyard finds her father’s initials in a hull that was never built.',
		2023, 134, 'R', ['drama', 'history'], 'prime', 8.0, 87, 83, 74,
		['industry', 'family', 'memory'], [['odessa-reyes', 'Mara'], ['tom-reyes', 'Foreman']], 'Priya Raghunathan',
	),
	s(
		't_offset', 'offset', 'series', 'Offset',
		'Print the truth. Bury the rest.',
		'A newspaper’s print room becomes the last analogue refuge in a city that has forgotten how to verify anything.',
		2025, null, 'TV-MA', ['drama', 'thriller'], 'hbo', 8.3, 90, 86, 79,
		['journalism', 'media', 'truth'], [['nadia-kim', 'Editor Han'], ['malik-osei', 'Ade']], 'Rowan Ellis',
		[{ number: 1, episodes: 10, runtime: 55, names: Array.from({ length: 10 }, (_, i) => `Edition ${i + 1}`) }],
	),
	s(
		't_ashfall', 'ashfall', 'movie', 'Ashfall',
		'Nothing grows here for a reason.',
		'A volcanologist returns to the island that killed her team, carrying the only sample that survived.',
		2024, 119, 'PG-13', ['adventure', 'thriller'], 'netflix', 7.4, 78, 81, 68,
		['volcano', 'island', 'survival'], [['june-halloran', 'Dr. Vale'], ['kaito-mori', 'Sato']], 'Jae-won Park',
	),
	s(
		't_marrow', 'marrow', 'series', 'Marrow',
		'Inheritance is a medical condition.',
		'Three generations of surgeons discover that the family talent comes with a very specific cost.',
		2022, null, 'TV-MA', ['drama', 'mystery'], 'apple', 8.1, 88, 84, 72,
		['medicine', 'family', 'legacy'], [['saoirse-lund', 'Dr. Lund'], ['odessa-reyes', 'Dr. Reyes']], 'Ines Varga',
		[{ number: 1, episodes: 8, runtime: 50, names: Array.from({ length: 8 }, (_, i) => `Procedure ${i + 1}`) }],
	),
	s(
		't_halcyon', 'halcyon', 'movie', 'Halcyon',
		'Some summers never end. That is the problem.',
		'A resort town discovers its residents have not aged in eleven years, and nobody can remember agreeing to it.',
		2025, 108, 'PG-13', ['fantasy', 'mystery', 'drama'], 'a24', 8.5, 91, 89, 88,
		['resort', 'time', 'memory'], [['ji-woo', 'Yeon'], ['malik-osei', 'The Manager']], 'Hana Ito',
	),
	s(
		't_copperhead', 'copperhead', 'series', 'Copperhead',
		'Two counties. One road. No witnesses.',
		'A sheriff and an out-of-state investigator are forced to share a case that neither jurisdiction wants solved.',
		2023, null, 'TV-MA', ['crime', 'western', 'drama'], 'prime', 8.0, 85, 87, 70,
		['sheriff', 'border', 'murder'], [['tom-reyes', 'Sheriff Reyes'], ['saoirse-lund', 'Agent Lund']], 'Rowan Ellis',
		[{ number: 1, episodes: 9, runtime: 52, names: Array.from({ length: 9 }, (_, i) => `Mile ${i + 1}`) }],
	),
	s(
		't_signal', 'signal-hill', 'anime', 'Signal Hill',
		'The mountain is broadcasting.',
		'A radio club at a mountain school starts receiving calls from students who graduated decades ago.',
		2024, null, 'TV-14', ['animation', 'mystery', 'sci-fi'], 'toei', 8.9, 94, 90, 83,
		['radio', 'school', 'mountain'], [['hana-ito', 'Aoi'], ['kaito-mori', 'Senpai']], 'Masa Tanaka',
		[{ number: 1, episodes: 12, runtime: 24, names: Array.from({ length: 12 }, (_, i) => `Frequency ${i + 1}`) }],
	),
	s(
		't_moonlit', 'moonlit-market', 'kdrama', 'Moonlit Market',
		'Open only after midnight.',
		'A market that appears once a month trades in things people have already lost.',
		2023, null, 'TV-14', ['fantasy', 'romance', 'drama'], 'dragon', 8.6, 92, 95, 80,
		['market', 'fantasy', 'seoul'], [['seo-jin', 'Ha-eun'], ['ji-woo', 'The Merchant']], 'Min-soo Choi',
		[{ number: 1, episodes: 14, runtime: 62, names: Array.from({ length: 14 }, (_, i) => `Stall ${i + 1}`) }],
	),
	s(
		't_verglas', 'verglas', 'movie', 'Verglas',
		'The ice is the only witness.',
		'A climbing guide leads a rescue on a face she swore she would never touch again.',
		2022, 102, 'PG-13', ['adventure', 'drama', 'thriller'], 'apple', 7.7, 82, 76, 62,
		['climbing', 'alps', 'rescue'], [['saoirse-lund', 'Nell'], ['tom-reyes', 'Base Camp Lead']], 'Ines Varga',
	),
	s(
		't_inkwell', 'inkwell', 'series', 'Inkwell',
		'Every draft is a confession.',
		'A novelist’s unfinished manuscript begins predicting the deaths of people she has never met.',
		2024, null, 'TV-MA', ['mystery', 'horror', 'drama'], 'netflix', 8.2, 86, 82, 76,
		['writing', 'prophecy', 'small town'], [['june-halloran', 'Ruth'], ['malik-osei', 'Det. Osei']], 'Jae-won Park',
		[{ number: 1, episodes: 7, runtime: 49, names: Array.from({ length: 7 }, (_, i) => `Draft ${i + 1}`) }],
	)
];

export const REVIEWERS: [string, string][] = [
	['imdb', 'Marcus Feld'],
	['rotten_tomatoes', 'Dana Whitlock'],
	['bitflix', 'Bitflix Editorial'],
	['rotten_tomatoes', 'Ari Sokolov'],
	['imdb', 'Priya N.']
];

export const REVIEW_BODIES = [
	'Confident, controlled filmmaking that trusts the audience to keep up. The middle act sags slightly, but the ending earns it.',
	'A patient, beautifully performed piece. It is more interested in consequence than spectacle, which is exactly right here.',
	'Technically impeccable and emotionally restrained — sometimes to a fault, but the restraint pays off in the final twenty minutes.',
	'It knows precisely what it is and refuses to apologise for it. That confidence is the most attractive thing about it.',
	'Wears its influences openly but assembles them into something with its own pulse.'
];
