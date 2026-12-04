<script lang="ts">
	import { Play, Plus, Check, ChevronDown } from '@lucide/svelte';
	import type { TitleSummary } from '@bitflix/shared';
	import { artworkDataUri } from '#lib/design/artwork';

	let {
		title,
		ratio = 'poster',
		showMeta = true
	}: {
		title: TitleSummary;
		ratio?: 'poster' | 'backdrop';
		showMeta?: boolean;
	} = $props();

	let inList = $state(false);
	let loaded = $state(false);

	// Real TMDB artwork when present; generated art is the offline fallback.
	const art = $derived(artworkDataUri({ seed: `${title.id}:${ratio}`, ratio, label: title.name }));
	const artUrl = $derived(ratio === 'poster' ? title.poster?.url ?? null : title.backdrop?.url ?? null);

	const score = $derived(title.score === null ? null : title.score.toFixed(1));
</script>

<article
	class="group relative shrink-0 isolate select-none
		{ratio === 'poster' ? 'w-[148px] sm:w-[168px] lg:w-[184px]' : 'w-[268px] sm:w-[300px]'}"
>
	<a
		href="/title/{title.slug}"
		class="block overflow-hidden rounded-[var(--radius-sm)] bg-raised
			ring-1 ring-hairline transition-transform duration-200 ease-[var(--ease-out)]
			focus-visible:ring-2 focus-visible:ring-accent group-hover:z-10
			group-hover:scale-[1.04] group-hover:shadow-[0_24px_48px_-20px_rgb(0_0_0/0.9)]"
		aria-label={title.name}
	>
		<div
			class="relative {ratio === 'poster' ? 'aspect-[2/3]' : 'aspect-video'} bg-raised"
			style:background-image={art}
			style:background-size="cover"
			style:background-position="center"
		>
			{#if artUrl}
				<div
					class="pointer-events-none absolute inset-0 shimmer transition-opacity duration-500
						{loaded ? 'opacity-0' : 'opacity-100'}"
				></div>
				<img
					src={artUrl}
					alt=""
					loading="lazy"
					decoding="async"
					class="absolute inset-0 size-full object-cover"
					onload={() => (loaded = true)}
					onerror={() => (loaded = true)}
				/>
			{/if}
			<!-- Hover gradient overlay: title, year, and quick actions -->
			<div
				class="pointer-events-none absolute inset-0 flex flex-col justify-end
					bg-gradient-to-t from-black/90 via-black/40 to-transparent
					opacity-0 transition-opacity duration-200 group-hover:opacity-100
					group-focus-within:opacity-100"
			>
				<div class="pointer-events-auto flex items-center gap-1.5 p-2">
					<button
						type="button"
						class="grid size-8 place-items-center rounded-full bg-white text-black
							transition-transform duration-150 hover:scale-105 active:scale-95"
						aria-label="Play {title.name}"
					>
						<Play size={14} fill="currentColor" strokeWidth={0} />
					</button>
					<button
						type="button"
						class="grid size-8 place-items-center rounded-full border border-white/40 text-white
							backdrop-blur-sm transition-transform duration-150 hover:scale-105 active:scale-95"
						aria-label={inList ? 'Remove from My List' : 'Add to My List'}
						aria-pressed={inList}
						onclick={(e) => {
							e.preventDefault();
							inList = !inList;
						}}
					>
						{#if inList}<Check size={14} />{:else}<Plus size={14} />{/if}
					</button>
					<span class="ml-auto">
						<ChevronDown size={15} class="text-white/80" />
					</span>
				</div>
			</div>

			{#if score}
				<span
					class="absolute right-1.5 top-1.5 rounded-full bg-black/55 px-1.5 py-0.5
						text-[10px] font-semibold text-white/90 backdrop-blur-sm tabular"
				>
					{score}
				</span>
			{/if}
		</div>
	</a>

	{#if showMeta}
		<div class="mt-2 px-0.5">
			<p class="truncate text-[13px] font-medium leading-snug text-primary">{title.name}</p>
			<p class="mt-0.5 truncate text-[11px] text-muted tabular">
				{title.year ?? ''}{title.ageRating ? ` · ${title.ageRating}` : ''}
			</p>
		</div>
	{/if}
</article>
