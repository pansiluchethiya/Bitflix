<script lang="ts">
	import { Bookmark } from '@lucide/svelte';
</script>

<svelte:head><title>My List — Bitflix</title></svelte:head>

<section class="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-28 text-center">
	<span class="grid size-14 place-items-center rounded-full bg-raised ring-1 ring-hairline">
		<Bookmark size={22} class="text-muted" />
	</span>
	<h1 class="text-[20px] font-semibold tracking-[-0.01em]">Your list is empty</h1>
	<p class="text-[13px] leading-relaxed text-secondary">
		Add films and series with the + button on any card. Saved titles sync across devices once
		accounts arrive in beta.
	</p>
	<a
		href="/movies"
		class="mt-1 rounded-pill bg-accent px-4 py-2 text-[13px] font-medium text-on-accent"
	>
		Browse movies
	</a>
</section>
