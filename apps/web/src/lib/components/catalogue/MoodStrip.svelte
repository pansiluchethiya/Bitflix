<script lang="ts">
	import { Brain, Heart, Zap, Globe, BookOpen, Moon } from '@lucide/svelte';
	import { artworkDataUri } from '#lib/design/artwork';
	import SectionHeader from './SectionHeader.svelte';

	let { images }: { images: (string | null)[] } = $props();

	// Moods map to the same keyword themes the discover page already resolves,
	// so a card is a real catalogue query, never a dead end.
	const MOODS = [
		{
			label: 'Mind-bending',
			description: 'Sci-fi and thrillers that twist your brain',
			theme: 'time travel',
			icon: Brain
		},
		{
			label: 'Feel-good',
			description: 'Warm comedies and easy company',
			theme: 'friendship',
			icon: Heart
		},
		{
			label: 'Edge of your seat',
			description: 'Mysteries and heists you cannot pause',
			theme: 'heist',
			icon: Zap
		},
		{
			label: 'Epic worlds',
			description: 'Big universes and bigger stakes',
			theme: 'space',
			icon: Globe
		},
		{
			label: 'True stories',
			description: 'Real people, extraordinary lives',
			theme: 'based on true story',
			icon: BookOpen
		},
		{
			label: 'After dark',
			description: 'Horror and things that go bump',
			theme: 'vampire',
			icon: Moon
		}
	] as const;
</script>

<section>
	<SectionHeader
		eyebrow="Beyond the charts"
		title="What are you in the mood for?"
		subtitle="Filters tuned to skip the blockbusters you've already seen."
	/>

	<div
		class="flex gap-3.5 overflow-x-auto px-[var(--page-gutter)] pb-2 lg:px-10
			[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
	>
		{#each MOODS as mood, i (mood.theme)}
			{@const image = images[i] ?? null}
			{@const Icon = mood.icon}
			<a
				href="/discover?media=movie&theme={encodeURIComponent(mood.theme)}"
				class="group relative isolate flex h-[184px] w-[272px] shrink-0 flex-col justify-end
					overflow-hidden rounded-[14px] bg-raised p-4 ring-1 ring-hairline
					transition-transform duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5
					hover:ring-strong sm:h-[198px] sm:w-[314px]"
			>
				<div
					class="absolute inset-0 -z-10 scale-[1.03] bg-cover bg-center transition-transform duration-500
						group-hover:scale-[1.06]"
					style:background-image={artworkDataUri({ seed: `mood:${mood.theme}`, ratio: 'backdrop', label: mood.label })}
				>
					{#if image}
						<img
							src={image}
							alt=""
							loading="lazy"
							decoding="async"
							class="size-full object-cover"
						/>
					{/if}
				</div>
				<div
					class="absolute inset-0 -z-10
						bg-[linear-gradient(to_top,rgb(0_0_0/0.88)_2%,rgb(0_0_0/0.35)_58%,rgb(0_0_0/0.12)_100%)]"
				></div>

				<span
					class="mb-auto grid size-8 place-items-center rounded-full border border-white/30
						bg-black/25 text-white backdrop-blur-sm"
				>
					<Icon size={14} />
				</span>

				<span class="text-[16px] font-semibold tracking-[-0.01em] text-white">{mood.label}</span>
				<span class="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-white/65">
					{mood.description}
				</span>
			</a>
		{/each}
	</div>
</section>
