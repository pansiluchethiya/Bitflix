<script lang="ts">
	import { formatTime } from '#lib/player/time';

	type Props = {
		current: number;
		duration: number;
		buffered: Array<[number, number]>;
		live?: boolean;
		onSeek: (seconds: number) => void;
		onScrubStart?: () => void;
		onScrubEnd?: () => void;
	};

	let { current, duration, buffered, live = false, onSeek, onScrubStart, onScrubEnd }: Props = $props();

	let track = $state<HTMLDivElement | null>(null);
	let dragging = $state(false);
	let hoverX = $state<number | null>(null);

	const progress = $derived(duration > 0 ? Math.min(100, (current / duration) * 100) : 0);
	const bufferedPct = $derived(
		duration > 0 && buffered.length > 0
			? Math.min(100, ((buffered[buffered.length - 1]?.[1] ?? 0) / duration) * 100)
			: 0
	);

	function ratio(clientX: number): number {
		if (!track) return 0;
		const rect = track.getBoundingClientRect();
		return Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
	}

	function seekTo(clientX: number) {
		if (live || !duration) return;
		onSeek(ratio(clientX) * duration);
	}

	function onPointerDown(event: PointerEvent) {
		if (live || !duration) return;
		dragging = true;
		onScrubStart?.();
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			/* synthetic or already-released pointer */
		}
		seekTo(event.clientX);
	}

	function onPointerMove(event: PointerEvent) {
		if (track) hoverX = event.clientX - track.getBoundingClientRect().left;
		if (dragging) seekTo(event.clientX);
	}

	function onPointerUp(event: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		try {
			(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		} catch {
			/* pointer already released */
		}
		onScrubEnd?.();
	}

	function onKeyDown(event: KeyboardEvent) {
		if (live || !duration) return;
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			onSeek(Math.max(0, current - 5));
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			onSeek(Math.min(duration, current + 5));
		} else if (event.key === 'Home') {
			event.preventDefault();
			onSeek(0);
		} else if (event.key === 'End') {
			event.preventDefault();
			onSeek(duration);
		}
	}

	const hoverTime = $derived(
		hoverX !== null && track && duration > 0
			? (hoverX / track.clientWidth) * duration
			: null
	);
</script>

<div class="group/scrub relative flex h-6 w-full items-center">
	{#if hoverTime !== null && !live}
		<div
			class="pointer-events-none absolute -top-8 z-10 -translate-x-1/2 rounded-md bg-black/85 px-2 py-1
				text-[11px] tabular text-white shadow-lg ring-1 ring-white/10"
			style:left="{hoverX}px"
		>
			{formatTime(hoverTime)}
		</div>
	{/if}

	<div
		bind:this={track}
		class="relative h-1.5 w-full rounded-pill bg-white/20 transition-[height] duration-150
			{live ? 'cursor-default' : 'cursor-pointer group-hover/scrub:h-2'}"
		role="slider"
		tabindex={live ? -1 : 0}
		aria-label="Seek"
		aria-disabled={live || undefined}
		aria-valuemin={0}
		aria-valuemax={live ? 0 : Math.round(duration)}
		aria-valuenow={live ? 0 : Math.round(current)}
		aria-valuetext={live ? 'Live stream' : `${formatTime(current)} of ${formatTime(duration)}`}
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerUp}
		onkeydown={onKeyDown}
		onpointerleave={() => (hoverX = null)}
	>
		{#if live}
			<div class="absolute inset-y-0 left-0 w-full rounded-pill bg-white/30"></div>
		{:else}
			<div class="absolute inset-y-0 left-0 rounded-pill bg-white/30" style:width="{bufferedPct}%"></div>
			<div class="absolute inset-y-0 left-0 rounded-pill bg-accent" style:width="{progress}%"></div>
			<div
				class="pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full
					bg-accent opacity-0 shadow transition-opacity group-hover/scrub:opacity-100 {dragging ? 'opacity-100' : ''}"
				style:left="{progress}%"
			></div>
		{/if}
	</div>
</div>
