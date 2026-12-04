<script lang="ts">
	import { Search, Sun, Moon } from '@lucide/svelte';
		import { theme } from '#lib/design/theme.svelte';
	import { navState, openSearch } from '#lib/design/nav.svelte';

	const links = [
		{ href: '/', label: 'Home' },
		{ href: '/movies', label: 'Movies' },
		{ href: '/series', label: 'Series' },
		{ href: '/live', label: 'Live TV' },
		{ href: '/my-list', label: 'My List' }
	];

	$effect(() => {
		const onKey = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault();
				openSearch();
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
</script>

<header class="sticky top-0 z-50">
	<div
		class="mx-auto flex h-[var(--header-height)] items-center gap-3 px-[var(--page-gutter)]
			transition-all duration-300 ease-[var(--ease-out)]
			sm:my-2 sm:h-[54px] sm:max-w-[min(1120px,calc(100%_-_2rem))] sm:rounded-full
			sm:border sm:border-hairline sm:bg-[color-mix(in_oklch,var(--surface-canvas)_78%,transparent)]
			sm:px-3 sm:shadow-[0_10px_30px_-18px_rgb(0_0_0/0.55)] sm:backdrop-blur-2xl
			{navState.scrolled ? 'sm:pointer-events-none sm:-translate-y-[170%] sm:opacity-0' : ''}"
	>
		<a href="/" class="flex shrink-0 items-center gap-2.5" aria-label="Bitflix home">
			<svg width="24" height="24" viewBox="0 0 40 40" fill="none" aria-hidden="true">
				<rect x="1" y="1" width="38" height="38" rx="11" stroke="var(--accent)" stroke-opacity="0.45" />
				<path d="M14 12.5v15l11-7.5-11-7.5Z" fill="var(--accent)" />
				<path d="M27.5 14v12" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" />
			</svg>
			<span class="text-[17px] font-semibold tracking-[-0.02em]">Bitflix</span>
		</a>

		<nav class="hidden items-center gap-0.5 md:flex" aria-label="Primary">
			{#each links as link (link.href)}
				<a
					href={link.href}
					class="rounded-pill px-3 py-1.5 text-[13px] font-medium text-secondary
						transition-colors duration-150 hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)]
						hover:text-primary"
				>
					{link.label}
				</a>
			{/each}
		</nav>

		<div class="ml-auto flex items-center gap-1.5">
			<!-- Collapsed search pill that expands on hover/focus (desktop). -->
			<button
				type="button"
				class="group/search flex h-9 w-9 items-center gap-2 overflow-hidden rounded-pill px-2.5
					text-muted ring-1 ring-hairline transition-[width,color,background-color]
					duration-300 ease-[var(--ease-out)] hover:text-primary hover:ring-strong
					md:w-9 md:hover:w-[188px] md:focus-within:w-[188px]"
				aria-label="Search"
				onclick={openSearch}
			>
				<Search size={16} class="shrink-0" />
				<span
					class="hidden w-0 shrink-0 truncate whitespace-nowrap text-[12.5px] opacity-0
						transition-[width,opacity] duration-300 ease-[var(--ease-out)]
						md:inline-block md:group-hover/search:w-[128px] md:group-hover/search:opacity-100
						md:group-focus-within/search:w-[128px] md:group-focus-within/search:opacity-100"
				>
					Search titles, cast…
				</span>
				<kbd
					class="hidden shrink-0 rounded border border-hairline px-1 text-[10.5px] font-medium
						text-muted md:inline-block md:group-hover/search:hidden"
				>
					⌘K
				</kbd>
			</button>

			<button
				type="button"
				class="grid size-9 place-items-center rounded-full text-muted transition-colors
					hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)] hover:text-primary"
				aria-label="Toggle theme"
				onclick={() => theme.toggle()}
			>
				{#if theme.resolved === 'dark'}
					<Sun size={16} />
				{:else}
					<Moon size={16} />
				{/if}
			</button>

			<button
				type="button"
				class="hidden size-8 rounded-full ring-1 ring-strong sm:block"
				style:background="linear-gradient(140deg, var(--accent), color-mix(in oklch, var(--accent) 30%, #000))"
				aria-label="Profile"
			></button>
		</div>
	</div>
</header>