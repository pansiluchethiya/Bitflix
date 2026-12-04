<script lang="ts">
	import type { TitleSummary } from '@bitflix/shared';
	import TitleCard from './TitleCard.svelte';

	let { items }: { items: TitleSummary[] } = $props();
</script>

<div
	class="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
>
	{#each items as item (item.id)}
		<TitleCard title={item} />
	{/each}
</div>
