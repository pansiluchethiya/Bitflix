<script lang="ts">
	import { ArrowRight, ChevronRight } from '@lucide/svelte';
	import type { Provider } from '@bitflix/shared';
	import { logoSrc } from '#lib/services/logo';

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
	<div class="mb-3 flex items-baseline justify-between gap-3 px-[var(--page-gutter)]">
		<h2 class="text-[17px] font-semibold tracking-[-0.01em] text-primary">
			Watch your favourite shows from
		</h2>
		<div class="flex items-center gap-2">
			<a
				href="/providers"
				class="text-[12.5px] font-medium text-muted transition-colors hover:text-primary"
			>
				View all
			</a>
			<button
				type="button"
				class="grid size-7 place-items-center rounded-full border border-hairline text-secondary
					transition-colors hover:border-strong hover:text-primary"
				aria-label="More streaming services"
				onclick={scrollNext}
			>
				<ChevronRight size={15} />
			</button>
		</div>
	</div>

	<div
		bind:this={scroller}
		class="flex gap-2.5 overflow-x-auto px-[var(--page-gutter)] pb-1
			[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
	>
		<!-- Marvel collection sits with the services people look for first. -->
		<a
			href="/discover?media=movie&theme=marvel"
			class="group flex h-[92px] w-[132px] shrink-0 items-center justify-center rounded-[var(--radius-md)]
				bg-transparent p-3 ring-1 ring-transparent transition-all duration-200 ease-[var(--ease-out)]
				hover:-translate-y-0.5 hover:bg-[color-mix(in_oklch,var(--text-primary)_6%,transparent)] hover:ring-hairline"
			aria-label="Marvel"
		>
			<span class="text-[15px] font-black uppercase tracking-[-0.02em] text-primary/80">Marvel</span>
		</a>

		{#each ordered as provider (provider.id)}
			<a
				href="/provider/{provider.id}"
				class="group flex h-[92px] w-[132px] shrink-0 items-center justify-center rounded-[var(--radius-md)]
					bg-transparent p-3 ring-1 ring-transparent transition-all duration-200 ease-[var(--ease-out)]
					hover:-translate-y-0.5 hover:bg-[color-mix(in_oklch,var(--text-primary)_6%,transparent)] hover:ring-hairline"
				aria-label={provider.name}
			>
				{#if provider.logoUrl}
					<img
						src={logoSrc(provider.logoUrl) ?? undefined}
						alt=""
						loading="lazy"
						decoding="async"
						class="provider-logo max-h-10 max-w-[104px] object-contain"
					/>
				{:else}
					<span class="text-[12px] font-semibold text-primary">{provider.name}</span>
				{/if}
			</a>
		{/each}

		<!-- End-of-scroll shortcut to the full service list. -->
		<a
			href="/providers"
			class="flex h-[92px] w-[132px] shrink-0 flex-col items-center justify-center gap-1.5
				rounded-[var(--radius-md)] border border-dashed border-strong text-muted
				transition-colors duration-200 hover:border-accent hover:text-accent"
		>
			<ArrowRight size={18} />
			<span class="text-[11.5px] font-medium">All services</span>
		</a>
	</div>
</section>