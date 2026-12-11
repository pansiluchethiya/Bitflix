<script lang="ts">
	import {
		Play,
		Pause,
		Info,
		Star,
		Heart,
		Check,
		ChevronLeft,
		ChevronRight
	} from '@lucide/svelte';
	import type { TitleDetail } from '@bitflix/shared';
	import { artworkDataUri } from '#lib/design/artwork';

	/** Hold, then dissolve. 7s hold + 5s transition. */
	const HOLD_MS = 7000;
	const TRANSITION_MS = 5000;
	const CYCLE_MS = HOLD_MS + TRANSITION_MS;

	let { slides }: { slides: TitleDetail[] } = $props();

	let index = $state(0);
	let hovered = $state(false);
	let userPaused = $state(false);
	let timer: ReturnType<typeof setInterval> | null = null;
	let inList = $state(false);
	let loaded = $state<Record<string, boolean>>({});

	const current = $derived(slides[index]);
	const paused = $derived(hovered || userPaused);
	const score = $derived(current?.score == null ? null : current.score.toFixed(1));

	function start() {
		stop();
		if (slides.length < 2) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		timer = setInterval(() => {
			if (!paused) index = (index + 1) % slides.length;
		}, CYCLE_MS);
	}

	function stop() {
		if (timer) clearInterval(timer);
		timer = null;
	}

	function goTo(next: number) {
		index = (next + slides.length) % slides.length;
		start();
	}

	$effect(() => {
		slides.length;
		start();
		return stop;
	});
</script>

{#if current}
	<section
		class="relative isolate h-[86svh] min-h-[520px] w-full overflow-hidden bg-canvas
			sm:h-[87vh] md:h-[88vh] lg:h-[90vh] lg:max-h-[1080px]"
		onmouseenter={() => (hovered = true)}
		onmouseleave={() => (hovered = false)}
		onfocusin={() => (hovered = true)}
		onfocusout={() => (hovered = false)}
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
					class="absolute inset-0 scale-[1.04] bg-cover bg-center"
					style:background-image={artworkDataUri({ seed: `${slide.id}:backdrop`, ratio: 'backdrop', label: slide.name })}
				>
					{#if slide.backdrop?.url}
						<div
							class="shimmer pointer-events-none absolute inset-0 transition-opacity duration-500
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

		<!-- Theme-aware scrims: cinematic on dark, a soft canvas veil on light. -->
		<div
			class="pointer-events-none absolute inset-0
				bg-[linear-gradient(to_top,var(--hero-scrim-bottom)_4%,var(--hero-scrim-mid)_42%,transparent_82%)]"
		></div>
		<div
			class="pointer-events-none absolute inset-0
				bg-[linear-gradient(to_right,var(--hero-scrim-left)_0%,transparent_74%)]"
		></div>

		<div
			class="relative flex h-full flex-col justify-end px-[var(--page-gutter)] pb-[150px] sm:pb-[164px] lg:px-10"
		>
			<div class="max-w-[620px]">
				<div
					class="mb-3.5 flex items-center gap-2.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[color:var(--hero-text)]"
				>
					<span class="h-px w-7 bg-accent"></span>
					<span>{current.type === 'movie' ? 'Movie' : 'TV Series'}</span>
				</div>

				<h1
					class="max-w-[20ch] text-[clamp(2.4rem,6.6vw,5.2rem)] font-bold leading-[0.94]
						tracking-[-0.045em] text-[color:var(--hero-text)] [text-wrap:balance]"
				>
					{current.name}
				</h1>

				<div class="mt-4 flex items-center gap-3 text-[13px] text-[color:var(--hero-text-muted)]">
					{#if score}
						<span class="flex items-center gap-1 font-semibold text-[color:var(--hero-text)]">
							<Star size={12} fill="currentColor" strokeWidth={0} class="text-[#f5c518]" />
							{score}
						</span>
					{/if}
					{#if current.year}<span class="tabular">{current.year}</span>{/if}
					{#if current.ageRating}<span>{current.ageRating}</span>{/if}
				</div>

				<p
					class="mt-3 line-clamp-3 max-w-[54ch] text-[13.5px] leading-relaxed text-[color:var(--hero-text-muted)]"
				>
					{current.synopsis}
				</p>

				<div class="mt-5 flex flex-wrap items-center gap-2.5">
					<a
						href="/watch/{current.id}"
						class="inline-flex h-11 items-center gap-2 rounded-full bg-[color:var(--hero-text)] px-6
							text-[13.5px] font-semibold text-[color:var(--surface-canvas)]
							transition-opacity duration-200 hover:opacity-85 active:scale-[0.99]"
					>
						<Play size={15} fill="currentColor" strokeWidth={0} />
						Play
					</a>

					<a
						href="/title/{current.slug}"
						class="inline-flex h-11 items-center gap-2 rounded-full border
							border-[color-mix(in_oklch,var(--hero-text)_22%,transparent)] bg-[var(--hero-chip)]
							px-5 text-[13.5px] font-medium text-[color:var(--hero-text)] backdrop-blur-md
							transition-colors duration-200
							hover:bg-[color-mix(in_oklch,var(--hero-text)_18%,transparent)]"
					>
						<Info size={15} />
						Details
					</a>

					<button
						type="button"
						class="grid size-11 place-items-center rounded-full border
							border-[color-mix(in_oklch,var(--hero-text)_22%,transparent)] bg-[var(--hero-chip)]
							text-[color:var(--hero-text)] backdrop-blur-md transition-colors duration-200
							hover:bg-[color-mix(in_oklch,var(--hero-text)_18%,transparent)] active:scale-95"
						aria-label={inList ? 'Remove {current.name} from My List' : 'Add {current.name} to My List'}
						aria-pressed={inList}
						onclick={() => (inList = !inList)}
					>
						{#if inList}
							<Check size={17} />
						{:else}
							<Heart size={17} />
						{/if}
					</button>
				</div>

				<p class="mt-4 text-[11px] font-medium tracking-[0.02em] text-[color:var(--hero-text-muted)]">
					Cinema, engineered.
				</p>
			</div>
		</div>

		{#if slides.length > 1}
			<div
				class="absolute inset-x-0 bottom-[78px] z-20 flex items-center gap-2.5 px-[var(--page-gutter)] sm:bottom-[92px] lg:px-10"
			>
				<div class="flex min-w-0 flex-1 items-center gap-1.5">
					{#each slides as slide, i (slide.id)}
						<button
							type="button"
							class="group relative h-[3px] flex-1 overflow-hidden rounded-full
								bg-[color-mix(in_oklch,var(--hero-text)_24%,transparent)]"
							aria-label="Show {slide.name}"
							aria-current={i === index}
							onclick={() => goTo(i)}
						>
							{#if i < index}
								<span
									class="absolute inset-0 rounded-full
										bg-[color-mix(in_oklch,var(--hero-text)_82%,transparent)]"
								></span>
							{:else if i === index}
								{#key index}
									<span
										class="hero-fill absolute inset-0 origin-left rounded-full
											bg-[color-mix(in_oklch,var(--hero-text)_92%,transparent)]"
										style:animation-duration="{CYCLE_MS}ms"
										style:animation-play-state={paused ? 'paused' : 'running'}
									></span>
								{/key}
							{/if}
						</button>
					{/each}
				</div>

				<div class="ml-1 flex shrink-0 items-center gap-1.5">
					<button
						type="button"
						class="grid size-9 place-items-center rounded-full border
							border-[color-mix(in_oklch,var(--hero-text)_20%,transparent)]
							bg-[color-mix(in_oklch,var(--hero-text)_10%,transparent)]
							text-[color:var(--hero-text)] backdrop-blur-md transition
							hover:bg-[color-mix(in_oklch,var(--hero-text)_20%,transparent)] active:scale-95"
						aria-label={userPaused ? 'Resume featured titles' : 'Pause featured titles'}
						onclick={() => (userPaused = !userPaused)}
					>
						{#if userPaused}
							<Play size={13} fill="currentColor" strokeWidth={0} />
						{:else}
							<Pause size={13} fill="currentColor" strokeWidth={0} />
						{/if}
					</button>
					<button
						type="button"
						class="grid size-9 place-items-center rounded-full border
							border-[color-mix(in_oklch,var(--hero-text)_20%,transparent)]
							bg-[color-mix(in_oklch,var(--hero-text)_10%,transparent)]
							text-[color:var(--hero-text)] backdrop-blur-md transition
							hover:bg-[color-mix(in_oklch,var(--hero-text)_20%,transparent)] active:scale-95"
						aria-label="Previous featured title"
						onclick={() => goTo(index - 1)}
					>
						<ChevronLeft size={17} />
					</button>
					<button
						type="button"
						class="grid size-9 place-items-center rounded-full border
							border-[color-mix(in_oklch,var(--hero-text)_20%,transparent)]
							bg-[color-mix(in_oklch,var(--hero-text)_10%,transparent)]
							text-[color:var(--hero-text)] backdrop-blur-md transition
							hover:bg-[color-mix(in_oklch,var(--hero-text)_20%,transparent)] active:scale-95"
						aria-label="Next featured title"
						onclick={() => goTo(index + 1)}
					>
						<ChevronRight size={17} />
					</button>
				</div>
			</div>
		{/if}
	</section>
{/if}

<style>
	.hero-fill {
		animation-name: hero-progress;
		animation-timing-function: linear;
		animation-fill-mode: forwards;
	}

	@keyframes hero-progress {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.hero-fill {
			animation: none;
			transform: scaleX(1);
		}
	}
</style>
