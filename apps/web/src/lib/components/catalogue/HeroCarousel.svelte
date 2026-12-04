<script lang="ts">
	import { Play, Plus, Check, Info, ChevronLeft, ChevronRight } from '@lucide/svelte';
	import type { TitleDetail } from '@bitflix/shared';
	import { artworkDataUri } from '#lib/design/artwork';
	import Button from '#lib/components/ui/Button.svelte';

	/** Hold, then dissolve. Interview Q20/Q33: 7s hold + 5s transition. */
	const HOLD_MS = 7000;
	const TRANSITION_MS = 5000;

	let { slides }: { slides: TitleDetail[] } = $props();

	let index = $state(0);
	let paused = $state(false);
	let timer: ReturnType<typeof setInterval> | null = null;
	let inList = $state(false);
	let loaded = $state<Record<string, boolean>>({});

	const current = $derived(slides[index]);

	function start() {
		stop();
		if (slides.length < 2) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		timer = setInterval(() => {
			if (!paused) index = (index + 1) % slides.length;
		}, HOLD_MS + TRANSITION_MS);
	}

	function stop() {
		if (timer) clearInterval(timer);
		timer = null;
	}

	$effect(() => {
		start();
		return stop;
	});
</script>

{#if current}
	<section
		class="relative isolate h-[clamp(380px,62vh,620px)] w-full overflow-hidden"
		onmouseenter={() => (paused = true)}
		onmouseleave={() => (paused = false)}
		onfocusin={() => (paused = true)}
		onfocusout={() => (paused = false)}
		aria-roledescription="carousel"
		aria-label="Featured titles"
	>
		<!-- Slides are stacked; the 5s crossfade is the transition itself -->
		{#each slides as slide, i (slide.id)}
			<div
				class="absolute inset-0 transition-opacity ease-[var(--ease-in-out)]"
				style:transition-duration="{TRANSITION_MS}ms"
				style:opacity={i === index ? 1 : 0}
				aria-hidden={i !== index}
			>
				<div
					class="absolute inset-0 scale-[1.03] bg-cover bg-center"
					style:background-image={artworkDataUri({ seed: `${slide.id}:backdrop`, ratio: 'backdrop', label: slide.name })}
				>
					{#if slide.backdrop?.url}
						<div
							class="pointer-events-none absolute inset-0 shimmer transition-opacity duration-500
								{loaded[slide.id] ? 'opacity-0' : 'opacity-100'}"
						></div>
						<img
							src={slide.backdrop.url}
							alt=""
							loading={i === 0 ? 'eager' : 'lazy'}
							fetchpriority={i === 0 ? 'high' : 'auto'}
							decoding="async"
							class="size-full object-cover"
							onload={() => (loaded[slide.id] = true)}
							onerror={() => (loaded[slide.id] = true)}
						/>
					{/if}
				</div>
			</div>
		{/each}

		<!-- Theme-aware scrim: heavy and cinematic on dark, a soft canvas veil on
		     light so the artwork still reads through. -->
		<div
			class="pointer-events-none absolute inset-0
				bg-[linear-gradient(to_top,var(--hero-scrim-bottom)_2%,var(--hero-scrim-mid)_38%,transparent_76%)]"
		></div>
		<div
			class="pointer-events-none absolute inset-0
				bg-[linear-gradient(to_right,var(--hero-scrim-left)_0%,transparent_72%)]"
		></div>

		<div
			class="relative flex h-full flex-col justify-end gap-4 px-[var(--page-gutter)] pb-10 sm:pb-14 lg:max-w-[62%] lg:pl-10"
		>
			<div class="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[color:var(--hero-text-muted)]">
				<span class="rounded-sm bg-accent/20 px-1.5 py-0.5 font-semibold text-accent">
					{current.type === 'movie' ? 'Film' : current.type}
				</span>
				{#if current.seasonCount}
					<span>{current.seasonCount} season{current.seasonCount > 1 ? 's' : ''}</span>
				{/if}
				{#if current.year}<span class="tabular">{current.year}</span>{/if}
				{#if current.ageRating}<span>{current.ageRating}</span>{/if}
				{#if current.runtimeMinutes}
					<span class="tabular">{Math.floor(current.runtimeMinutes / 60)}h {current.runtimeMinutes % 60}m</span>
				{/if}
			</div>

			<h1
				class="max-w-[16ch] text-[clamp(2.2rem,6vw,4.2rem)] font-[650] leading-[0.95]
					tracking-[-0.03em] text-[color:var(--hero-text)] [text-wrap:balance]"
			>
				{current.name}
			</h1>

			{#if current.tagline}
				<p class="max-w-[46ch] text-[15px] italic text-[color:var(--hero-text-muted)]">{current.tagline}</p>
			{/if}

			<p class="line-clamp-3 max-w-[52ch] text-[14px] leading-relaxed text-[color:var(--hero-text-muted)]">
				{current.synopsis}
			</p>

			<div class="mt-1 flex flex-wrap items-center gap-2.5">
				<Button size="lg" href="/watch/{current.id}">
					<Play size={17} fill="currentColor" strokeWidth={0} />
					Play
				</Button>
				<Button
					size="lg"
					variant="secondary"
					class="bg-[var(--hero-chip)] text-[color:var(--hero-text)] hover:bg-[color-mix(in_oklch,var(--hero-text)_14%,transparent)]"
					onclick={() => (inList = !inList)}
				>
					{#if inList}<Check size={16} />{:else}<Plus size={16} />{/if}
					{inList ? 'In My List' : 'My List'}
				</Button>
				<Button
					size="lg"
					variant="ghost"
					class="text-[color:var(--hero-text-muted)] hover:bg-[var(--hero-chip)] hover:text-[color:var(--hero-text)]"
					href="/title/{current.slug}"
				>
					<Info size={16} />
					More info
				</Button>
			</div>
		</div>

		{#if slides.length > 1}
			<button
				type="button"
				class="absolute left-3 top-1/2 z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full
					bg-[color-mix(in_oklch,var(--hero-text)_16%,transparent)] text-[color:var(--hero-text)]
					backdrop-blur-md transition hover:bg-[color-mix(in_oklch,var(--hero-text)_26%,transparent)]
					active:scale-95 md:grid"
				aria-label="Previous featured title"
				onclick={() => (index = (index - 1 + slides.length) % slides.length)}
			>
				<ChevronLeft size={20} />
			</button>
			<button
				type="button"
				class="absolute right-3 top-1/2 z-20 hidden size-10 -translate-y-1/2 place-items-center rounded-full
					bg-[color-mix(in_oklch,var(--hero-text)_16%,transparent)] text-[color:var(--hero-text)]
					backdrop-blur-md transition hover:bg-[color-mix(in_oklch,var(--hero-text)_26%,transparent)]
					active:scale-95 md:grid"
				aria-label="Next featured title"
				onclick={() => (index = (index + 1) % slides.length)}
			>
				<ChevronRight size={20} />
			</button>
		{/if}

		{#if slides.length > 1}
			<div class="absolute bottom-4 right-5 flex items-center gap-1.5">
				{#each slides as slide, i (slide.id)}
					<button
						type="button"
						class="h-1.5 rounded-pill transition-all duration-200
							{ i === index ? 'w-6 bg-accent' : 'w-1.5 bg-white/30 hover:bg-white/50' }"
						aria-label="Show {slide.name}"
						aria-current={i === index}
						onclick={() => (index = i)}
					></button>
				{/each}
			</div>
		{/if}
	</section>
{/if}
