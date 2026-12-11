<script lang="ts">
	import { Play, Plus, Check, Star, ArrowLeft } from '@lucide/svelte';
	import { artworkDataUri } from '#lib/design/artwork';
	import { logoSrc } from '#lib/services/logo';
	import { warmPlayback } from '#lib/services/playback';

	let { data } = $props();
	const title = $derived(data.detail);

	let inList = $state(false);
	const tmdbId = $derived(title ? (title.id.split(':')[1] ?? title.id) : '');
	const watchHref = $derived(
		title ? `/watch/tmdb-${title.mediaType}-${tmdbId}` : '/'
	);
	const runtime = $derived(
		title?.runtimeMinutes
			? `${Math.floor(title.runtimeMinutes / 60)}h ${title.runtimeMinutes % 60}m`
			: null
	);

	function warm() {
		if (!title) return;
		warmPlayback({ tmdbId, mediaType: title.mediaType, titleId: `tmdb-${title.mediaType}-${tmdbId}` });
	}
</script>

<svelte:head>
	<title>{title?.name ?? 'Title'} — Bitflix</title>
</svelte:head>

{#if data.unavailable || !title}
	<section class="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
		<h1 class="text-2xl font-semibold">Title unavailable</h1>
		<p class="max-w-sm text-sm text-secondary">This title is unavailable right now.</p>
		<a href="/" class="mt-2 text-sm font-medium text-accent">Back to home</a>
	</section>
{:else}
	<section class="relative isolate h-[clamp(300px,48vh,480px)] w-full overflow-hidden">
		<div
			class="absolute inset-0 bg-cover bg-center"
			style:background-image={artworkDataUri({ seed: title.id, ratio: 'backdrop', label: title.name })}
		>
			{#if title.backdrop?.url}
				<img src={title.backdrop.url} alt="" fetchpriority="high" class="size-full object-cover" />
			{/if}
		</div>
		<div
			class="pointer-events-none absolute inset-0
				bg-[linear-gradient(to_top,var(--hero-scrim-bottom)_2%,var(--hero-scrim-mid)_46%,transparent_84%)]"
		></div>
		<div
			class="pointer-events-none absolute inset-0
				bg-[linear-gradient(to_right,var(--hero-scrim-left)_0%,transparent_72%)]"
		></div>

		<a
			href="/"
			class="absolute left-4 top-4 z-10 flex items-center gap-1.5 rounded-pill bg-[color-mix(in_oklch,var(--hero-text)_14%,transparent)] px-3 py-1.5
				text-[12px] font-medium text-[color:var(--hero-text)] backdrop-blur transition hover:bg-[color-mix(in_oklch,var(--hero-text)_24%,transparent)]"
		>
			<ArrowLeft size={14} />
			Back
		</a>
	</section>

	<div class="relative z-10 -mt-24 px-[var(--page-gutter)] pb-16 lg:px-10">
		<div class="flex gap-5 sm:gap-7">
			<div
				class="hidden w-[136px] shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-raised ring-1 ring-hairline sm:block sm:w-[168px]"
				style:aspect-ratio="2 / 3"
				style:background-image={artworkDataUri({ seed: title.id, ratio: 'poster', label: title.name })}
			>
				{#if title.poster?.url}
					<img src={title.poster.url} alt="{title.name} poster" class="size-full object-cover" />
				{/if}
			</div>

			<div class="min-w-0 flex-1">
				<div class="mb-2 flex flex-wrap items-center gap-2 text-[11.5px] text-[color:var(--hero-text-muted)]">
					<span class="rounded-sm bg-accent/20 px-1.5 py-0.5 font-semibold uppercase tracking-wider text-accent">
						{title.mediaType === 'tv' ? 'Series' : 'Film'}
					</span>
					{#if title.year}<span class="tabular">{title.year}</span>{/if}
					{#if runtime}<span class="tabular">{runtime}</span>{/if}
					{#if title.status}<span>{title.status}</span>{/if}
				</div>

				<h1 class="text-[clamp(2rem,5vw,3.4rem)] font-[650] leading-[1.02] tracking-[-0.03em] text-[color:var(--hero-text)]">
					{title.name}
				</h1>

				{#if title.tagline}
					<p class="mt-2 text-[14.5px] italic text-[color:var(--hero-text-muted)]">{title.tagline}</p>
				{/if}

				<div class="mt-4 flex flex-wrap items-center gap-2">
					{#if title.score !== null}
						<span class="flex items-center gap-1.5 rounded-[8px] bg-[var(--hero-chip)] px-2.5 py-1.5 ring-1 ring-[color-mix(in_oklch,var(--hero-text)_18%,transparent)]">
							<Star size={12} class="text-warning" fill="currentColor" strokeWidth={0} />
							<span class="text-[12px] font-semibold text-[color:var(--hero-text)] tabular">{title.score.toFixed(1)}</span>
							<span class="text-[10.5px] text-[color:var(--hero-text-muted)]">Rating</span>
						</span>
					{/if}
					{#each title.genres as genre (genre)}
						<span class="rounded-[8px] bg-[var(--hero-chip)] px-2.5 py-1.5 text-[11px] text-[color:var(--hero-text-muted)] ring-1 ring-[color-mix(in_oklch,var(--hero-text)_18%,transparent)]">
							{genre}
						</span>
					{/each}
				</div>

				<p class="mt-5 max-w-[62ch] text-[14px] leading-relaxed text-[color:var(--hero-text-muted)]">{title.overview}</p>

				<div class="mt-7 flex flex-wrap items-center gap-2.5">
					<a
						href={watchHref}
						onpointerenter={warm}
						onfocus={warm}
						onclick={warm}
						class="inline-flex h-12 items-center justify-center gap-2 rounded-pill bg-accent px-6
							text-[15px] font-medium text-on-accent transition-colors hover:bg-accent-hover"
					>
						<Play size={16} fill="currentColor" strokeWidth={0} />
						Play
					</a>
					{#if title.trailerUrl}
						<a
							href={title.trailerUrl}
							target="_blank"
							rel="noreferrer"
							class="inline-flex h-12 items-center justify-center gap-2 rounded-pill bg-[var(--hero-chip)] px-6
								text-[15px] font-medium text-[color:var(--hero-text)] backdrop-blur-sm transition-colors hover:bg-[color-mix(in_oklch,var(--hero-text)_16%,transparent)]"
						>
							<Play size={16} fill="currentColor" strokeWidth={0} />
							Watch trailer
						</a>
					{/if}
					<button
						type="button"
						class="inline-flex h-12 items-center justify-center gap-2 rounded-pill bg-[var(--hero-chip)] px-6
							text-[15px] font-medium text-[color:var(--hero-text)] backdrop-blur-sm transition-colors hover:bg-[color-mix(in_oklch,var(--hero-text)_16%,transparent)]"
						onclick={() => (inList = !inList)}
					>
						{#if inList}<Check size={15} />{:else}<Plus size={15} />{/if}
						{inList ? 'In My List' : 'My List'}
					</button>
				</div>

				{#if title.providers.length > 0}
					<div class="mt-7">
						<h2 class="mb-2.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-[color:var(--hero-text-muted)]">
							Streaming on
						</h2>
						<div class="flex flex-wrap gap-2">
							{#each title.providers as provider (provider.id)}
								<a
									href="/provider/{provider.id}"
									class="flex items-center gap-2 rounded-[10px] bg-[var(--hero-chip)] py-1.5 pl-1.5 pr-3
										ring-1 ring-[color-mix(in_oklch,var(--hero-text)_18%,transparent)] transition-colors hover:bg-[color-mix(in_oklch,var(--hero-text)_14%,transparent)]"
								>
									<span class="grid size-7 place-items-center rounded-[6px] bg-transparent p-1">
										{#if provider.logoUrl}
											<img src={logoSrc(provider.logoUrl) ?? undefined} alt="" class="provider-logo max-h-5 max-w-5 object-contain" />
										{/if}
									</span>
									<span class="text-[12px] text-[color:var(--hero-chip-text)]">{provider.name}</span>
								</a>
							{/each}
						</div>
					</div>
				{/if}
			</div>
		</div>

		{#if title.credits.length > 0}
			<section class="mt-10">
				<h2 class="mb-3 text-[15px] font-semibold">Cast</h2>
				<div class="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
					{#each title.credits as person (person.name + (person.character ?? ''))}
						<div class="w-[92px] shrink-0">
							<div
								class="mb-1.5 aspect-square overflow-hidden rounded-full bg-raised bg-cover bg-center ring-1 ring-hairline"
								style:background-image={artworkDataUri({
									seed: person.name,
									ratio: 'still',
									muted: true,
									label: person.name
								})}
							>
								{#if person.photo?.url}
									<img
										src={person.photo.url}
										alt=""
										loading="lazy"
										decoding="async"
										class="size-full object-cover"
									/>
								{/if}
							</div>
							<p class="truncate text-center text-[11.5px] font-medium">{person.name}</p>
							{#if person.character}
								<p class="truncate text-center text-[10.5px] text-muted">{person.character}</p>
							{/if}
						</div>
					{/each}
				</div>
			</section>
		{/if}

		<p class="mt-10 text-[11px] text-muted">
			Updated daily. Availability varies by region.
		</p>
	</div>
{/if}