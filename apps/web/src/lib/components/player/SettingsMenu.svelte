<script lang="ts">
	import { Check } from '@lucide/svelte';
	import type { QualityLevel, TextTrack } from '#lib/player/engine';

	type Props = {
		rate: number;
		levels: QualityLevel[];
		activeLevel: number;
		autoLevel: boolean;
		textTracks: TextTrack[];
		textTrack: number;
		onRate: (rate: number) => void;
		onLevel: (index: number) => void;
		onTextTrack: (index: number) => void;
	};

	let {
		rate,
		levels,
		activeLevel,
		autoLevel,
		textTracks,
		textTrack,
		onRate,
		onLevel,
		onTextTrack
	}: Props = $props();

	const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
</script>

<div
	class="absolute bottom-12 right-0 z-40 w-[236px] overflow-hidden rounded-xl border border-white/10
		bg-black/90 p-1.5 text-white shadow-2xl backdrop-blur-xl"
	role="menu"
	aria-label="Playback settings"
>
	<p class="px-2 pb-1 pt-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-white/40">Speed</p>
	<div class="flex flex-wrap gap-1 px-1 pb-2">
		{#each RATES as option (option)}
			<button
				type="button"
				onclick={() => onRate(option)}
				class="rounded-pill px-2 py-1 text-[11.5px] tabular transition
					{rate === option ? 'bg-white text-black' : 'text-white/70 hover:bg-white/10 hover:text-white'}"
			>
				{option}×
			</button>
		{/each}
	</div>

	{#if levels.length > 0}
		<div class="my-1 h-px bg-white/10"></div>
		<p class="px-2 pb-1 pt-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-white/40">Quality</p>
		<button
			type="button"
			onclick={() => onLevel(-1)}
			class="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[12px] transition
				{autoLevel ? 'text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}"
		>
			<span>Auto</span>
			{#if autoLevel}<Check size={13} class="text-accent" />{/if}
		</button>
		{#each levels as level (level.index)}
			<button
				type="button"
				onclick={() => onLevel(level.index)}
				class="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[12px] transition
					{!autoLevel && activeLevel === level.index ? 'text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}"
			>
				<span>{level.label}</span>
				{#if !autoLevel && activeLevel === level.index}<Check size={13} class="text-accent" />{/if}
			</button>
		{/each}
	{/if}

	{#if textTracks.length > 0}
		<div class="my-1 h-px bg-white/10"></div>
		<p class="px-2 pb-1 pt-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-white/40">Subtitles</p>
		<button
			type="button"
			onclick={() => onTextTrack(-1)}
			class="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[12px] transition
				{textTrack < 0 ? 'text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}"
		>
			<span>Off</span>
			{#if textTrack < 0}<Check size={13} class="text-accent" />{/if}
		</button>
		{#each textTracks as track (track.id)}
			<button
				type="button"
				onclick={() => onTextTrack(track.id)}
				class="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[12px] transition
					{textTrack === track.id ? 'text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}"
			>
				<span>{track.label}</span>
				{#if textTrack === track.id}<Check size={13} class="text-accent" />{/if}
			</button>
		{/each}
	{/if}
</div>
