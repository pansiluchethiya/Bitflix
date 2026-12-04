<script lang="ts">
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';
	import type { TitleSummary } from '@bitflix/shared';
	import TitleCard from './TitleCard.svelte';

	let {
		title,
		items,
		href = null,
		ratio = 'poster'
	}: {
		title: string;
		items: TitleSummary[];
		href?: string | null;
		ratio?: 'poster' | 'backdrop';
	} = $props();

	let scroller = $state<HTMLDivElement | null>(null);
	let atStart = $state(true);
	let atEnd = $state(false);

	function updateEdges() {
		if (!scroller) return;
		atStart = scroller.scrollLeft <= 4;
		atEnd = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4;
	}

	function scrollByPage(direction: 1 | -1) {
		if (!scroller) return;
		scroller.scrollBy({ left: direction * scroller.clientWidth * 0.85, behavior: 'smooth' });
	}
</script>

<section class="relative">
	<div class="mb-3 flex items-baseline gap-3 px-[var(--page-gutter)]">
		<h2 class="text-[17px] font-semibold tracking-[-0.01em] text-primary">{title}</h2>
		{#if href}
			<a
				href={href}
				class="text-[12px] text-muted transition-colors hover:text-accent focus-visible:text-accent"
			>
				See all
			</a>
		{/if}
	</div>

	<div class="group/row relative">
		<!-- Edge fades instead of hard clipping -->
		<div
			class="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-canvas to-transparent
				opacity-0 transition-opacity duration-200 group-hover/row:opacity-100"
			class:opacity-0={atStart}
		></div>
		<div
			class="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-canvas to-transparent"
		></div>

		{#if !atStart}
			<button
				type="button"
				class="absolute left-1 top-1/2 z-20 hidden size-9 -translate-y-1/2 place-items-center rounded-full
					bg-black/70 text-white backdrop-blur-md ring-1 ring-white/15 transition
					hover:bg-black/85 active:scale-95 md:grid"
				aria-label="Scroll {title} left"
				onclick={() => scrollByPage(-1)}
			>
				<ChevronLeft size={18} />
			</button>
		{/if}

		{#if !atEnd}
			<button
				type="button"
				class="absolute right-1 top-1/2 z-20 hidden size-9 -translate-y-1/2 place-items-center rounded-full
					bg-black/70 text-white backdrop-blur-md ring-1 ring-white/15 transition
					hover:bg-black/85 active:scale-95 md:grid"
				aria-label="Scroll {title} right"
				onclick={() => scrollByPage(1)}
			>
				<ChevronRight size={18} />
			</button>
		{/if}

		<div
			bind:this={scroller}
			onscroll={updateEdges}
			class="flex gap-3 overflow-x-auto scroll-smooth px-[var(--page-gutter)] pb-1
				[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
			style:scroll-snap-type="x proximity"
		>
			{#each items as item (item.id)}
				<div style:scroll-snap-align="start">
					<TitleCard title={item} {ratio} />
				</div>
			{/each}
		</div>
	</div>
</section>
