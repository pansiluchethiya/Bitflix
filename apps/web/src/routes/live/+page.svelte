<script lang="ts">
	import { Play, Circle, Search } from '@lucide/svelte';

	let { data } = $props();
	let search = $state('');

	const fmt = (iso: string) =>
		new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

	const dayLabel = (iso: string) => {
		const d = new Date(`${iso}T00:00:00.000Z`);
		return d.toLocaleDateString([], { weekday: 'short', day: 'numeric' });
	};

	const isNow = (start: string, end: string) => {
		const t = Date.parse(data.now);
		return t >= Date.parse(start) && t < Date.parse(end);
	};

	const filtered = $derived(
		data.channels.filter((channel) =>
			channel.name.toLowerCase().includes(search.trim().toLowerCase())
		)
	);

	const groups = $derived(
		filtered.reduce<Record<string, typeof data.channels>>((acc, channel) => {
			(acc[channel.group] ??= []).push(channel);
			return acc;
		}, {})
	);
</script>

<svelte:head>
	<title>Live TV — Bitflix</title>
</svelte:head>

<section class="px-[var(--page-gutter)] pb-16 pt-6 lg:px-10">
	<header class="mb-4 flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-[28px] font-semibold tracking-[-0.02em]">Live TV</h1>
			<p class="mt-1 text-[13px] text-muted">
				Live now and next
			</p>
		</div>
		<div class="flex items-center gap-2">
			<div class="relative">
				<Search size={15} class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
				<input
					type="search"
					bind:value={search}
					placeholder="Find a channel"
					class="h-9 w-[190px] rounded-pill border border-hairline bg-raised pl-9 pr-3 text-[12.5px]
						text-primary placeholder:text-muted focus-visible:border-accent focus-visible:outline-none"
				/>
			</div>
			<a
				href="/live"
				class="rounded-pill border border-hairline px-3 py-1.5 text-[12px] text-secondary transition-colors hover:border-strong hover:text-primary"
			>
				Jump to today
			</a>
		</div>
	</header>

	<!-- Day navigation -->
	<div class="mb-6 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
		{#each data.days as day (day)}
			<a
				href="?date={day}"
				class="shrink-0 rounded-[10px] px-3 py-2 text-center transition-colors
					{day === data.date
						? 'bg-accent text-on-accent'
						: 'border border-hairline text-secondary hover:text-primary'}"
			>
				<span class="block text-[11px] opacity-70">{dayLabel(day)}</span>
				<span class="block text-[12px] font-medium tabular">{day.slice(5)}</span>
			</a>
		{/each}
	</div>

	{#if data.unavailable}
		<p class="py-16 text-center text-sm text-secondary">Guide unavailable right now.</p>
	{:else if data.channels.length === 0}
		<div class="flex flex-col items-center gap-2 py-20 text-center">
			<p class="text-[15px] font-medium">No channels yet</p>
			<p class="max-w-sm text-[13px] text-muted">
				Connect a playlist in settings to populate the guide.
			</p>
		</div>
	{:else}
		{#each Object.entries(groups) as [group, channels] (group)}
			<div class="mb-7">
				<h2 class="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{group}</h2>

				<div class="divide-y divide-[var(--border-hairline)]">
					{#each channels as channel (channel.id)}
						<div class="flex items-center gap-3 py-2.5">
							<div class="flex w-[128px] shrink-0 items-center gap-2">
								<div
									class="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-[7px] bg-raised text-[10px] font-semibold text-secondary ring-1 ring-hairline"
								>
									<span>{channel.name.slice(0, 2).toUpperCase()}</span>
									{#if channel.logoUrl}
										<img
											src={channel.logoUrl}
											alt=""
											loading="lazy"
											decoding="async"
											referrerpolicy="no-referrer"
											class="absolute inset-0 size-full object-contain p-0.5"
											onerror={(event) => event.currentTarget.remove()}
										/>
									{/if}
								</div>
								<span class="truncate text-[12.5px] font-medium">{channel.name}</span>
							</div>

							<div class="flex flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
								{#each channel.programmes as programme (programme.startsAt)}
									{@const live = isNow(programme.startsAt, programme.endsAt)}
									<a
										href="/watch/live-{channel.id}"
										class="group flex w-[168px] shrink-0 flex-col gap-0.5 rounded-[8px] border px-2.5 py-1.5
											transition-colors
											{live
												? 'border-accent/60 bg-accent/10'
												: 'border-hairline hover:border-strong'}"
									>
										<div class="flex items-center gap-1.5">
											{#if live}
												<Circle size={6} fill="currentColor" class="text-accent" />
											{/if}
											<span class="text-[10.5px] text-muted tabular">
												{fmt(programme.startsAt)}
											</span>
										</div>
										<span class="truncate text-[12px] {live ? 'text-primary' : 'text-secondary'}">
											{programme.title}
										</span>
									</a>
								{/each}

								{#if channel.programmes.length === 0}
									<span class="px-2 py-2 text-[12px] text-muted">No schedule for this day</span>
								{/if}
							</div>

							<a
								href="/watch/live-{channel.id}"
								class="hidden shrink-0 items-center gap-1.5 rounded-pill bg-[color-mix(in_oklch,var(--text-primary)_10%,transparent)] px-3 py-1.5 text-[11.5px] text-primary transition-colors hover:bg-[color-mix(in_oklch,var(--text-primary)_18%,transparent)] sm:flex"
							>
								<Play size={12} fill="currentColor" strokeWidth={0} /> Watch
							</a>
						</div>
					{/each}
				</div>
			</div>
		{/each}
	{/if}
</section>
