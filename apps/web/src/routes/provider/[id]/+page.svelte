<script lang="ts">
	import { logoSrc } from '#lib/services/logo';
	import LiveTitleGrid from '#lib/components/catalogue/LiveTitleGrid.svelte';
	import Pagination from '#lib/components/ui/Pagination.svelte';

	let { data } = $props();
	const name = $derived(data.provider?.name ?? 'Streaming service');
	const pageHref = (page: number) =>
		`/provider/${data.provider?.id}?media=${data.media}${page > 1 ? `&page=${page}` : ''}`;
</script>

<svelte:head>
	<title>{name} — Bitflix</title>
</svelte:head>

<section class="px-[var(--page-gutter)] pb-16 pt-6 lg:px-10">
	<header class="mb-6 flex flex-wrap items-center gap-4">
		<span class="grid h-16 w-28 shrink-0 place-items-center rounded-[12px] bg-transparent p-2 ring-1 ring-hairline">
			{#if data.provider?.logoUrl}
				<img src={logoSrc(data.provider.logoUrl) ?? undefined} alt="" class="provider-logo max-h-11 max-w-[96px] object-contain" />
			{:else}
				<span class="text-[11px] font-semibold text-primary">{name}</span>
			{/if}
		</span>
		<div class="min-w-0">
			<h1 class="text-[28px] font-semibold tracking-[-0.02em]">{name}</h1>
			<p class="mt-1 text-[13px] text-muted">Streaming in {data.region}</p>
		</div>

		<nav class="ml-auto flex items-center gap-1 rounded-pill bg-raised p-1 ring-1 ring-hairline">
			<a
				href="/provider/{data.provider?.id}?media=movie"
				class="rounded-pill px-3.5 py-1.5 text-[12.5px] font-medium transition-colors
					{data.media === 'movie' ? 'bg-accent text-on-accent' : 'text-secondary hover:text-primary'}"
			>
				Movies
			</a>
			<a
				href="/provider/{data.provider?.id}?media=tv"
				class="rounded-pill px-3.5 py-1.5 text-[12.5px] font-medium transition-colors
					{data.media === 'tv' ? 'bg-accent text-on-accent' : 'text-secondary hover:text-primary'}"
			>
				Series
			</a>
		</nav>
	</header>

	{#if data.unavailable}
		<p class="py-16 text-center text-sm text-secondary">This service is unavailable right now.</p>
	{:else if data.items.length === 0}
		<p class="py-16 text-center text-sm text-secondary">
			Nothing is streaming on this service in {data.region} right now.
		</p>
	{:else}
		<LiveTitleGrid items={data.items} />
		<Pagination page={data.page} totalPages={data.totalPages} hrefFor={pageHref} />
	{/if}
</section>