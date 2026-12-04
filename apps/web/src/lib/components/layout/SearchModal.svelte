<script lang="ts">
	import { Search, X, Loader2 } from '@lucide/svelte';
	import { fade, fly } from 'svelte/transition';
	import { BITFLIX_API_URL } from '$app/env/public';
	import type { LiveTitle } from '@bitflix/shared';
	import LiveTitleCard from '#lib/components/catalogue/LiveTitleCard.svelte';
	import { navState, closeSearch } from '#lib/design/nav.svelte';

	const BASE = BITFLIX_API_URL.replace(/\/$/, '');

	let query = $state('');
	let results = $state<LiveTitle[] | null>(null);
	let searching = $state(false);
	let failed = $state(false);
	let input = $state<HTMLInputElement | null>(null);

	const SUGGESTIONS = ['Dune', 'Arcane', 'Breaking Bad', 'Oppenheimer', 'Stranger Things', 'One Piece'];

	$effect(() => {
		if (!navState.searchOpen) return;
		// Focus after the panel mounts.
		requestAnimationFrame(() => input?.focus());
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') closeSearch();
		};
		window.addEventListener('keydown', onKey);
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			window.removeEventListener('keydown', onKey);
			document.body.style.overflow = previousOverflow;
		};
	});

	// Live search as you type, scoped to the modal.
	$effect(() => {
		const term = query.trim();
		if (term.length === 0) {
			results = null;
			searching = false;
			failed = false;
			return;
		}

		let cancelled = false;
		searching = true;
		failed = false;

		const timer = setTimeout(async () => {
			try {
				const res = await fetch(`${BASE}/api/v1/search?q=${encodeURIComponent(term)}`);
				if (!res.ok) throw new Error(String(res.status));
				const body = (await res.json()) as { items: LiveTitle[] };
				if (!cancelled) results = body.items;
			} catch {
				if (!cancelled) {
					results = [];
					failed = true;
				}
			} finally {
				if (!cancelled) searching = false;
			}
		}, 260);

		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	});

	const shown = $derived(results ?? []);
</script>

{#if navState.searchOpen}
	<div
		class="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 p-0 backdrop-blur-sm sm:p-6"
		role="dialog"
		aria-modal="true"
		aria-label="Search"
		tabindex="-1"
		transition:fade={{ duration: 180 }}
		onclick={(event) => {
			if (event.target === event.currentTarget) closeSearch();
		}}
		onkeydown={(event) => {
			if (event.key === 'Escape') closeSearch();
		}}
	>
		<div
			class="relative flex h-dvh w-full flex-col overflow-hidden bg-canvas
				sm:h-[min(78vh,720px)] sm:max-w-[840px] sm:rounded-[22px] sm:ring-1 sm:ring-hairline
				sm:shadow-[0_40px_120px_-30px_rgb(0_0_0/0.8)]"
			transition:fly={{ y: 24, duration: 220, opacity: 0 }}
		>
			<div class="flex items-center gap-3 border-b border-hairline px-4 py-3 sm:px-5">
				<div class="relative flex-1">
					<Search
						size={18}
						class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
					/>
					<input
						bind:this={input}
						type="search"
						bind:value={query}
						placeholder="Search films, series, cast…"
						autocomplete="off"
						class="h-11 w-full rounded-pill border border-hairline bg-raised pl-10 pr-4 text-[14px]
							text-primary placeholder:text-muted focus-visible:border-accent focus-visible:outline-none"
					/>
				</div>
				<button
					type="button"
					class="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors
						hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)] hover:text-primary"
					aria-label="Close search"
					onclick={closeSearch}
				>
					<X size={18} />
				</button>
			</div>

			<div class="flex-1 overflow-y-auto px-4 py-5 sm:px-5">
				{#if query.trim() === ''}
					<div class="flex flex-col gap-5">
						<div>
							<h2 class="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
								Suggestions
							</h2>
							<div class="flex flex-wrap gap-2">
								{#each SUGGESTIONS as suggestion (suggestion)}
									<button
										type="button"
										class="rounded-pill border border-hairline px-3.5 py-1.5 text-[12.5px] text-secondary
											transition-colors hover:border-strong hover:text-primary"
										onclick={() => (query = suggestion)}
									>
										{suggestion}
									</button>
								{/each}
							</div>
						</div>
						<p class="max-w-sm text-[12.5px] text-muted">
							Search across films and series. Press
							<kbd class="rounded border border-hairline px-1 text-[11px]">Esc</kbd>
							to close.
						</p>
					</div>
				{:else}
					<header class="mb-4 flex items-center gap-2">
						<h1 class="text-[14px] font-semibold">Results for “{query.trim()}”</h1>
						{#if searching}
							<Loader2 size={14} class="animate-spin text-muted" aria-label="Searching" />
						{/if}
					</header>

					{#if failed}
						<p class="py-10 text-center text-[13px] text-muted">Search is unavailable right now.</p>
					{:else if shown.length === 0 && !searching}
						<p class="py-10 text-center text-[13px] text-muted">
							No matches for “{query.trim()}”. Try a shorter phrase.
						</p>
					{:else}
						<div
							class="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4"
							onclick={() => closeSearch()}
							role="presentation"
						>
							{#each shown as title (title.id)}
								<LiveTitleCard {title} />
							{/each}
						</div>
					{/if}
				{/if}
			</div>
		</div>
	</div>
{/if}