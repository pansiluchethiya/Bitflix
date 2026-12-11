<script>
  import Player from '$lib/Player.svelte';
  let tmdbId = '550';
  let type = 'movie';
  let streams = [];
  let loading = false;
  let error = '';
  let selected = null;

  async function load() {
    loading = true; error = '';
    try {
      const r = await fetch(`/api/streams/${type}/${tmdbId}`);
      const d = await r.json();
      const priority = ['rive', 'vidlink', 'dahmermovies', 'showbox'];
      streams = (d.streams || []).sort((a, b) => priority.indexOf(a.provider) - priority.indexOf(b.provider));
      if (streams.length) selected = streams[0];
    } catch (e) { error = e.message; }
    loading = false;
  }
</script>

<h1>Scraper Player</h1>
<input bind:value={type} placeholder="movie|series" />
<input bind:value={tmdbId} placeholder="TMDB ID" />
<button on:click={load} disabled={loading}>{loading ? 'Loading...' : 'Load'}</button>
{#if error}<p>{error}</p>{/if}
<ul>
  {#each streams as s, i}
    <li><button on:click={() => selected = s}>{s.provider} - {s.quality}</button></li>
  {/each}
</ul>
{#if selected}
  <Player src={selected.url} subtitles={selected.subtitles || []} thumbnailVtt={selected.thumbnailVtt} />
{/if}
