<script lang="ts">
	import LiveTitleGrid from '#lib/components/catalogue/LiveTitleGrid.svelte';
	import Pagination from '#lib/components/ui/Pagination.svelte';

	let { data } = $props();

	const heading = $derived(
		data.theme
			? `Theme: ${data.theme.replace(/\b\w/g, (c) => c.toUpperCase())}`
			: data.genre
				? `Genre: ${data.genre.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}`
				: 'Discover'
	);

	const tab = (media: string) => {
		const params = new URLSearchParams();
		if (data.genre) params.set('genre', data.genre);
		if (data.theme) params.set('theme', data.theme);
		if (data.provider) params.set('provider', data.provider);
		params.set('media', media);
		return `/discover?${params.toString()}`;
	};

	const pageHref = (page: number) => {
		const params = new URLSearchParams();
		if (data.genre) params.set('genre', data.genre);
		if (data.theme) params.set('theme', data.theme);
		if (data.provider) params.set('provider', data.provider);
		params.set('media', data.media);
		if (page > 1) params.set('page', String(page));
		return `/discover?${params.toString()}`;
	};
</script>

<svelte:head>
	<title>{heading} — Bitflix</title>
</svelte:head>

<section class="px-[var(--page-gutter)] pb-16 pt-6 lg:px-10">
	<header class="mb-6 flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="text-[28px] font-semibold tracking-[-0.02em]">{heading}</h1>
			<p class="mt-1 text-[13px] text-muted">Browse the latest releases</p>
		</div>

		<nav class="flex items-center gap-1 rounded-pill bg-raised p-1 ring-1 ring-hairline">
			<a
				href={tab('movie')}
				class="rounded-pill px-3.5 py-1.5 text-[12.5px] font-medium transition-colors
					{data.media === 'movie' ? 'bg-accent text-on-accent' : 'text-secondary hover:text-primary'}"
			>
				Movies
			</a>
			<a
				href={tab('tv')}
				class="rounded-pill px-3.5 py-1.5 text-[12.5px] font-medium transition-colors
					{data.media === 'tv' ? 'bg-accent text-on-accent' : 'text-secondary hover:text-primary'}"
			>
				Series
			</a>
		</nav>
	</header>

	{#if data.unavailable}
		<p class="py-16 text-center text-sm text-secondary">Discover is unavailable right now.</p>
	{:else if data.items.length === 0}
		<p class="py-16 text-center text-sm text-secondary">Nothing matched this filter.</p>
	{:else}
		<LiveTitleGrid items={data.items} />
		<Pagination page={data.page} totalPages={data.totalPages} hrefFor={pageHref} />
	{/if}
</section>