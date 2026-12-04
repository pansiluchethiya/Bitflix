<script lang="ts">
	const items = [
		{
			name: 'TMDB',
			href: 'https://www.themoviedb.org',
			description: 'Metadata, artwork, ratings and reviews.'
		},
		{
			name: 'Live TV playlists',
			href: 'https://github.com/iptv-org/iptv',
			description: 'Publicly available channel streams and XMLTV guides.'
		}
	];
</script>

<svelte:head>
	<title>Credits — Bitflix</title>
</svelte:head>

<section class="mx-auto w-full max-w-[720px] px-[var(--page-gutter)] pb-20 pt-10">
	<h1 class="text-[28px] font-semibold tracking-[-0.02em]">Credits</h1>
	<p class="mt-2 text-[14px] text-secondary">
		Bitflix is built on the following open services. Their content is used under their respective
		terms.
	</p>

	<ul class="mt-8 flex flex-col gap-3">
		{#each items as item (item.name)}
			<li>
				<a
					href={item.href}
					target="_blank"
					rel="noreferrer"
					class="flex items-center justify-between gap-4 rounded-[var(--radius-md)] bg-raised p-4
						ring-1 ring-hairline transition-colors hover:ring-strong"
				>
					<span>
						<span class="block text-[14px] font-medium text-primary">{item.name}</span>
						<span class="mt-0.5 block text-[12.5px] text-muted">{item.description}</span>
					</span>
					<span class="text-[12px] text-muted">Visit</span>
				</a>
			</li>
		{/each}
	</ul>

	<p class="mt-8 text-[11.5px] text-muted">
		This product uses the TMDB API but is not endorsed or certified by TMDB.
	</p>
</section>