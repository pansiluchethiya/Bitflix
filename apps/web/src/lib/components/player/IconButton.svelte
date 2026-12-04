<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		label: string;
		onclick?: () => void;
		active?: boolean;
		size?: 'sm' | 'md';
		children: Snippet;
	};

	let { label, onclick, active = false, size = 'md', children }: Props = $props();
</script>

<button
	type="button"
	{onclick}
	aria-label={label}
	aria-pressed={active || undefined}
	class="grid place-items-center rounded-full text-white/80 transition
		hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2
		focus-visible:outline-white/70 {size === 'sm' ? 'size-8' : 'size-9'}"
>
	{@render children()}
</button>
