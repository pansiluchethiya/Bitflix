<script lang="ts">
	import TitleGrid from '#lib/components/catalogue/TitleGrid.svelte';
	import Pagination from '#lib/components/ui/Pagination.svelte';

	let { data } = $props();
	const hrefFor = (page: number) =>
		page > 1 ? `/studio/${data.studio.slug}?page=${page}` : `/studio/${data.studio.slug}`;
</script>

<svelte:head>
	<title>{data.studio.name} — Bitflix</title>
</svelte:head>

<section class="relative isolate h-[clamp(240px,38vh,360px)] w-full overflow-hidden">
	<div
		class="absolute inset-0 bg-[radial-gradient(120%_140%_at_20%_0%,color-mix(in_oklch,var(--accent)_16%,transparent)_0%,transparent_58%)]
			bg-[linear-gradient(to_bottom,var(--surface-raised),var(--surface-canvas))]"
	></div>
	<div
		class="absolute inset-0 bg-[linear-gradient(to_top,var(--surface-canvas)_4%,color-mix(in_oklch,var(--surface-canvas)_50%,transparent)_50%,transparent_90%)]"
	></div>

	<div class="relative flex h-full flex-col justify-end px-[var(--page-gutter)] pb-7 lg:px-10">
		<div class="flex items-center gap-3">
			<span
				class="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-raised p-1.5 ring-1 ring-hairline"
			>
				{#if data.studio.logoUrl}
					<img src={data.studio.logoUrl} alt="" class="max-h-full max-w-full object-contain" />
				{:else}
					<span class="text-[15px] font-semibold">{data.studio.name.slice(0, 2).toUpperCase()}</span>
				{/if}
			</span>
			<div>
				<h1 class="text-[clamp(1.6rem,4vw,2.6rem)] font-[650] tracking-[-0.02em]">{data.studio.name}</h1>
				{#if data.studio.tagline}
					<p class="text-[13px] text-secondary">{data.studio.tagline}</p>
				{/if}
			</div>
		</div>
	</div>
</section>

<section class="px-[var(--page-gutter)] pb-14 pt-4 lg:px-10">
	{#if data.items.length === 0}
		<p class="py-16 text-center text-sm text-secondary">No titles from this studio yet.</p>
	{:else}
		<TitleGrid items={data.items} />
		<Pagination page={data.page} totalPages={data.totalPages} {hrefFor} />
	{/if}
</section>
