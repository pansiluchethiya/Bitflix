<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Player from '#lib/components/player/Player.svelte';
	import { artworkDataUri } from '#lib/design/artwork';
	import {
		createLivePlaybackSession,
		createPlaybackSession,
		reportProgress,
		warmPlayback
	} from '#lib/services/playback';

	let { data } = $props();

	const title = $derived(data.title);
	const episode = $derived(data.currentEpisode);
	const live = $derived(data.live === true);
	const channel = $derived(data.channel);
	const playback = $derived(
		(data as { playback?: { tmdbId: string; mediaType: 'movie' | 'tv' } | null }).playback ?? null
	);

	const poster = $derived(artworkDataUri({ seed: `${title.id}:backdrop`, ratio: 'backdrop' }));

	const year = $derived('year' in title ? title.year : null);

	const subtitle = $derived(
		live
			? channel?.now
				? `LIVE · ${channel.now.title}`
				: 'Live TV'
			: episode
				? `S${episode.seasonNumber}E${episode.episodeNumber} · ${episode.name}`
				: year
					? String(year)
					: ''
	);

	let sessionId = $state<string | null>(null);

	// Resolve the stream while the user is still on the page so the click on
	// Play only pays for the cached lookup, not the upstream scrape.
	onMount(() => {
		if (live) return;
		if (playback) {
			warmPlayback({
				tmdbId: playback.tmdbId,
				mediaType: playback.mediaType,
				titleId: title.id
			});
		} else {
			warmPlayback({ titleId: title.id, episodeId: episode?.id ?? null });
		}
	});

	async function loader() {
		if (live && channel) {
			const session = await createLivePlaybackSession(channel.id);
			sessionId = session.id;
			return { manifestUrl: session.manifestUrl, startPosition: 0 };
		}

		const session = playback
			? await createPlaybackSession({
					titleId: title.id,
					tmdbId: playback.tmdbId,
					mediaType: playback.mediaType,
					position: 0
				})
			: await createPlaybackSession({
					titleId: title.id,
					episodeId: episode?.id ?? null,
					position: 0
				});

		sessionId = session.id;
		return {
			manifestUrl: session.manifestUrl,
			startPosition: session.startPosition ?? 0,
			subtitles: session.subtitles ?? []
		};
	}

	function back() {
		void goto(live ? '/live' : title.slug ? `/title/${title.slug}` : '/');
	}

	function selectEpisode(id: string) {
		if (id === episode?.id) return;
		const url = new URL(location.href);
		url.searchParams.set('ep', id);
		void goto(url);
	}

	function progress(position: number, duration: number, state: 'playing' | 'paused' | 'ended') {
		if (sessionId) reportProgress(sessionId, position, duration, state);
	}
</script>

<svelte:head>
	<title>{title.name} — Bitflix</title>
</svelte:head>

{#key episode?.id ?? title.id}
	<Player
		title={title.name}
		{subtitle}
		{poster}
		{live}
		autoplay
		{loader}
		episodes={data.episodes}
		currentEpisodeId={episode?.id ?? null}
		onselectepisode={selectEpisode}
		onback={back}
		onprogress={progress}
	/>
{/key}
