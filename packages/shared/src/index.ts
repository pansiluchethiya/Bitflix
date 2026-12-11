import { z } from 'zod';

/* ============================================================================
   Bitflix V3 — shared domain contracts
   Consumed by apps/web, apps/api, and the future mobile client.
   These schemas are the single source of truth: types are inferred, never
   hand-duplicated.
   ========================================================================= */

/* -------------------------------------------------------------------------- */
/* Primitives                                                                  */
/* -------------------------------------------------------------------------- */

export const ContentTypeSchema = z.enum(['movie', 'series', 'live', 'anime', 'kdrama']);
export type ContentType = z.infer<typeof ContentTypeSchema>;

export const IsoDateSchema = z.string().datetime({ offset: true });

export const ImageRefSchema = z.object({
	/** Absolute URL, or null when the client should render generated artwork. */
	url: z.string().nullable(),
	width: z.number().int().positive(),
	height: z.number().int().positive(),
	blurHash: z.string().nullable().optional()
});
export type ImageRef = z.infer<typeof ImageRefSchema>;

/* -------------------------------------------------------------------------- */
/* Taxonomy                                                                    */
/* -------------------------------------------------------------------------- */

export const GenreSchema = z.object({
	id: z.string(),
	slug: z.string(),
	name: z.string(),
	titleCount: z.number().int().nonnegative().default(0)
});
export type Genre = z.infer<typeof GenreSchema>;

export const StudioSchema = z.object({
	id: z.string(),
	slug: z.string(),
	name: z.string(),
	/** Short marketing line shown on the studio landing hero. */
	tagline: z.string().nullable(),
	/** Official company logo when TMDB has one; otherwise the UI shows a monogram. */
	logoUrl: z.string().nullable().default(null),
	titleCount: z.number().int().nonnegative().default(0)
});
export type Studio = z.infer<typeof StudioSchema>;

/* -------------------------------------------------------------------------- */
/* Live TMDB surfaces (search, streaming services, discover)                   */
/* -------------------------------------------------------------------------- */

export const ProviderSchema = z.object({
	id: z.number().int(),
	name: z.string(),
	logoUrl: z.string().nullable(),
	displayPriority: z.number().int().nullable().default(null)
});
export type Provider = z.infer<typeof ProviderSchema>;

export const LiveTitleSchema = z.object({
	/** Stable app-side key, e.g. `movie:27205`. */
	id: z.string(),
	tmdbId: z.number().int(),
	mediaType: z.enum(['movie', 'tv']),
	name: z.string(),
	year: z.number().int().nullable().default(null),
	score: z.number().min(0).max(10).nullable().default(null),
	poster: ImageRefSchema.nullable().default(null),
	backdrop: ImageRefSchema.nullable().default(null),
	overview: z.string().default('')
});
export type LiveTitle = z.infer<typeof LiveTitleSchema>;

export const LiveTitleDetailSchema = LiveTitleSchema.extend({
	tagline: z.string().nullable().default(null),
	genres: z.array(z.string()).default([]),
	runtimeMinutes: z.number().int().positive().nullable().default(null),
	status: z.string().nullable().default(null),
	credits: z
		.array(
			z.object({
				name: z.string(),
				character: z.string().nullable().default(null),
				photo: ImageRefSchema.nullable().default(null)
			})
		)
		.default([]),
	trailerUrl: z.string().nullable().default(null),
	providers: z.array(ProviderSchema).default([])
});
export type LiveTitleDetail = z.infer<typeof LiveTitleDetailSchema>;

/* -------------------------------------------------------------------------- */
/* People and credits                                                          */
/* -------------------------------------------------------------------------- */

export const CreditRoleSchema = z.enum(['actor', 'director', 'writer', 'producer', 'composer']);
export type CreditRole = z.infer<typeof CreditRoleSchema>;

export const CreditSchema = z.object({
	personId: z.string(),
	name: z.string(),
	role: CreditRoleSchema,
	character: z.string().nullable().optional(),
	order: z.number().int().nonnegative().default(0),
	photo: ImageRefSchema.nullable().optional()
});
export type Credit = z.infer<typeof CreditSchema>;

/* -------------------------------------------------------------------------- */
/* Ratings and reviews                                                         */
/* -------------------------------------------------------------------------- */

export const RatingSourceSchema = z.enum(['imdb', 'rotten_tomatoes', 'bitflix', 'tmdb']);
export type RatingSource = z.infer<typeof RatingSourceSchema>;

export const RatingSchema = z.object({
	source: RatingSourceSchema,
	/** Normalised to 0–10 so the UI can render one scale. */
	score: z.number().min(0).max(10),
	/** Original scale, e.g. 0–10 for IMDb, 0–100 for RT percentages. */
	scaleMax: z.number().positive(),
	votes: z.number().int().nonnegative().nullable().default(null),
	/** RT exposes critic and audience separately; IMDb does not. */
	audienceScore: z.number().min(0).max(10).nullable().default(null),
	asOf: IsoDateSchema.nullable().default(null)
});
export type Rating = z.infer<typeof RatingSchema>;

export const ReviewSchema = z.object({
	id: z.string(),
	titleId: z.string(),
	source: RatingSourceSchema,
	author: z.string(),
	headline: z.string().nullable().default(null),
	body: z.string(),
	score: z.number().nullable().default(null),
	publishedAt: IsoDateSchema,
	/** Marks fixture data so the UI can label it honestly during alpha. */
	isSample: z.boolean().default(false)
});
export type Review = z.infer<typeof ReviewSchema>;

/* -------------------------------------------------------------------------- */
/* Episodes                                                                    */
/* -------------------------------------------------------------------------- */

export const EpisodeSchema = z.object({
	id: z.string(),
	titleId: z.string(),
	seasonNumber: z.number().int().nonnegative(),
	episodeNumber: z.number().int().positive(),
	/** Absolute series-wide numbering, shown secondarily for long-running shows. */
	absoluteNumber: z.number().int().positive().nullable().default(null),
	name: z.string(),
	synopsis: z.string().nullable().default(null),
	runtimeMinutes: z.number().int().positive().nullable().default(null),
	airDate: IsoDateSchema.nullable().default(null),
	still: ImageRefSchema.nullable().default(null)
});
export type Episode = z.infer<typeof EpisodeSchema>;

export const SeasonSchema = z.object({
	number: z.number().int().nonnegative(),
	name: z.string().nullable().default(null),
	episodeCount: z.number().int().nonnegative(),
	airDate: IsoDateSchema.nullable().default(null)
});
export type Season = z.infer<typeof SeasonSchema>;

/* -------------------------------------------------------------------------- */
/* Titles                                                                      */
/* -------------------------------------------------------------------------- */

export const TitleSummarySchema = z.object({
	id: z.string(),
	slug: z.string(),
	type: ContentTypeSchema,
	name: z.string(),
	year: z.number().int().nullable().default(null),
	ageRating: z.string().nullable().default(null),
	runtimeMinutes: z.number().int().positive().nullable().default(null),
	genreIds: z.array(z.string()).default([]),
	studioId: z.string().nullable().default(null),
	/** Primary score 0–10 used for badges and sorting. */
	score: z.number().min(0).max(10).nullable().default(null),
	poster: ImageRefSchema.nullable().default(null),
	backdrop: ImageRefSchema.nullable().default(null),
	/** Progress fraction 0–1 for Continue Watching surfaces. */
	progress: z.number().min(0).max(1).nullable().default(null)
});
export type TitleSummary = z.infer<typeof TitleSummarySchema>;

export const TitleDetailSchema = TitleSummarySchema.extend({
	originalName: z.string().nullable().default(null),
	tagline: z.string().nullable().default(null),
	synopsis: z.string(),
	releaseDate: IsoDateSchema.nullable().default(null),
	countries: z.array(z.string()).default([]),
	languages: z.array(z.string()).default([]),
	subtitleLanguages: z.array(z.string()).default([]),
	status: z.enum(['released', 'airing', 'upcoming', 'ended']).nullable().default(null),
	seasonCount: z.number().int().nonnegative().nullable().default(null),
	episodeCount: z.number().int().nonnegative().nullable().default(null),
	awards: z.array(z.string()).default([]),
	ratings: z.array(RatingSchema).default([]),
	credits: z.array(CreditSchema).default([]),
	seasons: z.array(SeasonSchema).default([]),
	keywords: z.array(z.string()).default([])
});
export type TitleDetail = z.infer<typeof TitleDetailSchema>;

/* -------------------------------------------------------------------------- */
/* Live TV                                                                     */
/* -------------------------------------------------------------------------- */

export const ChannelSchema = z.object({
	id: z.string(),
	/** XMLTV identifier, e.g. `144` for JioTV or `ts840` for Tata Play. */
	tvgId: z.string(),
	name: z.string(),
	group: z.string(),
	language: z.string().nullable().default(null),
	logoUrl: z.string().nullable().default(null),
	/** EPG provider this channel's schedule comes from. */
	epgSourceId: z.string().nullable().default(null)
});
export type Channel = z.infer<typeof ChannelSchema>;

export const ProgrammeSchema = z.object({
	channelId: z.string(),
	title: z.string(),
	description: z.string().nullable().default(null),
	category: z.string().nullable().default(null),
	startsAt: IsoDateSchema,
	endsAt: IsoDateSchema,
	iconUrl: z.string().nullable().default(null),
	/** Catch-up/replay available where the provider exposes it. */
	catchUp: z.boolean().default(false)
});
export type Programme = z.infer<typeof ProgrammeSchema>;

export const ChannelScheduleSchema = z.object({
	channel: ChannelSchema,
	/** Local calendar day in the requested timezone, `YYYY-MM-DD`. */
	date: z.string(),
	programmes: z.array(ProgrammeSchema)
});
export type ChannelSchedule = z.infer<typeof ChannelScheduleSchema>;

/* -------------------------------------------------------------------------- */
/* Home composition                                                            */
/* -------------------------------------------------------------------------- */

export const RowDisplaySchema = z.enum(['poster', 'backdrop', 'continue', 'studio', 'genre']);
export type RowDisplay = z.infer<typeof RowDisplaySchema>;

export const HomeRowSchema = z.object({
	id: z.string(),
	title: z.string(),
	display: RowDisplaySchema,
	items: z.array(TitleSummarySchema).default([]),
	/** Only present for studio/genre rows. */
	href: z.string().nullable().default(null)
});
export type HomeRow = z.infer<typeof HomeRowSchema>;

export const HomeFeedSchema = z.object({
	hero: z.array(TitleDetailSchema).default([]),
	rows: z.array(HomeRowSchema).default([])
});
export type HomeFeed = z.infer<typeof HomeFeedSchema>;

/* -------------------------------------------------------------------------- */
/* Playback                                                                    */
/* -------------------------------------------------------------------------- */

export const PlaybackSessionSchema = z.object({
	id: z.string(),
	titleId: z.string(),
	episodeId: z.string().nullable().default(null),
	/** HLS manifest URL. Resolved by a provider the server owns. */
	manifestUrl: z.string().nullable(),
	/** Fallback embed player when no direct stream is available. */
	fallbackEmbedUrl: z.string().nullable().default(null),
	/** Seconds to resume from. */
	startPosition: z.number().nonnegative().default(0),
	duration: z.number().nonnegative().nullable().default(null),
	qualities: z.array(z.string()).default([]),
	audioTracks: z.array(z.object({ id: z.string(), label: z.string() })).default([]),
	textTracks: z.array(z.object({ id: z.string(), label: z.string(), lang: z.string() })).default([]),
	/** Side-loaded subtitle files from the provider (separate from HLS tracks). */
	subtitles: z
		.array(z.object({ url: z.string(), label: z.string(), lang: z.string() }))
		.default([]),
	/** Which upstream provider produced the stream, for diagnostics. */
	provider: z.string().nullable().default(null),
	expiresAt: IsoDateSchema
});
export type PlaybackSession = z.infer<typeof PlaybackSessionSchema>;

export const PlaybackProgressSchema = z.object({
	sessionId: z.string(),
	position: z.number().nonnegative(),
	duration: z.number().nonnegative(),
	state: z.enum(['playing', 'paused', 'ended'])
});
export type PlaybackProgress = z.infer<typeof PlaybackProgressSchema>;

/* -------------------------------------------------------------------------- */
/* Preferences                                                                 */
/* -------------------------------------------------------------------------- */

export const ThemeModeSchema = z.enum(['dark', 'light', 'system']);
export const AccentPresetSchema = z.enum(['amber', 'violet', 'lime', 'cyan', 'rose', 'coral', 'mono']);

export const PreferencesSchema = z.object({
	theme: ThemeModeSchema.default('dark'),
	accentPreset: AccentPresetSchema.default('amber'),
	accentCustom: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().default(null),
	autoplayNext: z.boolean().default(true),
	autoplayPreviews: z.boolean().default(false),
	subtitlesDefaultOff: z.boolean().default(true),
	subtitleLanguage: z.string().default('en'),
	preferredQuality: z.enum(['auto', '1080p', '720p', '480p']).default('auto'),
	ambientLighting: z.boolean().default(true),
	volume: z.number().min(0).max(1).default(1)
});
export type Preferences = z.infer<typeof PreferencesSchema>;

/* -------------------------------------------------------------------------- */
/* HTTP envelopes                                                              */
/* -------------------------------------------------------------------------- */

export const ApiErrorCodeSchema = z.enum([
	'BAD_REQUEST',
	'NOT_FOUND',
	'VALIDATION_FAILED',
	'UPSTREAM_UNAVAILABLE',
	'PLAYBACK_UNAVAILABLE',
	'RATE_LIMITED',
	'INTERNAL'
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorSchema = z.object({
	error: z.object({
		code: ApiErrorCodeSchema,
		message: z.string(),
		retryable: z.boolean().default(false),
		details: z.unknown().optional()
	})
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export function paginated<T extends z.ZodTypeAny>(item: T) {
	return z.object({
		items: z.array(item),
		nextCursor: z.string().nullable().default(null)
	});
}
