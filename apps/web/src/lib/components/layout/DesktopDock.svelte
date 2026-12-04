<script lang="ts">
	import { Home, Film, Tv, Radio, Bookmark, Search, Sun, Moon } from '@lucide/svelte';
	import { page } from '$app/state';
	import { theme } from '#lib/design/theme.svelte';
	import { navState, openSearch } from '#lib/design/nav.svelte';

	const links = [
		{ href: '/', label: 'Home', icon: Home },
		{ href: '/movies', label: 'Movies', icon: Film },
		{ href: '/series', label: 'Series', icon: Tv },
		{ href: '/live', label: 'Live TV', icon: Radio },
		{ href: '/my-list', label: 'My List', icon: Bookmark }
	];

	const active = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
</script>

<!-- Desktop dock: the pill from the top re-emerges at the bottom on scroll. -->
<nav
	class="pointer-events-none fixed inset-x-0 bottom-0 z-50 hidden justify-center pb-5 md:flex"
	aria-label="Sections"
>
	<div
		class="pointer-events-auto flex items-center gap-0.5 rounded-full border border-[color-mix(in_oklch,white_10%,transparent)]
			bg-[color-mix(in_oklch,var(--surface-overlay)_80%,transparent)] p-1.5
			shadow-[0_18px_50px_-18px_rgb(0_0_0/0.9)] backdrop-blur-2xl
			transition-all duration-300 ease-[var(--ease-out)]
			{navState.scrolled && !navState.footerVisible ? 'translate-y-0 opacity-100' : 'translate-y-[160%] opacity-0'}"
	>
		{#each links as item (item.href)}
			<a
				href={item.href}
				class="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-medium
					transition-colors duration-150
					{active(item.href)
						? 'bg-[color-mix(in_oklch,var(--accent)_16%,transparent)] text-accent'
						: 'text-secondary hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)] hover:text-primary'}"
				aria-current={active(item.href) ? 'page' : undefined}
			>
				<item.icon size={15} strokeWidth={active(item.href) ? 2.2 : 1.8} />
				{item.label}
			</a>
		{/each}

		<span class="mx-1 h-5 w-px bg-[var(--border-hairline)]"></span>

		<button
			type="button"
			class="grid size-9 place-items-center rounded-full text-muted transition-colors
				hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)] hover:text-primary"
			aria-label="Search"
			onclick={openSearch}
		>
			<Search size={16} />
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
	</div>
</nav>
