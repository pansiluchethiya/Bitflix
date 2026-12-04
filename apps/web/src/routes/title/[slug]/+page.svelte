<script lang="ts">
	import { Play, Plus, Check, ChevronDown, Star } from '@lucide/svelte';
	import { artworkDataUri } from '#lib/design/artwork';
	import Button from '#lib/components/ui/Button.svelte';
	import Row from '#lib/components/catalogue/Row.svelte';

	let { data } = $props();

	let inList = $state(false);
	const title = $derived(data.title);
	const seasons = $derived([...new Set(data.episodes.map((e) => e.seasonNumber))].sort((a, b) => a - b));
	let activeSeason = $state<number | null>(null);

	// Default to season 1 once data is present.
	$effect(() => {
		if (activeSeason === null && seasons.length > 0) activeSeason = seasons[0] ?? null;
	});

	const seasonEpisodes = $derived(
		activeSeason === null ? [] : data.episodes.filter((e) => e.seasonNumber === activeSeason)
	);

	const ratingLabels: Record<string, string> = {
		tmdb: 'Rating',
		imdb: 'IMDb',
		rotten_tomatoes: 'Tomatometer',
		bitflix: 'Bitflix'
	};

	const formatVotes = (n: number) =>
		n >= 1_000_000
			? `${(n / 1_000_000).toFixed(1)}M`
			: n >= 10_000
				? `${Math.round(n / 1000)}k`
				: n.toLocaleString();

	const actors = $derived(title.credits.filter((c: { role: string }) => c.role === 'actor').slice(0, 8));
	const directors = $derived(title.credits.filter((c: { role: string }) => c.role === 'director'));

	const runtime = $derived(
		title.runtimeMinutes
			? `${Math.floor(title.runtimeMinutes / 60)}h ${title.runtimeMinutes % 60}m`
			: null
	);
</script>

<svelte:head>
	<title>{title.name} — Bitflix</title>
	<meta name="description" content={title.synopsis} />
</svelte:head>

<!-- Backdrop hero -->
<section class="relative isolate h-[clamp(300px,46vh,460px)] w-full overflow-hidden">
	<div
		class="absolute inset-0 bg-cover bg-center"
		style:background-image={artworkDataUri({ seed: `${title.id}:backdrop`, ratio: 'backdrop', label: title.name })}
	>
		{#if title.backdrop?.url}
			<img src={title.backdrop.url} alt="" fetchpriority="high" class="size-full object-cover" />
		{/if}
	</div>
	<div
		class="absolute inset-0 bg-[linear-gradient(to_top,var(--hero-scrim-bottom)_2%,var(--hero-scrim-mid)_42%,transparent_82%)]"
	></div>
</section>

<div class="relative z-10 -mt-28 px-[var(--page-gutter)] pb-14 lg:px-10">
	<div class="flex gap-5 sm:gap-7">
		<!-- Poster -->
		<div
			class="hidden w-[136px] shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-cover bg-center ring-1 ring-hairline sm:block sm:w-[168px]"
			style:aspect-ratio="2 / 3"
			style:background-image={artworkDataUri({ seed: `${title.id}:poster`, ratio: 'poster', label: title.name })}
		>
			{#if title.poster?.url}
				<img src={title.poster.url} alt="{title.name} poster" class="size-full object-cover" />
			{/if}
		</div>

		<div class="min-w-0 flex-1">
			<div class="mb-2 flex flex-wrap items-center gap-2 text-[11.5px] text-secondary">
				<span class="rounded-sm bg-accent/15 px-1.5 py-0.5 font-semibold uppercase tracking-wider text-accent">
					{title.type === 'movie' ? 'Film' : title.type}
				</span>
				{#if title.year}<span class="tabular">{title.year}</span>{/if}
				{#if title.ageRating}<span class="rounded-sm border border-hairline px-1.5 py-0.5">{title.ageRating}</span>{/if}
				{#if runtime}<span class="tabular">{runtime}</span>{/if}
				{#if title.seasonCount}<span class="tabular">{title.seasonCount} seasons</span>{/if}
			</div>

			<h1 class="text-[clamp(2rem,5vw,3.4rem)] font-[650] leading-[1.02] tracking-[-0.03em]">
				{title.name}
			</h1>

			{#if title.tagline}
				<p class="mt-2 text-[14.5px] italic text-secondary">{title.tagline}</p>
			{/if}

			<!-- Ratings, labelled by source so nothing is misattributed -->
			<div class="mt-4 flex flex-wrap items-center gap-2">
				{#each title.ratings as rating (rating.source)}
					<span class="flex items-center gap-1.5 rounded-[8px] bg-raised px-2.5 py-1.5 ring-1 ring-hairline">
						{#if rating.source === 'rotten_tomatoes'}
							<span class="text-[12px] font-semibold tabular">{Math.round(rating.score * 10)}%</span>
							<span class="text-[10.5px] text-muted">{ratingLabels[rating.source]}</span>
						{:else}
							<Star size={12} class="text-warning" fill="currentColor" strokeWidth={0} />
							<span class="text-[12px] font-semibold tabular">{rating.score.toFixed(1)}</span>
							<span class="text-[10.5px] text-muted">{ratingLabels[rating.source] ?? rating.source}</span>
						{/if}
						{#if rating.votes}
							<span class="text-[10px] text-muted tabular">{formatVotes(rating.votes)}</span>
						{/if}
					</span>
					{#if rating.audienceScore !== null}
						<span class="flex items-center gap-1.5 rounded-[8px] bg-raised px-2.5 py-1.5 ring-1 ring-hairline">
							<span class="text-[12px] font-semibold tabular">{Math.round(rating.audienceScore * 10)}%</span>
							<span class="text-[10.5px] text-muted">Audience</span>
						</span>
					{/if}
				{/each}
			</div>

			<p class="mt-5 max-w-[62ch] text-[14px] leading-relaxed text-secondary">{title.synopsis}</p>

			<div class="mt-7 flex flex-wrap items-center gap-2.5">
				<Button size="lg" href="/watch/{title.id}">
					<Play size={16} fill="currentColor" strokeWidth={0} />
					Play
				</Button>
				<Button size="lg" variant="secondary" onclick={() => (inList = !inList)}>
					{#if inList}<Check size={15} />{:else}<Plus size={15} />{/if}
					{inList ? 'In My List' : 'My List'}
				</Button>
			</div>

			<dl class="mt-5 grid grid-cols-1 gap-x-8 gap-y-2.5 text-[12.5px] sm:grid-cols-2 lg:max-w-2xl">
				<div class="flex gap-2">
					<dt class="w-24 shrink-0 text-muted">Genres</dt>
					<dd class="text-secondary">
						{title.genreIds.map((id: string) => data.genreNames[id] ?? id).join(', ')}
					</dd>
				</div>
				{#if data.studioName}
					<div class="flex gap-2">
						<dt class="w-24 shrink-0 text-muted">Studio</dt>
						<dd class="text-secondary">{data.studioName}</dd>
					</div>
				{/if}
				{#if directors.length}
					<div class="flex gap-2">
						<dt class="w-24 shrink-0 text-muted">Director</dt>
						<dd class="text-secondary">{directors.map((d: { name: string }) => d.name).join(', ')}</dd>
					</div>
				{/if}
				{#if title.countries.length}
					<div class="flex gap-2">
						<dt class="w-24 shrink-0 text-muted">Country</dt>
						<dd class="text-secondary">{title.countries.join(', ')}</dd>
					</div>
				{/if}
				{#if title.languages.length}
					<div class="flex gap-2">
						<dt class="w-24 shrink-0 text-muted">Audio</dt>
						<dd class="text-secondary">{title.languages.join(', ')}</dd>
					</div>
				{/if}
				{#if title.subtitleLanguages.length}
					<div class="flex gap-2">
						<dt class="w-24 shrink-0 text-muted">Subtitles</dt>
						<dd class="text-secondary">{title.subtitleLanguages.join(', ')}</dd>
					</div>
				{/if}
			</dl>
		</div>
	</div>

	<!-- Cast -->
	{#if actors.length > 0}
		<section class="mt-10">
			<h2 class="mb-3 text-[15px] font-semibold">Cast</h2>
			<div class="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
				{#each actors as actor (actor.personId)}
					<div class="w-[92px] shrink-0">
						<div
							class="mb-1.5 aspect-square overflow-hidden rounded-full bg-cover bg-center ring-1 ring-hairline"
							style:background-image={artworkDataUri({ seed: `${actor.personId}:face`, ratio: 'still', muted: true, label: actor.name })}
						>
							{#if actor.photo?.url}
								<img
									src={actor.photo.url}
									alt=""
									loading="lazy"
									decoding="async"
									class="size-full object-cover"
								/>
							{/if}
						</div>
						<p class="truncate text-center text-[11.5px] font-medium">{actor.name}</p>
						{#if actor.character}
							<p class="truncate text-center text-[10.5px] text-muted">{actor.character}</p>
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Episodes -->
	{#if seasons.length > 0}
		<section class="mt-10">
			<div class="mb-3 flex items-center justify-between">
				<h2 class="text-[15px] font-semibold">Episodes</h2>
				{#if seasons.length > 1}
					<div class="relative">
						<select
							bind:value={activeSeason}
							class="appearance-none rounded-pill border border-hairline bg-raised py-1.5 pl-3 pr-8 text-[12px] text-secondary focus-visible:outline-2 focus-visible:outline-accent"
						>
							{#each seasons as season (season)}
								<option value={season}>Season {season}</option>
							{/each}
						</select>
						<ChevronDown size={13} class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
					</div>
				{/if}
			</div>

			<div class="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-[var(--radius-md)] ring-1 ring-hairline">
				{#each seasonEpisodes as episode (episode.id)}
					<a
						href="/watch/{title.id}?ep={episode.id}"
						class="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-[color-mix(in_oklch,var(--text-primary)_5%,transparent)]"
					>
						<span class="w-6 shrink-0 text-center text-[11.5px] text-muted tabular">{episode.episodeNumber}</span>
						<span
							class="hidden aspect-video w-[86px] shrink-0 overflow-hidden rounded-[5px] bg-cover bg-center sm:block"
							style:background-image={artworkDataUri({ seed: `${episode.id}:still`, ratio: 'still', muted: true, label: episode.name })}
						>
							{#if episode.still?.url}
								<img
									src={episode.still.url}
									alt=""
									loading="lazy"
									decoding="async"
									class="size-full object-cover"
								/>
							{/if}
						</span>
						<span class="min-w-0 flex-1">
							<span class="block truncate text-[13px] font-medium">{episode.name}</span>
							{#if episode.synopsis}
								<span class="mt-0.5 line-clamp-1 block text-[11.5px] text-muted">{episode.synopsis}</span>
							{/if}
						</span>
						{#if episode.runtimeMinutes}
							<span class="shrink-0 text-[11px] text-muted tabular">{episode.runtimeMinutes}m</span>
						{/if}
						<Play size={13} class="shrink-0 text-muted" />
					</a>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Reviews -->
	{#if data.reviews.length > 0}
		<section class="mt-10">
			<h2 class="mb-3 text-[15px] font-semibold">Reviews</h2>
			<div class="grid gap-3 sm:grid-cols-2">
				{#each data.reviews as review (review.id)}
					<article class="rounded-[var(--radius-md)] border border-hairline p-3.5">
						<div class="mb-1.5 flex items-center gap-2">
							<span class="rounded-sm bg-[color-mix(in_oklch,var(--text-primary)_10%,transparent)] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-secondary">
								{ratingLabels[review.source] ?? review.source}
							</span>
							<span class="text-[11.5px] text-muted">{review.author}</span>
							{#if review.score}
								<span class="ml-auto text-[11.5px] font-semibold text-warning tabular">{review.score.toFixed(1)}</span>
							{/if}
						</div>
						{#if review.headline}
							<p class="mb-1 text-[12.5px] font-medium">{review.headline}</p>
						{/if}
						<p class="line-clamp-3 text-[12px] leading-relaxed text-secondary">{review.body}</p>
					</article>
				{/each}
			</div>
		</section>
	{/if}
</div>

{#if data.related.length > 0}
	<div class="pb-10">
		<Row title="More like this" items={data.related} />
	</div>
{/if}
