<script lang="ts">
	import type { Studio } from '@bitflix/shared';
	import SectionHeader from './SectionHeader.svelte';

	let { studios }: { studios: Studio[] } = $props();
</script>

<section>
	<SectionHeader
		eyebrow="The houses"
		title="Studio Selection"
		subtitle="Browse the studios behind the catalogue."
	/>

	<div
		class="flex gap-2.5 overflow-x-auto px-[var(--page-gutter)] pb-2 lg:px-10
			[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
	>
		{#each studios as studio (studio.id)}
			<a
				href="/studio/{studio.slug}"
				class="group flex h-[112px] w-[184px] shrink-0 flex-col items-center justify-center gap-3
					rounded-[14px] bg-raised p-3 ring-1 ring-hairline
					transition-all duration-200 ease-[var(--ease-out)]
					hover:-translate-y-0.5 hover:bg-[color-mix(in_oklch,var(--surface-raised)_80%,white_4%)] hover:ring-strong"
			>
				<span class="grid h-11 w-full place-items-center overflow-hidden">
					{#if studio.logoUrl}
						<img
							src={studio.logoUrl}
							alt=""
							loading="lazy"
							decoding="async"
							class="max-h-11 max-w-[148px] object-contain"
						/>
					{:else}
						<span
							class="grid size-11 place-items-center rounded-[11px] bg-[color-mix(in_oklch,var(--text-primary)_7%,transparent)]
								text-[13px] font-semibold tracking-wide text-secondary ring-1 ring-hairline"
						>
							{studio.name.slice(0, 2).toUpperCase()}
						</span>
					{/if}
				</span>
				<span
					class="w-full truncate text-center text-[11.5px] font-medium text-secondary transition-colors group-hover:text-primary"
				>
					{studio.name}
				</span>
			</a>
		{/each}
	</div>
</section>
