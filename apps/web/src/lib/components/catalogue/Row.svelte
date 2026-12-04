<script lang="ts">
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';
	import type { TitleSummary } from '@bitflix/shared';
	import SectionHeader from './SectionHeader.svelte';
	import TitleCard from './TitleCard.svelte';

	let {
		title,
		items,
		href = null,
		ratio = 'poster',
		eyebrow = null,
		subtitle = null,
		ranked = false
	}: {
		title: string;
		items: TitleSummary[];
		href?: string | null;
		ratio?: 'poster' | 'backdrop';
		eyebrow?: string | null;
		subtitle?: string | null;
		ranked?: boolean;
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
	<SectionHeader {eyebrow} {title} {subtitle} {href} />

	<div class="group/row relative">
		<!-- Edge fades instead of hard clipping -->
		{#if !atStart}
			<div
				class="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-canvas to-transparent"
			></div>
			<button
				type="button"
				class="absolute left-2 top-1/2 z-20 hidden size-9 -translate-y-1/2 place-items-center rounded-full
					bg-black/70 text-white backdrop-blur-md ring-1 ring-white/15 transition
					hover:bg-black/85 active:scale-95 md:grid"
				aria-label="Scroll {title} left"
				onclick={() => scrollByPage(-1)}
			>
				<ChevronLeft size={18} />
			</button>
		{/if}

		{#if !atEnd}
			<div
				class="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-canvas to-transparent"
			></div>
			<button
				type="button"
				class="absolute right-2 top-1/2 z-20 hidden size-9 -translate-y-1/2 place-items-center rounded-full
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
			class="flex gap-3.5 overflow-x-auto scroll-smooth px-[var(--page-gutter)] pb-2
				lg:px-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
			style:scroll-snap-type="x proximity"
		>
			{#each items as item, i (item.id)}
				<div style:scroll-snap-align="start">
					<TitleCard title={item} {ratio} rank={ranked ? i + 1 : null} showMeta={!ranked} />
				</div>
			{/each}
		</div>
	</div>
</section>
