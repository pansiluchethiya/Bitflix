<script lang="ts">
	import { artworkDataUri } from '#lib/design/artwork';
	import SectionHeader from './SectionHeader.svelte';

	let {
		eyebrow = 'Beyond the charts',
		title,
		subtitle,
		items
	}: {
		eyebrow?: string | null;
		title: string;
		subtitle?: string | null;
		items: { label: string; image: string | null; href: string }[];
	} = $props();
</script>

<section>
	<SectionHeader {eyebrow} {title} {subtitle} />

	<div
		class="flex gap-3.5 overflow-x-auto px-[var(--page-gutter)] pb-2 lg:px-10
			[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
	>
		{#each items as item (item.label)}
			<a
				href={item.href}
				class="group relative flex h-[164px] w-[150px] shrink-0 flex-col justify-end
					overflow-hidden rounded-[14px] bg-raised p-4 ring-1 ring-hairline
					transition-transform duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:ring-strong
					sm:h-[180px] sm:w-[172px]"
			>
				<div
					class="absolute inset-0 -z-10 scale-[1.03] bg-cover bg-center transition-transform duration-500
						group-hover:scale-[1.06]"
					style:background-image={artworkDataUri({ seed: `decade:${item.label}`, ratio: 'backdrop', label: item.label })}
				>
					{#if item.image}
						<img src={item.image} alt="" loading="lazy" decoding="async" class="size-full object-cover" />
					{/if}
				</div>
				<div
					class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(0_0_0/0.86)_4%,rgb(0_0_0/0.3)_60%,rgb(0_0_0/0.08)_100%)]"
				></div>

				<span class="text-[22px] font-bold tracking-[-0.02em] text-white">{item.label}</span>
				<span class="mt-0.5 text-[11px] text-white/60">Explore</span>
			</a>
		{/each}
	</div>
</section>
