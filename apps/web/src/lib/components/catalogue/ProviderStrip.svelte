<script lang="ts">
	import type { Provider } from '@bitflix/shared';
	import { logoSrc } from '#lib/services/logo';
	import SectionHeader from './SectionHeader.svelte';

	let { providers }: { providers: Provider[] } = $props();

	// The services people look for first, regardless of TMDB's display order.
	// 9 = Amazon Prime Video, 8 = Netflix, 337 = Disney+, 1899 = HBO Max.
	const PRIORITY = [9, 8, 337, 1899, 350, 15, 531, 386];
	const rank = (provider: Provider) => {
		const index = PRIORITY.indexOf(provider.id);
		return index === -1 ? PRIORITY.length : index;
	};
	const ordered = $derived([...providers].sort((a, b) => rank(a) - rank(b)).slice(0, 13));

	let scroller = $state<HTMLDivElement | null>(null);
	const scrollNext = () =>
		scroller?.scrollBy({ left: scroller.clientWidth * 0.8, behavior: 'smooth' });
</script>

<section>
	<SectionHeader
		eyebrow="Streaming"
		title="Browse by Service"
		subtitle="Jump straight into a streaming catalogue."
		href="/providers"
	/>

	<div
		bind:this={scroller}
		class="flex gap-3 overflow-x-auto px-[var(--page-gutter)] pb-2 lg:px-10
			[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
	>
		<!-- Marvel collection sits with the services people look for first. -->
		<article class="service-card group">
			<a href="/discover?media=movie&theme=marvel" class="relative grid flex-1 place-items-center">
				<span class="text-[22px] font-black uppercase tracking-[-0.04em] text-primary/80">Marvel</span>
			</a>
			<div class="relative flex items-center gap-1.5">
				<a href="/discover?media=movie&theme=marvel" class="service-chip">Movies</a>
				<a href="/discover?media=tv&theme=marvel" class="service-chip">TV Shows</a>
			</div>
		</article>

		{#each ordered as provider (provider.id)}
			<article class="service-card group">
				<a
					href="/provider/{provider.id}"
					class="relative grid flex-1 place-items-center px-2"
					aria-label={provider.name}
				>
					{#if provider.logoUrl}
						<img
							src={logoSrc(provider.logoUrl) ?? undefined}
							alt=""
							loading="lazy"
							decoding="async"
							class="provider-logo max-h-10 max-w-[148px] object-contain"
						/>
					{:else}
						<span class="text-[15px] font-semibold text-primary">{provider.name}</span>
					{/if}
				</a>
				<div class="relative flex items-center gap-1.5">
					<a href="/provider/{provider.id}?media=movie" class="service-chip">Movies</a>
					<a href="/provider/{provider.id}?media=tv" class="service-chip">TV Shows</a>
				</div>
			</article>
		{/each}

		<button
			type="button"
			class="grid h-[170px] w-[92px] shrink-0 place-items-center rounded-[14px] border border-dashed
				border-strong text-muted transition-colors hover:border-accent hover:text-accent"
			aria-label="More streaming services"
			onclick={scrollNext}
		>
			<span class="rotate-90 text-[11px] font-medium sm:rotate-0">More</span>
		</button>
	</div>
</section>

<style>
	.service-card {
		position: relative;
		display: flex;
		height: 170px;
		width: 286px;
		flex-direction: column;
		justify-content: space-between;
		overflow: hidden;
		border-radius: 14px;
		background: var(--surface-raised);
		padding: 14px;
		flex-shrink: 0;
		box-shadow: inset 0 0 0 1px var(--border-hairline);
		transition:
			box-shadow 200ms var(--ease-out),
			transform 200ms var(--ease-out);
	}

	.service-card::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(
			120% 130% at 50% -10%,
			color-mix(in oklch, var(--text-primary) 8%, transparent),
			transparent 66%
		);
		pointer-events: none;
	}

	.service-card:hover {
		box-shadow: inset 0 0 0 1px var(--border-strong);
		transform: translateY(-2px);
	}

	.service-chip {
		border-radius: 9999px;
		border: 1px solid var(--border-hairline);
		background: color-mix(in oklch, var(--surface-canvas) 50%, transparent);
		padding: 5px 11px;
		font-size: 11px;
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			color 200ms var(--ease-out),
			border-color 200ms var(--ease-out);
	}

	.service-chip:hover {
		border-color: var(--border-strong);
		color: var(--text-primary);
	}
</style>
