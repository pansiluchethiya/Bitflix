<script lang="ts">
	import type { Studio } from '@bitflix/shared';

	let { studios }: { studios: Studio[] } = $props();
</script>

<section>
	<div class="mb-3 px-[var(--page-gutter)]">
		<h2 class="text-[17px] font-semibold tracking-[-0.01em] text-primary">Studio Selection</h2>
	</div>

	<div
		class="flex gap-2.5 overflow-x-auto px-[var(--page-gutter)] pb-1
			[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
	>
		{#each studios as studio (studio.id)}
			<a
				href="/studio/{studio.slug}"
				class="group flex h-[108px] w-[168px] shrink-0 flex-col items-center justify-center gap-2.5
					rounded-[var(--radius-md)] bg-raised p-3 ring-1 ring-hairline
					transition-all duration-200 ease-[var(--ease-out)]
					hover:bg-[color-mix(in_oklch,var(--surface-raised)_80%,white_4%)] hover:ring-strong"
			>
				<span class="grid h-11 w-full place-items-center overflow-hidden">
					{#if studio.logoUrl}
						<img
							src={studio.logoUrl}
							alt=""
							loading="lazy"
							decoding="async"
							class="max-h-11 max-w-[132px] object-contain"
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
				<span class="w-full truncate text-center text-[12px] font-medium text-secondary transition-colors group-hover:text-primary">
					{studio.name}
				</span>
			</a>
		{/each}
	</div>
</section>
