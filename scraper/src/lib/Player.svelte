<script>
  import { onMount, onDestroy } from 'svelte';
  export let src = '';
  export let subtitles = [];
  export let thumbnailVtt = null;

  let video;
  let hls;
  let playing = false;
  let muted = false;
  let volume = 1;
  let speed = 1;
  let currentTime = 0;
  let duration = 0;
  let quality = 'auto';
  let fullscreen = false;
  let pip = false;
  let captionOn = false;

  onMount(async () => {
    if (video && src) {
      const Hls = (await import('hls.js')).default;
      if (Hls.isSupported()) {
        hls = new Hls();
        hls.loadSource(src);
        hls.attachMedia(video);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = src;
      }
    }
    video?.addEventListener('timeupdate', () => currentTime = video.currentTime);
    video?.addEventListener('durationchange', () => duration = video.duration);
    video?.addEventListener('play', () => playing = true);
    video?.addEventListener('pause', () => playing = false);
  });

  onDestroy(() => { if (hls) hls.destroy(); });

  export function play() { video?.play(); }
  export function pause() { video?.pause(); }
  export function seek(t) { if (video) video.currentTime = t; }
  export function seekBy(d) { if (video) video.currentTime += d; }
  export function setVolume(v) { if (video) { volume = v; video.volume = v; } }
  export function setMuted(m) { if (video) { muted = m; video.muted = m; } }
  export function setSpeed(s) { if (video) { speed = s; video.playbackRate = s; } }
  export function setCaptions(on) { captionOn = on; }
  export function requestFullscreen() { video?.requestFullscreen?.(); fullscreen = true; }
  export function exitFullscreen() { document.exitFullscreen?.(); fullscreen = false; }
  export function requestPictureInPicture() { video?.requestPictureInPicture?.(); pip = true; }
  export function snapshot() { if (!video) return null; const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video,0,0); return c.toDataURL(); }
  async function share() {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title: 'Bitflix', url }); } catch {} }
    else { try { await navigator.clipboard.writeText(url); alert('Link copied'); } catch {} }
  }
  export function getState() { return { playing, currentTime, duration, volume, muted, speed, quality }; }
</script>

<div class="player">
  <video bind:this={video} controls playsinline></video>
  <div class="controls">
    <button on:click={playing?pause:play}>{playing?'Pause':'Play'}</button>
    <button on:click={() => seekBy(-10)}>-10s</button>
    <button on:click={() => seekBy(10)}>+10s</button>
    <input type="range" min="0" max={duration} step="0.1" bind:value={currentTime} on:input={() => seek(currentTime)} />
    <span>{Math.floor(currentTime)}/{Math.floor(duration)}s</span>
    <button on:click={() => setMuted(!muted)}>{muted?'Unmute':'Mute'}</button>
    <select bind:value={speed} on:change={() => setSpeed(speed)}>
      <option value={0.5}>0.5x</option>
      <option value={1}>1x</option>
      <option value={1.5}>1.5x</option>
      <option value={2}>2x</option>
    </select>
    <button on:click={requestFullscreen}>Fullscreen</button>
    <button on:click={requestPictureInPicture}>PiP</button>
    <button on:click={share}>Share</button>
  </div>
  {#if subtitles.length}
    <div class="subs">
      {#each subtitles as s}<button on:click={() => setCaptions(true)}>{s.lang||'sub'}</button>{/each}
    </div>
  {/if}
  {#if thumbnailVtt}<div class="thumb">Thumbnail VTT: {thumbnailVtt}</div>{/if}
</div>

<style>
  .player { width: 100%; max-width: 900px; }
  video { width: 100%; background: #000; }
  .controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 8px; }
  .subs, .thumb { margin-top: 8px; font-size: 12px; }
</style>
