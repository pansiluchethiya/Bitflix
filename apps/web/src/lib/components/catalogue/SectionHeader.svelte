<script lang="ts">
	import { ArrowRight } from '@lucide/svelte';

	let {
		eyebrow = null,
		title,
		subtitle = null,
		href = null,
		hrefLabel = 'View All'
	}: {
		eyebrow?: string | null;
		title: string;
		subtitle?: string | null;
		href?: string | null;
		hrefLabel?: string;
	} = $props();
</script>

<header
	class="mb-4 flex items-end justify-between gap-4 px-[var(--page-gutter)] sm:mb-5 lg:px-10"
>
	<div class="min-w-0">
		{#if eyebrow}
			<p class="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
				{eyebrow}
			</p>
		{/if}
		<h2 class="text-[22px] font-bold leading-tight tracking-[-0.03em] text-primary sm:text-[25px]">
			{title}
		</h2>
		{#if subtitle}
			<p class="mt-1 max-w-[64ch] text-[12.5px] leading-snug text-muted">{subtitle}</p>
		{/if}
	</div>

	{#if href}
		<a
			href={href}
			class="group inline-flex shrink-0 items-center gap-2 rounded-pill border border-hairline
				bg-[color-mix(in_oklch,var(--surface-raised)_70%,transparent)] px-3.5 py-1.5
				text-[12px] font-medium text-secondary backdrop-blur-sm transition-colors
				hover:border-strong hover:bg-hover hover:text-primary"
		>
			{hrefLabel}
			<ArrowRight
				size={13}
				class="transition-transform duration-200 group-hover:translate-x-0.5"
			/>
		</a>
	{/if}
</header>
