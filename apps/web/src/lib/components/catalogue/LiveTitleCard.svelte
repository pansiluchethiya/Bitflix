<script lang="ts">
	import { Plus, Check, Info } from '@lucide/svelte';
	import type { LiveTitle } from '@bitflix/shared';
	import { artworkDataUri } from '#lib/design/artwork';

	let { title, ratio = 'poster' }: { title: LiveTitle; ratio?: 'poster' | 'backdrop' } = $props();

	let inList = $state(false);
	let loaded = $state(false);
	const art = $derived(artworkDataUri({ seed: title.id, ratio, label: title.name }));
	const artUrl = $derived(ratio === 'poster' ? title.poster?.url ?? null : title.backdrop?.url ?? null);
	const score = $derived(title.score === null ? null : title.score.toFixed(1));
</script>

<article
	class="group relative shrink-0 isolate select-none
		{ratio === 'poster' ? 'w-[148px] sm:w-[168px] lg:w-[184px]' : 'w-[268px] sm:w-[300px]'}"
>
	<a
		href="/discover/{title.mediaType}/{title.tmdbId}"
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

			<div
				class="pointer-events-none absolute inset-0 flex flex-col justify-end
					bg-gradient-to-t from-black/90 via-black/40 to-transparent
					opacity-0 transition-opacity duration-200 group-hover:opacity-100
					group-focus-within:opacity-100"
			>
				<div class="pointer-events-auto flex items-center gap-1.5 p-2">
					<span
						class="grid size-8 place-items-center rounded-full bg-white text-black"
						aria-hidden="true"
					>
						<Info size={14} />
					</span>
					<button
						type="button"
						class="grid size-8 place-items-center rounded-full border border-white/40 text-white
							backdrop-blur-sm transition-transform duration-150 hover:scale-105 active:scale-95"
						aria-label={inList ? 'Remove from My List' : 'Add to My List'}
						aria-pressed={inList}
						onclick={(event) => {
							event.preventDefault();
							inList = !inList;
						}}
					>
						{#if inList}<Check size={14} />{:else}<Plus size={14} />{/if}
					</button>
					<span class="ml-auto text-[10.5px] font-medium uppercase tracking-wider text-white/70">
						{title.mediaType === 'tv' ? 'Series' : 'Film'}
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

	<div class="mt-2 px-0.5">
		<p class="truncate text-[13px] font-medium leading-snug text-primary">{title.name}</p>
		<p class="mt-0.5 truncate text-[11px] text-muted tabular">
			{title.year ?? ''}{title.mediaType === 'tv' ? ' · Series' : ''}
		</p>
	</div>
</article>