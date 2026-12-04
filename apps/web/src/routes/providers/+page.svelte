<script lang="ts">
	import { logoSrc } from '#lib/services/logo';
	let { data } = $props();
</script>

<svelte:head>
	<title>Streaming services — Bitflix</title>
</svelte:head>

<section class="px-[var(--page-gutter)] pb-16 pt-6 lg:px-10">
	<header class="mb-6">
		<h1 class="text-[28px] font-semibold tracking-[-0.02em]">Streaming services</h1>
		<p class="mt-1 text-[13px] text-muted">
			Browse what is streaming on each service in {data.region}.
		</p>
	</header>

	{#if data.unavailable}
		<p class="py-16 text-center text-sm text-secondary">Services are unavailable right now.</p>
	{:else}
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
			{#each data.providers as provider (provider.id)}
				<a
					href="/provider/{provider.id}"
					class="group flex flex-col items-center gap-3 rounded-[var(--radius-md)] bg-raised p-4
						ring-1 ring-hairline transition-all duration-200 ease-[var(--ease-out)]
						hover:-translate-y-0.5 hover:ring-strong"
				>
					<span class="grid h-14 w-full place-items-center rounded-[10px] bg-transparent p-2">
						{#if provider.logoUrl}
							<img
								src={logoSrc(provider.logoUrl) ?? undefined}
								alt=""
								loading="lazy"
								decoding="async"
								class="provider-logo max-h-10 max-w-[92px] object-contain"
							/>
						{:else}
							<span class="text-[11px] font-semibold text-primary">{provider.name}</span>
						{/if}
					</span>
					<span class="w-full truncate text-center text-[12px] font-medium text-secondary group-hover:text-primary">
						{provider.name}
					</span>
				</a>
			{/each}
		</div>
	{/if}
</section>