<script lang="ts">
	import HeroCarousel from '#lib/components/catalogue/HeroCarousel.svelte';
	import Row from '#lib/components/catalogue/Row.svelte';
	import ProviderStrip from '#lib/components/catalogue/ProviderStrip.svelte';

	let { data } = $props();
	const feed = $derived(data.feed);

	// Curated themes resolved live by TMDB keyword search on the discover page.
	const THEMES = [
		['Superhero', 'superhero'],
		['Time travel', 'time travel'],
		['Dystopia', 'dystopia'],
		['Coming of age', 'coming of age'],
		['Heist', 'heist'],
		['Martial arts', 'martial arts'],
		['Space', 'space'],
		['Monsters', 'monster'],
		['Vampires', 'vampire'],
		['Zombies', 'zombie'],
		['Detectives', 'detective'],
		['Courtroom', 'courtroom'],
		['Medical', 'doctor'],
		['Politics', 'politics'],
		['Sports', 'sport'],
		['Music', 'music'],
		['War', 'war'],
		['History', 'history'],
		['Spy', 'spy'],
		['Disaster', 'disaster'],
		['Survival', 'survival'],
		['Revenge', 'revenge'],
		['Friendship', 'friendship'],
		['Based on a book', 'based on novel or book'],
		['True story', 'based on true story']
	] as const;
</script>

<svelte:head>
	<title>Bitflix — Cinema, engineered.</title>
</svelte:head>

{#if data.unavailable}
	<section class="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
		<h1 class="text-2xl font-semibold">Catalogue unavailable</h1>
		<p class="max-w-sm text-sm text-secondary">
			The Bitflix API is not responding. Start it with <code class="rounded bg-raised px-1.5 py-0.5 text-[12px]">pnpm dev:api</code>.
		</p>
	</section>
{:else}
	<HeroCarousel slides={feed.hero} />

	<div class="relative z-10 -mt-8 flex flex-col gap-9 pb-10 pt-2">
		{#each feed.rows as row (row.id)}
			{#if row.display === 'studio'}
				<ProviderStrip providers={data.providers} />
			{:else}
				<Row title={row.title} items={row.items} href={row.href} />
			{/if}
		{/each}

		{#if data.genres.length > 0}
			<section class="px-[var(--page-gutter)]">
				<h2 class="mb-3 text-[17px] font-semibold tracking-[-0.01em]">Browse by genre</h2>
				<div class="flex flex-wrap gap-2">
					{#each data.genres as genre (genre.id)}
						<a
							href="/discover?media=movie&genre={genre.id}"
							class="rounded-pill border border-hairline px-3.5 py-1.5 text-[12.5px] text-secondary
								transition-colors hover:border-strong hover:text-primary"
						>
							{genre.name}
						</a>
					{/each}
				</div>
			</section>
		{/if}

		<section class="px-[var(--page-gutter)]">
			<h2 class="mb-3 text-[17px] font-semibold tracking-[-0.01em]">Browse by theme</h2>
			<div class="flex flex-wrap gap-2">
				{#each THEMES as [label, slug] (slug)}
					<a
						href="/discover?media=movie&theme={slug}"
						class="rounded-pill border border-hairline px-3.5 py-1.5 text-[12.5px] text-secondary
							transition-colors hover:border-accent hover:text-accent"
					>
						{label}
					</a>
				{/each}
			</div>
		</section>
	</div>
{/if}