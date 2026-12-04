<script lang="ts">
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';

	let {
		page,
		totalPages,
		hrefFor
	}: {
		page: number;
		totalPages: number;
		hrefFor: (page: number) => string;
	} = $props();

	// A compact window: first, last, and the pages around the current one.
	const pages = $derived.by(() => {
		if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
		const set = new Set([1, totalPages, page - 1, page, page + 1]);
		const sorted = [...set].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
		const withGaps: (number | 'gap')[] = [];
		sorted.forEach((p, i) => {
			if (i > 0 && p - sorted[i - 1]! > 1) withGaps.push('gap');
			withGaps.push(p);
		});
		return withGaps;
	});
</script>

{#if totalPages > 1}
	<nav class="mt-10 flex items-center justify-center gap-1.5" aria-label="Pagination">
		{#if page > 1}
			<a
				href={hrefFor(page - 1)}
				class="flex h-9 items-center gap-1 rounded-pill border border-hairline px-3 text-[12.5px]
					text-secondary transition-colors hover:border-strong hover:text-primary"
			>
				<ChevronLeft size={15} />
				Prev
			</a>
		{/if}

		{#each pages as item (item)}
			{#if item === 'gap'}
				<span class="px-1 text-[12px] text-muted">…</span>
			{:else}
				<a
					href={hrefFor(item)}
					class="grid size-9 place-items-center rounded-pill text-[12.5px] font-medium transition-colors
						{item === page
						? 'bg-accent text-on-accent'
						: 'border border-hairline text-secondary hover:border-strong hover:text-primary'}"
					aria-current={item === page ? 'page' : undefined}
				>
					{item}
				</a>
			{/if}
		{/each}

		{#if page < totalPages}
			<a
				href={hrefFor(page + 1)}
				class="flex h-9 items-center gap-1 rounded-pill border border-hairline px-3 text-[12.5px]
					text-secondary transition-colors hover:border-strong hover:text-primary"
			>
				Next
				<ChevronRight size={15} />
			</a>
		{/if}
	</nav>
{/if}