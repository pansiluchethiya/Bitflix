<script lang="ts">
	import { onMount } from 'svelte';
	import {
		AlertTriangle,
		ChevronLeft,
		Gauge,
		ListVideo,
		Loader2,
		Maximize,
		Minimize,
		Pause,
		PictureInPicture2,
		Play,
		RotateCcw,
		RotateCw,
		Settings2,
		Share2,
		X
	} from '@lucide/svelte';
	import { PlayerEngine, emptySnapshot, type EngineError, type EngineSnapshot } from '#lib/player/engine';
	import { metrics } from '#lib/player/metrics';
	import { preconnect } from '#lib/player/preconnect';
	import { installTtff } from '#lib/player/ttff';
	import { formatBehind, formatTime } from '#lib/player/time';
	import IconButton from './IconButton.svelte';
	import Scrubber from './Scrubber.svelte';
	import SettingsMenu from './SettingsMenu.svelte';
	import VolumeControl from './VolumeControl.svelte';

	type PlayerSource = {
		manifestUrl: string | null;
		startPosition?: number;
		fallbackEmbedUrl?: string | null;
		subtitles?: Array<{ url: string; label: string; lang: string }>;
	};

	export type PlayerEpisode = {
		id: string;
		seasonNumber: number;
		episodeNumber: number;
		name: string;
	};

	type Props = {
		title: string;
		subtitle?: string;
		poster?: string;
		live?: boolean;
		autoplay?: boolean;
		loader: () => Promise<PlayerSource>;
		onback?: () => void;
		onended?: () => void;
		onnext?: () => void;
		nextLabel?: string;
		episodes?: PlayerEpisode[];
		currentEpisodeId?: string | null;
		onselectepisode?: (id: string) => void;
		onprogress?: (position: number, duration: number, state: 'playing' | 'paused' | 'ended') => void;
	};

	let {
		title,
		subtitle = '',
		poster = '',
		live = false,
		autoplay = false,
		loader,
		onback,
		onended,
		onnext,
		nextLabel = 'Next episode',
		episodes = [],
		currentEpisodeId = null,
		onselectepisode,
		onprogress
	}: Props = $props();

	const NEXT_SECONDS = 20;

	const currentIndex = $derived(episodes.findIndex((episode) => episode.id === currentEpisodeId));
	const nextEpisode = $derived(currentIndex >= 0 ? episodes[currentIndex + 1] ?? null : null);
	const canNext = $derived(Boolean(nextEpisode && onselectepisode));
	const upNextLabel = $derived(
		nextEpisode
			? `S${nextEpisode.seasonNumber}E${nextEpisode.episodeNumber} · ${nextEpisode.name}`
			: nextLabel
	);
	const seasons = $derived.by(() => {
		const grouped = new Map<number, PlayerEpisode[]>();
		for (const episode of episodes) {
			const list = grouped.get(episode.seasonNumber) ?? [];
			list.push(episode);
			grouped.set(episode.seasonNumber, list);
		}
		return [...grouped.entries()].sort(([a], [b]) => a - b);
	});

	let video = $state<HTMLVideoElement | null>(null);
	let shell = $state<HTMLDivElement | null>(null);
	let ambientEl = $state<HTMLDivElement | null>(null);

	let engine: PlayerEngine | null = null;
	let unsubscribe: (() => void) | null = null;

	let started = $state(false);
	let embedUrl = $state<string | null>(null);
	let starting = $state(false);
	let fatal = $state<string | null>(null);
	let snap = $state<EngineSnapshot>(emptySnapshot());

	let controlsVisible = $state(true);
	let hideTimer: ReturnType<typeof setTimeout> | null = null;
	let settingsOpen = $state(false);
	let episodesOpen = $state(false);
	let shortcutsOpen = $state(false);
	let isFullscreen = $state(false);
	let isPip = $state(false);
	let seekHint = $state<{ side: 'left' | 'right'; id: number } | null>(null);
	let nextIn = $state<number | null>(null);

	let ambientTimer: ReturnType<typeof setInterval> | null = null;
	let ambientCanvas: HTMLCanvasElement | null = null;
	let nextTimer: ReturnType<typeof setInterval> | null = null;
	let clickTimer: ReturnType<typeof setTimeout> | null = null;
	let teardownTtff: (() => void) | null = null;

	const isLoading = $derived(starting || snap.status === 'loading' || snap.status === 'buffering');
	const status = $derived(snap.status);
	const error = $derived<EngineError | null>(
		fatal
			? { category: 'unknown', message: fatal, retryable: true }
			: snap.status === 'error'
				? snap.error
				: null
	);
	const progressLabel = $derived(
		live ? formatBehind(snap.behindLive) : `${formatTime(snap.currentTime)} / ${formatTime(snap.duration)}`
	);

	function scheduleHide() {
		if (hideTimer) clearTimeout(hideTimer);
		if (status === 'playing' && !settingsOpen && !episodesOpen && !shortcutsOpen) {
			hideTimer = setTimeout(() => (controlsVisible = false), 2600);
		}
	}

	function showControls() {
		controlsVisible = true;
		scheduleHide();
	}

	function onActivity() {
		if (!started) return;
		showControls();
	}

	async function begin() {
		if (!video || starting) return;

		// A previous attempt may have loaded the stream but had autoplay
		// blocked by the browser. Reuse it instead of resolving again.
		if (engine?.source) {
			started = true;
			await engine.play();
			return;
		}

		starting = true;

		metrics.reset();
		metrics.mark('play:click');
		metrics.mark('play:request');

		try {
			const source = await loader();
			if (source.fallbackEmbedUrl) { embedUrl = source.fallbackEmbedUrl; return; }
			if (!source.manifestUrl) throw new Error('This title is not available yet.');
			metrics.mark('play:session');
			preconnect(source.manifestUrl);
			metrics.mark('play:preconnect');

			unsubscribe?.();
			engine = new PlayerEngine(video);
			unsubscribe = engine.subscribe((next) => (snap = next));

			await engine.load(source.manifestUrl, { live, startPosition: source.startPosition ?? 0 });
			metrics.mark('play:manifest');
			attachSubtitles(source.subtitles);
			started = true;
			await engine.play();
			// Autoplay with sound is commonly blocked; keep the start overlay
			// so the next click is a real gesture that can begin playback.
			if (video.paused) started = false;
		} catch (err) {
			started = false;
			// The engine already published a structured error when it could;
			// this path covers session and loader failures.
			if (!snap.error) fatal = err instanceof Error ? err.message : 'Could not start playback.';
		} finally {
			starting = false;
		}
	}

	/**
	 * Provider subtitles arrive as standalone VTT files, not HLS renditions.
	 * Attach them as native text tracks so they render over the video without
	 * needing every provider to expose a subtitle playlist.
	 */
	function attachSubtitles(tracks?: Array<{ url: string; label: string; lang: string }>) {
		const el = video;
		if (!el || !tracks || tracks.length === 0) return;

		for (const old of el.querySelectorAll('track[data-provider-subtitle]')) old.remove();

		const defaultUrl = tracks.find((t) => /^en/i.test(t.lang))?.url ?? tracks[0]?.url ?? null;
		for (const track of tracks) {
			if (!track.url) continue;
			const node = document.createElement('track');
			node.kind = 'subtitles';
			node.label = track.label || 'Subtitles';
			node.srclang = track.lang || 'und';
			node.src = track.url;
			node.dataset.providerSubtitle = 'true';
			if (track.url === defaultUrl) node.default = true;
			el.appendChild(node);
		}
	}

	async function retry() {
		fatal = null;
		if (engine?.source) {
			try {
				await engine.retry();
				await engine.play();
			} catch {
				// The engine republishes the error; nothing else to do here.
			}
			return;
		}
		started = false;
		snap = emptySnapshot();
		void begin();
	}

	function toggle() {
		if (!started) return void begin();
		engine?.toggle();
	}

	function seekBy(delta: number) {
		if (!engine || live) return;
		engine.seekBy(delta);
		seekHint = { side: delta > 0 ? 'right' : 'left', id: Date.now() };
		setTimeout(() => (seekHint = null), 550);
	}

	function seek(seconds: number) {
		engine?.seek(seconds);
	}

	function goLive() {
		engine?.seekToLiveEdge();
	}

	function onStageClick() {
		if (clickTimer) {
			clearTimeout(clickTimer);
			clickTimer = null;
			return;
		}
		clickTimer = setTimeout(() => {
			clickTimer = null;
			toggle();
		}, 220);
	}

	function onStageDoubleClick() {
		if (clickTimer) {
			clearTimeout(clickTimer);
			clickTimer = null;
		}
		void toggleFullscreen();
	}

	async function toggleFullscreen() {
		if (!shell) return;
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else await shell.requestFullscreen();
		} catch {
			/* blocked by the browser */
		}
	}

	async function togglePip() {
		if (!video) return;
		try {
			if (document.pictureInPictureElement) await document.exitPictureInPicture();
			else await video.requestPictureInPicture();
		} catch {
			/* unsupported or blocked */
		}
	}

	async function share() {
		const url = typeof window !== 'undefined' ? window.location.href : '';
		if (navigator.share) { try { await navigator.share({ title, url }); } catch {} }
		else { try { await navigator.clipboard.writeText(url); alert('Link copied'); } catch {} }
	}

	function startAmbient() {
		if (ambientTimer || !video) return;
		ambientCanvas = document.createElement('canvas');
		ambientCanvas.width = 4;
		ambientCanvas.height = 4;

		ambientTimer = setInterval(() => {
			if (!video || !ambientEl || video.paused) return;
			const ctx = ambientCanvas?.getContext('2d', { willReadFrequently: true });
			if (!ctx || !ambientCanvas) return;
			try {
				ctx.drawImage(video, 0, 0, 4, 4);
				const { data } = ctx.getImageData(0, 0, 4, 4);
				let r = 0;
				let g = 0;
				let b = 0;
				for (let i = 0; i < data.length; i += 4) {
					r += data[i] ?? 0;
					g += data[i + 1] ?? 0;
					b += data[i + 2] ?? 0;
				}
				const pixels = data.length / 4;
				ambientEl.style.background = `radial-gradient(120% 120% at 50% 50%, rgba(${r / pixels | 0},${g / pixels | 0},${b / pixels | 0},0.28), transparent 72%)`;
			} catch {
				// Cross-origin taint: keep the neutral backdrop and stop sampling.
				stopAmbient();
			}
		}, 1000);
	}

	function stopAmbient() {
		if (ambientTimer) clearInterval(ambientTimer);
		ambientTimer = null;
	}

	function cancelNext() {
		if (nextTimer) clearInterval(nextTimer);
		nextTimer = null;
		nextIn = null;
	}

	function startNextCountdown() {
		if (!canNext) return;
		cancelNext();
		nextIn = NEXT_SECONDS;
		nextTimer = setInterval(() => {
			if (nextIn === null) return;
			nextIn -= 1;
			if (nextIn <= 0) {
				cancelNext();
				if (nextEpisode) onselectepisode?.(nextEpisode.id);
			}
		}, 1000);
	}

	function onKey(event: KeyboardEvent) {
		const target = event.target;
		if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;

		switch (event.key) {
			case ' ':
			case 'k':
				event.preventDefault();
				toggle();
				break;
			case 'ArrowLeft':
				event.preventDefault();
				seekBy(-10);
				break;
			case 'ArrowRight':
				event.preventDefault();
				seekBy(10);
				break;
			case 'j':
				seekBy(-10);
				break;
			case 'l':
				seekBy(10);
				break;
			case 'ArrowUp':
				event.preventDefault();
				engine?.setVolume(Math.min(1, snap.volume + 0.1));
				break;
			case 'ArrowDown':
				event.preventDefault();
				engine?.setVolume(Math.max(0, snap.volume - 0.1));
				break;
			case 'm':
				engine?.setMuted(!snap.muted);
				break;
			case 'f':
				void toggleFullscreen();
				break;
			case 'p':
				void togglePip();
				break;
			case '?':
				shortcutsOpen = !shortcutsOpen;
				break;
			case 'Escape':
				settingsOpen = false;
				episodesOpen = false;
				shortcutsOpen = false;
				break;
			default:
				return;
		}
		showControls();
	}

	$effect(() => {
		if (status === 'playing') {
			startAmbient();
			showControls();
		} else if (status === 'paused') {
			stopAmbient();
			controlsVisible = true;
		}
	});

	$effect(() => {
		if (status === 'ended') {
			if (canNext) startNextCountdown();
			else onended?.();
		} else {
			cancelNext();
		}
	});

	onMount(() => {
		teardownTtff = video ? installTtff(video, { debug: import.meta.env.DEV }) : null;
		// Playback starts from the overlay click. Starting it here would burn
		// the user's first click (autoplay with sound is blocked, and the
		// resolved stream would land while `starting` still guards re-entry).

		const onFullscreenChange = () => (isFullscreen = Boolean(document.fullscreenElement));
		const onPipChange = () => (isPip = Boolean(document.pictureInPictureElement));
		document.addEventListener('fullscreenchange', onFullscreenChange);
		document.addEventListener('enterpictureinpicture', onPipChange);
		document.addEventListener('leavepictureinpicture', onPipChange);
		window.addEventListener('keydown', onKey);

		const heartbeat = setInterval(() => {
			if (engine && snap.duration > 0 && !video?.paused) {
				onprogress?.(snap.currentTime, snap.duration, 'playing');
			}
		}, 15_000);

		return () => {
			document.removeEventListener('fullscreenchange', onFullscreenChange);
			document.removeEventListener('enterpictureinpicture', onPipChange);
			document.removeEventListener('leavepictureinpicture', onPipChange);
			window.removeEventListener('keydown', onKey);
			clearInterval(heartbeat);
			cancelNext();
			stopAmbient();
			if (hideTimer) clearTimeout(hideTimer);
			if (clickTimer) clearTimeout(clickTimer);
			teardownTtff?.();
			unsubscribe?.();
			engine?.destroy();
		};
	});
</script>

<svelte:window onpointermove={onActivity} />

<div
	bind:this={shell}
	class="relative flex h-dvh w-full flex-col overflow-hidden bg-black text-white"
	role="region"
	aria-label="Video player"
	tabindex="-1"
>
	<div bind:this={ambientEl} class="pointer-events-none absolute inset-0 z-0 transition-[background] duration-[2500ms]" aria-hidden="true"></div>

	<!-- Stage -->
	<div
		class="relative z-10 flex-1"
		role="button"
		tabindex="0"
		aria-label={snap.status === 'playing' ? 'Pause video' : 'Play video'}
		onclick={onStageClick}
		ondblclick={onStageDoubleClick}
		onkeydown={(event) => {
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				toggle();
			}
		}}
	>
		<video
			bind:this={video}
			class="pointer-events-none h-full w-full object-contain"
			playsinline
			preload="auto"
			crossorigin="anonymous"
		></video>

		<!-- Poster stays on screen until the first decoded frame lands. -->
		<div
			class="pointer-events-none absolute inset-0 transition-opacity duration-500
				{snap.status === 'playing' || snap.currentTime > 0 ? 'opacity-0' : 'opacity-100'}"
			style:background-image={poster || undefined}
			style:background-size="cover"
			style:background-position="center"
			aria-hidden="true"
		>
			<div class="absolute inset-0 bg-black/35"></div>
			<div class="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent"></div>
		</div>

		{#if embedUrl}
			<iframe
				src={embedUrl}
				title={title}
				class="absolute inset-0 h-full w-full"
				sandbox="allow-scripts allow-same-origin allow-presentation"
				allow="encrypted-media; fullscreen"
				allowfullscreen
			></iframe>
		{/if}

		{#if !started}
			<div class="absolute inset-0 grid place-items-center">
				<button
					type="button"
					onclick={(event) => {
						event.stopPropagation();
						void begin();
					}}
					class="group grid size-[76px] place-items-center rounded-full bg-white/95 text-black
						shadow-[0_20px_60px_-18px_rgba(0,0,0,0.9)] transition-transform duration-200
						hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
					aria-label="Play"
				>
					<Play size={27} fill="currentColor" strokeWidth={0} class="ml-1" />
				</button>
			</div>
		{/if}

		{#if isLoading}
			<div class="pointer-events-none absolute inset-0 grid place-items-center">
				<div class="grid size-14 place-items-center rounded-full bg-black/45 backdrop-blur-sm">
					<Loader2 size={26} class="animate-spin text-white/85" />
				</div>
			</div>
		{/if}

		{#if seekHint}
			<div
				class="pointer-events-none absolute top-1/2 -translate-y-1/2 {seekHint.side === 'left' ? 'left-[12%]' : 'right-[12%]'}"
			>
				<div class="flex flex-col items-center gap-1 text-white/90">
					<div class="grid size-[72px] place-items-center rounded-full bg-black/45 backdrop-blur-sm">
						{#if seekHint.side === 'left'}<RotateCcw size={26} />{:else}<RotateCw size={26} />{/if}
					</div>
					<span class="text-[11px] font-medium tabular">10s</span>
				</div>
			</div>
		{/if}

		{#if error}
			<div class="absolute inset-0 grid place-items-center bg-black/75 px-6 backdrop-blur-sm">
				<div class="max-w-sm text-center">
					<AlertTriangle size={26} class="mx-auto mb-2.5 text-danger" />
					<p class="text-[15px] font-medium text-white">Playback stopped</p>
					<p class="mt-1 text-[12.5px] leading-relaxed text-white/60">{error.message}</p>
					{#if error.retryable}
						<button
							type="button"
							onclick={(event) => {
								event.stopPropagation();
								void retry();
							}}
							class="mt-4 rounded-pill bg-white px-4 py-2 text-[12.5px] font-medium text-black transition hover:bg-white/90"
						>
							Try again
						</button>
					{/if}
				</div>
			</div>
		{/if}
	</div>

	<!-- Top bar -->
	<div
		data-player-bar="top"
		class="absolute inset-x-0 top-0 z-30 flex items-center gap-3 bg-gradient-to-b from-black/85 via-black/40 to-transparent
			px-3 pb-10 pt-3 transition-opacity duration-200 sm:px-5
			{controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}"
	>
		<IconButton label="Back to details" onclick={() => onback?.()}>
			<ChevronLeft size={19} />
		</IconButton>
		<div class="min-w-0">
			<p class="truncate text-[13.5px] font-medium text-white">{title}</p>
			{#if subtitle}
				<p class="truncate text-[11.5px] text-white/55">{subtitle}</p>
			{/if}
		</div>
		{#if live}
			<span class="ml-auto flex items-center gap-1.5 rounded-pill bg-black/40 px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-white/80 backdrop-blur">
				<span class="size-1.5 rounded-full bg-accent"></span> Live
			</span>
		{/if}
	</div>

	<!-- Bottom chrome -->
	<div
		data-player-bar="bottom"
		class="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/60 to-transparent
			px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-14 transition-opacity duration-200 sm:px-5 sm:pb-4
			{controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}"
	>
		{#if !live}
			<Scrubber
				current={snap.currentTime}
				duration={snap.duration}
				buffered={snap.buffered}
				onSeek={seek}
				onScrubStart={showControls}
			/>
		{:else}
			<div class="flex h-6 items-center">
				<div class="h-1.5 w-full rounded-pill bg-white/15">
					<div class="h-full w-full rounded-pill bg-gradient-to-r from-accent/40 to-accent"></div>
				</div>
			</div>
		{/if}

		<div class="mt-1 flex items-center gap-1">
			<IconButton label={snap.status === 'playing' ? 'Pause' : 'Play'} onclick={toggle}>
				{#if snap.status === 'playing'}<Pause size={20} fill="currentColor" strokeWidth={0} />{:else}<Play size={20} fill="currentColor" strokeWidth={0} />{/if}
			</IconButton>

			{#if !live}
				<div class="hidden items-center gap-0.5 sm:flex">
					<IconButton label="Back 10 seconds" onclick={() => seekBy(-10)}>
						<RotateCcw size={17} />
					</IconButton>
					<IconButton label="Forward 10 seconds" onclick={() => seekBy(10)}>
						<RotateCw size={17} />
					</IconButton>
				</div>
			{/if}

			<div class="hidden sm:block">
				<VolumeControl
					volume={snap.volume}
					muted={snap.muted}
					onChange={(value) => engine?.setVolume(value)}
					onMute={(muted) => engine?.setMuted(muted)}
				/>
			</div>

			<span class="ml-1 text-[11.5px] tabular text-white/70">
				{#if live}
					<button
						type="button"
						onclick={goLive}
						class="flex items-center gap-1.5 rounded-pill px-1.5 py-0.5 text-accent transition hover:bg-white/10"
						title="Jump to the live edge"
					>
						<span class="size-1.5 rounded-full bg-accent"></span>
						{progressLabel}
					</button>
				{:else}
					{progressLabel}
				{/if}
			</span>

			<div class="ml-auto flex items-center gap-0.5">
			<IconButton label="Share" onclick={share}>
				<Share2 size={17} />
			</IconButton>
				{#if seasons.length > 0 && onselectepisode}
					<IconButton
						label="Episodes"
						active={episodesOpen}
						onclick={() => {
							episodesOpen = !episodesOpen;
							settingsOpen = false;
							showControls();
						}}
					>
						<ListVideo size={17} />
					</IconButton>
				{/if}
				<div class="relative">
					<IconButton
						label="Playback settings"
						active={settingsOpen}
						onclick={() => {
							settingsOpen = !settingsOpen;
							showControls();
						}}
					>
						<Settings2 size={17} />
					</IconButton>

					{#if settingsOpen}
						<button
							type="button"
							class="fixed inset-0 z-30 cursor-default"
							aria-label="Close settings"
							onclick={() => (settingsOpen = false)}
						></button>
						<div class="absolute bottom-11 right-0 z-40">
							<SettingsMenu
								rate={snap.rate}
								levels={snap.levels}
								activeLevel={snap.activeLevel}
								autoLevel={snap.autoLevel}
								textTracks={snap.textTracks}
								textTrack={snap.textTrack}
								onRate={(rate) => engine?.setRate(rate)}
								onLevel={(index) => engine?.setLevel(index)}
								onTextTrack={(index) => engine?.setSubtitleTrack(index)}
							/>
						</div>
					{/if}
				</div>

				<div class="hidden sm:block">
					<IconButton label="Picture in picture" active={isPip} onclick={togglePip}>
						<PictureInPicture2 size={17} />
					</IconButton>
				</div>
				<IconButton label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'} onclick={toggleFullscreen}>
					{#if isFullscreen}<Minimize size={17} />{:else}<Maximize size={17} />{/if}
				</IconButton>
			</div>
		</div>
	</div>

	<!-- Episodes slide-over -->
	{#if episodesOpen && seasons.length > 0}
		<button
			type="button"
			class="absolute inset-0 z-30 cursor-default bg-black/40"
			aria-label="Close episodes"
			onclick={() => (episodesOpen = false)}
		></button>
		<aside
			class="absolute bottom-0 right-0 top-0 z-40 flex w-[min(88vw,360px)] flex-col border-l border-white/10
				bg-black/92 text-white shadow-2xl backdrop-blur-xl"
			aria-label="Episodes"
		>
			<header class="flex items-center justify-between border-b border-white/10 px-4 py-3">
				<p class="text-[13px] font-medium">Episodes</p>
				<IconButton label="Close episodes" size="sm" onclick={() => (episodesOpen = false)}>
					<X size={16} />
				</IconButton>
			</header>
			<div class="min-h-0 flex-1 overflow-y-auto px-2 py-2">
				{#each seasons as [season, list] (season)}
					<p class="px-2 pb-1 pt-2 text-[10px] font-medium uppercase tracking-[0.14em] text-white/40">
						Season {season}
					</p>
					{#each list as episode (episode.id)}
						<button
							type="button"
							onclick={() => {
								episodesOpen = false;
								onselectepisode?.(episode.id);
							}}
							class="flex w-full items-baseline gap-3 rounded-lg px-2 py-2 text-left transition
								{episode.id === currentEpisodeId
								? 'bg-white/10 text-white'
								: 'text-white/70 hover:bg-white/8 hover:text-white'}"
						>
							<span class="w-7 shrink-0 text-right text-[11px] tabular text-white/40">
								{episode.episodeNumber}
							</span>
							<span class="min-w-0 flex-1 truncate text-[12.5px]">{episode.name}</span>
							{#if episode.id === currentEpisodeId}
								<span class="size-1.5 shrink-0 rounded-full bg-accent"></span>
							{/if}
						</button>
					{/each}
				{/each}
			</div>
		</aside>
	{/if}

	<!-- Up next -->
	{#if nextIn !== null}
		<div class="absolute bottom-24 right-3 z-40 w-[280px] rounded-xl border border-white/10 bg-black/85 p-3.5 shadow-2xl backdrop-blur-xl sm:right-5 sm:bottom-28">
			<p class="text-[10px] font-medium uppercase tracking-[0.14em] text-white/45">Up next in {nextIn}s</p>
			<p class="mt-1 truncate text-[13px] font-medium text-white">{upNextLabel}</p>
			<div class="mt-3 flex items-center gap-2">
				<button
					type="button"
					onclick={() => {
						cancelNext();
						if (nextEpisode) onselectepisode?.(nextEpisode.id);
						else onnext?.();
					}}
					class="rounded-pill bg-white px-3 py-1.5 text-[11.5px] font-medium text-black"
				>
					Play now
				</button>
				<button
					type="button"
					onclick={cancelNext}
					class="rounded-pill px-3 py-1.5 text-[11.5px] text-white/70 transition hover:bg-white/10 hover:text-white"
				>
					Cancel
				</button>
			</div>
		</div>
	{/if}

	<!-- Shortcuts -->
	{#if shortcutsOpen}
		<div class="absolute inset-0 z-50 grid place-items-center bg-black/70 px-6 backdrop-blur-sm" onclick={() => (shortcutsOpen = false)} role="presentation">
			<div class="w-full max-w-md rounded-2xl border border-white/10 bg-black/90 p-5 shadow-2xl" role="dialog" aria-label="Keyboard shortcuts">
				<div class="flex items-center justify-between">
					<p class="text-[13px] font-medium text-white">Keyboard shortcuts</p>
					<button type="button" class="text-[11.5px] text-white/50 hover:text-white" onclick={() => (shortcutsOpen = false)}>Close</button>
				</div>
				<dl class="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-[12px]">
					{#each [['Play / pause', 'Space, K'], ['Seek ±10 s', '← →, J L'], ['Volume', '↑ ↓'], ['Mute', 'M'], ['Fullscreen', 'F'], ['Picture in picture', 'P'], ['Shortcuts', '?']] as [label, keys] (label)}
						<div class="contents">
							<dt class="text-white/55">{label}</dt>
							<dd class="text-right font-medium text-white/85">{keys}</dd>
						</div>
					{/each}
				</dl>
				<div class="mt-5 flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-[11.5px] text-white/55">
					<Gauge size={14} class="text-accent" />
					Double-click the video to toggle fullscreen.
				</div>
			</div>
		</div>
	{/if}
</div>
