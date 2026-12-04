<script lang="ts">
	import type { Snippet } from 'svelte';

	type Variant = 'primary' | 'secondary' | 'ghost';
	type Size = 'sm' | 'md' | 'lg';

	let {
		variant = 'primary',
		size = 'md',
		href,
		disabled = false,
		onclick,
		children,
		title,
		ariaLabel,
		class: className = ''
	}: {
		variant?: Variant;
		size?: Size;
		href?: string;
		disabled?: boolean;
		onclick?: (event: MouseEvent) => void;
		children: Snippet;
		title?: string;
		ariaLabel?: string;
		class?: string;
	} = $props();

	const base =
		'relative inline-flex select-none items-center justify-center gap-2 rounded-pill font-medium ' +
		'transition-[transform,background-color,color,opacity] duration-150 ease-[var(--ease-out)] ' +
		'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40';

	const variants: Record<Variant, string> = {
		primary:
			'bg-accent text-on-accent hover:bg-accent-hover shadow-[0_8px_24px_-12px_var(--accent-glow)]',
		secondary:
			'bg-[color-mix(in_oklch,var(--text-primary)_12%,transparent)] text-primary ' +
			'hover:bg-[color-mix(in_oklch,var(--text-primary)_20%,transparent)] backdrop-blur-sm',
		ghost: 'text-secondary hover:bg-[color-mix(in_oklch,var(--text-primary)_8%,transparent)] hover:text-primary'
	};

	const sizes: Record<Size, string> = {
		sm: 'h-9 px-3.5 text-[13px]',
		md: 'h-11 px-5 text-sm',
		lg: 'h-12 px-6 text-[15px]'
	};

	const cls = $derived(`${base} ${variants[variant]} ${sizes[size]} ${className}`);
</script>

{#if href && !disabled}
	<a {href} class={cls} {title} aria-label={ariaLabel}>
		{@render children()}
	</a>
{:else}
	<button type="button" class={cls} {disabled} {onclick} {title} aria-label={ariaLabel}>
		{@render children()}
	</button>
{/if}
