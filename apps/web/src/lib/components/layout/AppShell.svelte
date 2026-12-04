<script lang="ts">
	import type { Snippet } from 'svelte';
	import Header from './Header.svelte';
	import BottomBar from './BottomBar.svelte';
	import DesktopDock from './DesktopDock.svelte';
	import SearchModal from './SearchModal.svelte';
	import { page } from '$app/state';
	import { theme } from '#lib/design/theme.svelte';
	import { installNavScroll, navState, observeFooter } from '#lib/design/nav.svelte';

	let { children }: { children: Snippet } = $props();

	let footerEl = $state<HTMLElement | null>(null);

	// Restore the user's theme/accent after hydration; SSR uses the dark default.
	$effect(() => {
		theme.load();
		theme.apply();
		return installNavScroll();
	});

	$effect(() => {
		if (footerEl) return observeFooter(footerEl);
	});

	const links = [
		{ href: '/', label: 'Home' },
		{ href: '/movies', label: 'Movies' },
		{ href: '/series', label: 'Series' },
		{ href: '/live', label: 'Live TV' },
		{ href: '/my-list', label: 'My List' }
	];

	// The player owns the whole viewport; site chrome would steal its height.
	const chromeless = $derived(page.url.pathname.startsWith('/watch'));
</script>

{#if chromeless}
	{@render children()}
{:else}
<div class="flex min-h-dvh flex-col bg-canvas">
	<Header />
	<main class="flex-1 pb-24 md:pb-28">
		{@render children()}
	</main>

	<footer
		bind:this={footerEl}
		class="border-t border-hairline px-[var(--page-gutter)] pb-[max(env(safe-area-inset-bottom),12px)] pt-6 md:pb-6"
	>
		<div class="mx-auto w-full max-w-[1120px]">
			<nav
				class="mb-5 flex justify-center overflow-hidden transition-all duration-300 ease-[var(--ease-out)]
					{navState.footerVisible ? 'max-h-16 translate-y-0 opacity-100' : 'max-h-0 translate-y-3 opacity-0'}"
				aria-label="Footer"
				aria-hidden={!navState.footerVisible}
			>
				<div
					class="flex items-center gap-0.5 rounded-full border border-hairline bg-raised/90 p-1.5
						shadow-[0_12px_36px_-18px_rgb(0_0_0/0.5)] backdrop-blur-xl"
				>
					{#each links as link (link.href)}
						<a
							href={link.href}
							class="rounded-pill px-3.5 py-2 text-[12.5px] font-medium text-secondary
								transition-colors hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)] hover:text-primary"
						>
							{link.label}
						</a>
					{/each}
				</div>
			</nav>

			<div class="flex items-center justify-between gap-4">
				<span class="text-[12px] text-muted">© 2026 Bitflix</span>

				<div class="flex items-center gap-1">
					<a
						href="/credits"
						class="rounded-pill px-2.5 py-1.5 text-[12px] text-muted transition-colors hover:text-primary"
					>
						Credits
					</a>
					<a
						href="https://github.com/pansiluchethiya/Bitflix"
						target="_blank"
						rel="noreferrer"
						class="grid size-8 place-items-center rounded-full text-muted transition-colors
							hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)] hover:text-primary"
						aria-label="GitHub"
					>
						<svg viewBox="0 0 24 24" fill="currentColor" class="size-4" aria-hidden="true">
							<path
								d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.17c-3.2.7-3.88-1.54-3.88-1.54-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z"
							/>
						</svg>
					</a>
					<a
						href="https://instagram.com/pansilulu"
						target="_blank"
						rel="noreferrer"
						class="grid size-8 place-items-center rounded-full text-muted transition-colors
							hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)] hover:text-primary"
						aria-label="Instagram"
					>
						<svg viewBox="0 0 24 24" fill="currentColor" class="size-4" aria-hidden="true">
							<path
								d="M12 2.2c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41-.56-.22-.96-.48-1.38-.9-.42-.42-.68-.82-.9-1.38-.16-.42-.36-1.06-.41-2.23-.06-1.27-.07-1.65-.07-4.85s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41 1.27-.06 1.65-.07 4.85-.07zm0 3.3a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm0 10.7a4.2 4.2 0 1 1 0-8.4 4.2 4.2 0 0 1 0 8.4zm6.8-10.9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z"
							/>
						</svg>
					</a>
				</div>
			</div>
		</div>
	</footer>

	<BottomBar />
	<DesktopDock />
	<SearchModal />
</div>
{/if}