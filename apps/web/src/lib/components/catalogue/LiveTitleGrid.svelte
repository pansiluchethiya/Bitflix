<script lang="ts">
	import type { LiveTitle } from '@bitflix/shared';
	import LiveTitleCard from './LiveTitleCard.svelte';

	let { items }: { items: LiveTitle[] } = $props();
</script>

<div
	class="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
>
	{#each items as title (title.id)}
		<LiveTitleCard {title} />
	{/each}
</div>