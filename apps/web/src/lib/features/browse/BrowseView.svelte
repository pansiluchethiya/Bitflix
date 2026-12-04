<script lang="ts">
	import { SlidersHorizontal, X } from '@lucide/svelte';
	import TitleGrid from '#lib/components/catalogue/TitleGrid.svelte';
	import Pagination from '#lib/components/ui/Pagination.svelte';

	let { data } = $props();

	const SORTS = [
		{ value: 'trending', label: 'Trending' },
		{ value: 'newest', label: 'Newest' },
		{ value: 'rating', label: 'Top rated' },
		{ value: 'az', label: 'A–Z' }
	] as const;

	// Build a URL that keeps the other active filters intact.
	function withParam(key: string, value: string | null): string {
		const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
		if (value === null) params.delete(key);
		else params.set(key, value);
		// Any filter change returns to the first page.
		if (key !== 'page') params.delete('page');
		const qs = params.toString();
		return qs ? `?${qs}` : '?';
	}

	function pageHref(page: number): string {
		const params = new URLSearchParams();
		if (data.filters.genre) params.set('genre', data.filters.genre);
		if (data.filters.decade !== null) params.set('decade', String(data.filters.decade));
		if (data.filters.rating !== null) params.set('rating', String(data.filters.rating));
		if (data.filters.sort !== 'trending') params.set('sort', data.filters.sort);
		if (page > 1) params.set('page', String(page));
		const qs = params.toString();
		return qs ? `?${qs}` : '?';
	}

	const hasFilters = $derived(
		Boolean(data.filters.genre || data.filters.decade || data.filters.rating)
	);
</script>

<svelte:head>
	<title>{data.heading} — Bitflix</title>
</svelte:head>

<section class="px-[var(--page-gutter)] pb-14 pt-6 lg:px-10">
	<header class="mb-5 flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="text-[28px] font-semibold tracking-[-0.02em]">{data.heading}</h1>
		</div>

		<div class="flex items-center gap-1.5">
			<SlidersHorizontal size={14} class="text-muted" />
			{#each SORTS as sort (sort.value)}
				<a
					href={withParam('sort', sort.value === 'trending' ? null : sort.value)}
					class="rounded-pill px-2.5 py-1 text-[12px] font-medium transition-colors
						{data.filters.sort === sort.value
							? 'bg-accent text-on-accent'
							: 'text-muted hover:text-primary'}"
				>
					{sort.label}
				</a>
			{/each}
		</div>
	</header>

	<!-- Genre chips -->
	<div class="mb-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
		<a
			href={withParam('genre', null)}
			class="shrink-0 rounded-pill border px-3 py-1.5 text-[12.5px] transition-colors
				{!data.filters.genre ? 'border-accent bg-accent/12 text-accent' : 'border-hairline text-secondary hover:border-strong hover:text-primary'}"
		>
			All genres
		</a>
		{#each data.genres as genre (genre.id)}
			<a
				href={withParam('genre', genre.id)}
				class="shrink-0 rounded-pill border px-3 py-1.5 text-[12.5px] transition-colors
					{data.filters.genre === genre.id
						? 'border-accent bg-accent/12 text-accent'
						: 'border-hairline text-secondary hover:border-strong hover:text-primary'}"
			>
				{genre.name}
			</a>
		{/each}
	</div>

	<!-- Secondary facets -->
	<div class="mb-6 flex flex-wrap items-center gap-2">
		{#each data.decades as decade (decade)}
			<a
				href={withParam('decade', data.filters.decade === decade ? null : String(decade))}
				class="rounded-pill border px-2.5 py-1 text-[11.5px] tabular transition-colors
					{data.filters.decade === decade
						? 'border-accent text-accent'
						: 'border-hairline text-muted hover:text-primary'}"
			>
				{decade}s
			</a>
		{/each}

		<span class="mx-1 h-4 w-px bg-[var(--border-hairline)]"></span>

		<a
			href={withParam('rating', data.filters.rating === 8 ? null : '8')}
			class="rounded-pill border px-2.5 py-1 text-[11.5px] transition-colors
				{data.filters.rating === 8
					? 'border-accent text-accent'
					: 'border-hairline text-muted hover:text-primary'}"
		>
			8.0+
		</a>

		{#if hasFilters}
			<a
				href="/{data.heading.toLowerCase().replace(/\s+/g, '-')}"
				class="ml-1 inline-flex items-center gap-1 rounded-pill px-2 py-1 text-[11.5px] text-muted hover:text-primary"
			>
				<X size={12} /> Clear
			</a>
		{/if}
	</div>

	{#if data.unavailable}
		<p class="py-16 text-center text-sm text-secondary">
			Catalogue unavailable — is the API running?
		</p>
	{:else if data.items.length === 0}
		<div class="flex flex-col items-center gap-2 py-20 text-center">
			<p class="text-[15px] font-medium">Nothing here yet</p>
			<p class="max-w-xs text-[13px] text-muted">
				No titles match these filters. Try widening the selection.
			</p>
			<a href="?" class="mt-1 text-[13px] text-accent hover:underline">Reset filters</a>
		</div>
	{:else}
		<TitleGrid items={data.items} />
		<Pagination page={data.page} totalPages={data.totalPages} hrefFor={pageHref} />
	{/if}
</section>
