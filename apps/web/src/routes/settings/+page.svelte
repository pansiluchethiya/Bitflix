<script lang="ts">
	import { Sun, Moon, Monitor, Check, AlertTriangle } from '@lucide/svelte';
	import {
		theme,
		ACCENT_PRESETS,
		contrastRatio,
		isAccessibleAccent,
		type AccentPreset
	} from '#lib/design/theme.svelte';

	const modes = [
		{ value: 'dark', label: 'Dark', icon: Moon },
		{ value: 'light', label: 'Light', icon: Sun },
		{ value: 'system', label: 'System', icon: Monitor }
	] as const;

	let custom = $state('#f2a33c');

	const canvas = $derived(theme.resolved === 'dark' ? '#000000' : '#fbfbfc');
	const customAccessible = $derived(isAccessibleAccent(custom, canvas));
	const customContrast = $derived(contrastRatio(custom, canvas).toFixed(1));

	function choosePreset(preset: AccentPreset) {
		theme.setPreset(preset);
		custom = ACCENT_PRESETS[preset].value;
	}

	function applyCustom() {
		if (customAccessible) theme.setCustom(custom);
	}

	const toggles = [
		{ key: 'autoplayNext', label: 'Autoplay next episode', hint: 'Starts the next episode when one ends.' },
		{ key: 'autoplayPreviews', label: 'Autoplay previews', hint: 'Plays trailers while browsing rows.' },
		{ key: 'ambientLighting', label: 'Ambient lighting', hint: 'Bleeds the video colour around the player.' }
	] as const;

	let prefs = $state<Record<string, boolean>>({
		autoplayNext: true,
		autoplayPreviews: false,
		ambientLighting: true
	});
</script>

<svelte:head>
	<title>Settings — Bitflix</title>
</svelte:head>

<section class="mx-auto max-w-[820px] px-[var(--page-gutter)] pb-16 pt-8">
	<h1 class="text-[28px] font-semibold tracking-[-0.02em]">Settings</h1>
	<p class="mt-1 text-[13px] text-muted">Appearance and playback preferences are stored on this device.</p>

	<!-- Appearance -->
	<div class="mt-8 rounded-[var(--radius-lg)] border border-hairline p-5">
		<h2 class="text-[14px] font-semibold">Appearance</h2>

		<div class="mt-3.5 flex gap-2">
			{#each modes as mode (mode.value)}
				<button
					type="button"
					onclick={() => theme.setMode(mode.value)}
					class="flex flex-1 items-center justify-center gap-2 rounded-[var(--radius-sm)] border px-3 py-2.5
						text-[12.5px] font-medium transition-colors
						{theme.mode === mode.value
						? 'border-accent bg-accent/10 text-accent'
						: 'border-hairline text-secondary hover:border-strong hover:text-primary'}"
					aria-pressed={theme.mode === mode.value}
				>
					<mode.icon size={15} />
					{mode.label}
				</button>
			{/each}
		</div>

		<h3 class="mt-6 text-[13px] font-medium">Accent colour</h3>
		<p class="mt-0.5 text-[12px] text-muted">
			Used for actions, focus rings and playback progress.
		</p>

		<div class="mt-3 flex flex-wrap gap-2">
			{#each Object.entries(ACCENT_PRESETS) as [key, preset] (key)}
				<button
					type="button"
					onclick={() => choosePreset(key as AccentPreset)}
					class="flex items-center gap-2 rounded-pill border px-3 py-1.5 text-[12px] transition-colors
						{theme.accentPreset === key && !theme.accentCustom
						? 'border-strong text-primary'
						: 'border-hairline text-secondary hover:text-primary'}"
					aria-pressed={theme.accentPreset === key && !theme.accentCustom}
				>
					<span class="size-3.5 rounded-full" style:background={preset.value}></span>
					{preset.label}
					{#if theme.accentPreset === key && !theme.accentCustom}
						<Check size={12} />
					{/if}
				</button>
			{/each}
		</div>

		<!-- Custom picker with live contrast validation -->
		<div class="mt-4 flex flex-wrap items-center gap-3 rounded-[var(--radius-sm)] border border-hairline p-3">
			<input
				type="color"
				bind:value={custom}
				aria-label="Custom accent colour"
				class="size-9 cursor-pointer rounded-[7px] border border-hairline bg-transparent p-0.5"
			/>
			<div class="min-w-0 flex-1">
				<p class="text-[12.5px] font-medium">Custom accent</p>
				<p class="text-[11.5px] {customAccessible ? 'text-muted' : 'text-danger'}">
					Contrast {customContrast}:1 against the canvas
					{#if !customAccessible} — below AA, pick a brighter tone{/if}
				</p>
			</div>
			{#if !customAccessible}
				<AlertTriangle size={15} class="text-danger" />
			{/if}
			<button
				type="button"
				disabled={!customAccessible}
				onclick={applyCustom}
				class="rounded-pill bg-accent px-3.5 py-1.5 text-[12px] font-medium text-on-accent
					disabled:cursor-not-allowed disabled:opacity-40"
			>
				Apply
			</button>
		</div>

		<!-- Live preview strip -->
		<div class="mt-4 flex flex-wrap items-center gap-2.5">
			<span class="rounded-pill bg-accent px-3.5 py-1.5 text-[12px] font-medium text-on-accent">Primary</span>
			<span class="rounded-pill border border-accent px-3.5 py-1.5 text-[12px] font-medium text-accent">Outline</span>
			<span class="h-1.5 w-24 overflow-hidden rounded-pill bg-[color-mix(in_oklch,var(--text-primary)_14%,transparent)]">
				<span class="block h-full w-2/3 rounded-pill bg-accent"></span>
			</span>
			<span class="text-[12px] text-accent">Focus ring colour</span>
		</div>
	</div>

	<!-- Playback -->
	<div class="mt-5 rounded-[var(--radius-lg)] border border-hairline p-5">
		<h2 class="text-[14px] font-semibold">Playback</h2>
		<div class="mt-2 divide-y divide-[var(--border-hairline)]">
			{#each toggles as toggle (toggle.key)}
				<div class="flex items-center justify-between gap-4 py-3">
					<div>
						<p class="text-[13px] font-medium">{toggle.label}</p>
						<p class="text-[11.5px] text-muted">{toggle.hint}</p>
					</div>
					<button
						type="button"
						role="switch"
						aria-checked={prefs[toggle.key]}
						aria-label={toggle.label}
						onclick={() => (prefs[toggle.key] = !prefs[toggle.key])}
						class="relative h-6 w-10 shrink-0 rounded-pill transition-colors duration-150
							{prefs[toggle.key] ? 'bg-accent' : 'bg-[color-mix(in_oklch,var(--text-primary)_18%,transparent)]'}"
					>
						<span
							class="absolute top-0.5 size-5 rounded-full bg-white transition-transform duration-150
								{prefs[toggle.key] ? 'translate-x-[18px]' : 'translate-x-0.5'}"
						></span>
					</button>
				</div>
			{/each}
		</div>
	</div>

	<div class="mt-5 rounded-[var(--radius-lg)] border border-hairline p-5">
		<h2 class="text-[14px] font-semibold">Profiles &amp; accounts</h2>
		<p class="mt-1.5 text-[12.5px] leading-relaxed text-secondary">
			Profiles are stored locally in this alpha. Accounts, cloud sync and Pansilu Accounts sign-in
			arrive in V3.0.0-beta.
		</p>
	</div>
</section>
