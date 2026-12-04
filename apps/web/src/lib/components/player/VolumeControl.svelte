<script lang="ts">
	import { Volume1, Volume2, VolumeX } from '@lucide/svelte';
	import IconButton from './IconButton.svelte';

	type Props = {
		volume: number;
		muted: boolean;
		onChange: (volume: number) => void;
		onMute: (muted: boolean) => void;
	};

	let { volume, muted, onChange, onMute }: Props = $props();

	const level = $derived(muted || volume === 0 ? 0 : volume < 0.5 ? 1 : 2);
</script>

<div class="group/vol flex items-center">
	<IconButton label={muted ? 'Unmute' : 'Mute'} onclick={() => onMute(!muted)}>
		{#if level === 0}<VolumeX size={18} />{:else if level === 1}<Volume1 size={18} />{:else}<Volume2 size={18} />{/if}
	</IconButton>

	<input
		type="range"
		min="0"
		max="1"
		step="0.01"
		value={muted ? 0 : volume}
		oninput={(event) => onChange(Number(event.currentTarget.value))}
		class="h-1 w-0 cursor-pointer appearance-none rounded-pill bg-white/30 opacity-0 transition-all duration-200
			focus-visible:w-20 focus-visible:opacity-100 group-hover/vol:w-20 group-hover/vol:opacity-100
			[&::-moz-range-thumb]:size-2.5 [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white
			[&::-webkit-slider-thumb]:size-2.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white"
		aria-label="Volume"
	/>
</div>
