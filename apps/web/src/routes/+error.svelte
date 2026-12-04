<script lang="ts">
	import { page } from '$app/state';

	const status = $derived(page.status);
	const message = $derived(page.error?.message ?? 'Something went wrong');

	const copy: Record<number, { title: string; body: string }> = {
		404: {
			title: 'This page does not exist',
			body: 'The link may be broken, or the title may have left the catalogue.'
		},
		500: {
			title: 'Something broke on our side',
			body: 'The page failed to load. Trying again usually works.'
		},
		503: {
			title: 'Catalogue unavailable',
			body: 'Bitflix cannot reach its API right now. Check that the API service is running.'
		}
	};

	const info = $derived(copy[status] ?? { title: message, body: 'An unexpected error occurred.' });
</script>

<svelte:head><title>{status} — Bitflix</title></svelte:head>

<section class="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-32 text-center">
	<p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent tabular">{status}</p>
	<h1 class="text-[22px] font-semibold tracking-[-0.01em]">{info.title}</h1>
	<p class="text-[13px] leading-relaxed text-secondary">{info.body}</p>
	<a href="/" class="mt-1 rounded-pill bg-accent px-4 py-2 text-[13px] font-medium text-on-accent">
		Back to Home
	</a>
</section>
