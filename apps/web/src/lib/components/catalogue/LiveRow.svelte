<script lang="ts">
	import type { LiveTitle } from '@bitflix/shared';
	import SectionHeader from './SectionHeader.svelte';
	import LiveTitleCard from './LiveTitleCard.svelte';

	let {
		eyebrow = null,
		title,
		subtitle = null,
		items,
		href = null,
		ratio = 'poster'
	}: {
		eyebrow?: string | null;
		title: string;
		subtitle?: string | null;
		items: LiveTitle[];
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

<section>
	<SectionHeader {eyebrow} {title} {subtitle} {href} />

	<div class="group/row relative">
		{#if !atStart}
			<button
				type="button"
				class="absolute left-2 top-1/2 z-20 hidden size-9 -translate-y-1/2 place-items-center rounded-full
					bg-black/70 text-white backdrop-blur-md ring-1 ring-white/15 transition
					hover:bg-black/85 active:scale-95 md:grid"
				aria-label="Scroll {title} left"
				onclick={() => scrollByPage(-1)}
			>
				‹
			</button>
		{/if}

		{#if !atEnd}
			<button
				type="button"
				class="absolute right-2 top-1/2 z-20 hidden size-9 -translate-y-1/2 place-items-center rounded-full
					bg-black/70 text-white backdrop-blur-md ring-1 ring-white/15 transition
					hover:bg-black/85 active:scale-95 md:grid"
				aria-label="Scroll {title} right"
				onclick={() => scrollByPage(1)}
			>
				›
			</button>
		{/if}

		<div
			bind:this={scroller}
			onscroll={updateEdges}
			class="flex gap-3.5 overflow-x-auto scroll-smooth px-[var(--page-gutter)] pb-2 lg:px-10
				[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
			style:scroll-snap-type="x proximity"
		>
			{#each items as item (item.id)}
				<div style:scroll-snap-align="start">
					<LiveTitleCard title={item} {ratio} />
				</div>
			{/each}
		</div>
	</div>
</section>
