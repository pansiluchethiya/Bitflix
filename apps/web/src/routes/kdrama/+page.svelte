<script lang="ts">
	import BrowseView from '#lib/features/browse/BrowseView.svelte';
	let { data } = $props();
</script>

<BrowseView {data} />
