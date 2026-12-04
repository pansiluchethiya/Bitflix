<script lang="ts">
	import { Home, Film, Tv, Radio, MoreHorizontal, History, Search, Settings, Bookmark } from '@lucide/svelte';
	import { page } from '$app/state';
	import { navState, openSearch } from '#lib/design/nav.svelte';

	const primary = [
		{ href: '/', label: 'Home', icon: Home },
		{ href: '/movies', label: 'Movies', icon: Film },
		{ href: '/series', label: 'Series', icon: Tv },
		{ href: '/live', label: 'Live', icon: Radio }
	];

	const overflow = [
		{ href: '/history', label: 'History', icon: History },
		{ href: '/my-list', label: 'My List', icon: Bookmark },
		{ href: '/settings', label: 'Settings', icon: Settings }
	];

	let open = $state(false);

	const active = (href: string) => (href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href));
</script>

<!-- iOS-style floating bar: detached pill, blurred, safe-area aware. -->
<nav
	class="fixed inset-x-0 bottom-0 z-50 flex justify-center pb-[max(env(safe-area-inset-bottom),10px)] pt-2
		transition-all duration-300 ease-[var(--ease-out)] md:hidden!
		{navState.footerVisible ? 'pointer-events-none translate-y-[150%] opacity-0' : ''}"
	aria-label="Primary"
>
	{#if open}
		<button
			type="button"
			class="fixed inset-0 -z-10 bg-black/40 backdrop-blur-[2px]"
			aria-label="Close menu"
			onclick={() => (open = false)}
		></button>

		<div
			class="absolute bottom-[calc(100%-2px)] left-1/2 w-[220px] -translate-x-1/2
				overflow-hidden rounded-[18px] border border-hairline bg-overlay/95 p-1.5
				shadow-[var(--shadow-overlay)] backdrop-blur-2xl"
		>
			{#each overflow as item (item.href)}
				<a
					href={item.href}
					onclick={() => (open = false)}
					class="flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-[13px] text-primary
						transition-colors hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)]"
				>
					<item.icon size={16} class="text-secondary" />
					{item.label}
				</a>
			{/each}
		</div>
	{/if}

	<div
		class="flex items-center gap-1 rounded-[26px] border border-[color-mix(in_oklch,white_10%,transparent)]
			bg-[color-mix(in_oklch,var(--surface-overlay)_78%,transparent)] px-1.5 py-1.5
			shadow-[0_12px_40px_-12px_rgb(0_0_0/0.85)] backdrop-blur-2xl"
	>
		{#each primary as item (item.href)}
			<a
				href={item.href}
				class="flex min-w-[56px] flex-col items-center gap-0.5 rounded-[20px] px-2 py-1.5
					transition-colors duration-150
					{active(item.href) ? 'text-accent' : 'text-muted'}"
				aria-current={active(item.href) ? 'page' : undefined}
			>
				<item.icon size={19} strokeWidth={active(item.href) ? 2.2 : 1.8} />
				<span class="text-[9.5px] font-medium tracking-wide">{item.label}</span>
			</a>
		{/each}

		<button
			type="button"
			class="flex min-w-[56px] flex-col items-center gap-0.5 rounded-[20px] px-2 py-1.5 text-muted
				transition-transform duration-150 active:scale-90"
			aria-label="Search"
			onclick={openSearch}
		>
			<Search size={19} strokeWidth={1.8} />
			<span class="text-[9.5px] font-medium tracking-wide">Search</span>
		</button>

		<button
			type="button"
			class="flex min-w-[56px] flex-col items-center gap-0.5 rounded-[20px] px-2 py-1.5 text-muted
				transition-transform duration-150 active:scale-90"
			aria-label="More"
			aria-expanded={open}
			onclick={() => (open = !open)}
		>
			<MoreHorizontal size={19} strokeWidth={1.8} />
			<span class="text-[9.5px] font-medium tracking-wide">More</span>
		</button>
	</div>
</nav>
