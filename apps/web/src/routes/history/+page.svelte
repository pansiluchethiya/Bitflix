<script lang="ts">
	import { History } from '@lucide/svelte';
</script>

<svelte:head><title>History — Bitflix</title></svelte:head>

<section class="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-28 text-center">
	<span class="grid size-14 place-items-center rounded-full bg-raised ring-1 ring-hairline">
		<History size={22} class="text-muted" />
	</span>
	<h1 class="text-[20px] font-semibold tracking-[-0.01em]">Nothing watched yet</h1>
	<p class="text-[13px] leading-relaxed text-secondary">
		Films, episodes and live channels you watch will appear here, with resume positions kept per
		profile.
	</p>
	<a
		href="/"
		class="mt-1 rounded-pill bg-accent px-4 py-2 text-[13px] font-medium text-on-accent"
	>
		Go to Home
	</a>
</section>
