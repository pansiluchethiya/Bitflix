<script lang="ts">
	import HeroCarousel from '#lib/components/catalogue/HeroCarousel.svelte';
	import Row from '#lib/components/catalogue/Row.svelte';
	import ProviderStrip from '#lib/components/catalogue/ProviderStrip.svelte';
	import StudioStrip from '#lib/components/catalogue/StudioStrip.svelte';
	import MoodStrip from '#lib/components/catalogue/MoodStrip.svelte';
	import LanguageStrip from '#lib/components/catalogue/LanguageStrip.svelte';
	import DecadeStrip from '#lib/components/catalogue/DecadeStrip.svelte';
	import LiveRow from '#lib/components/catalogue/LiveRow.svelte';
	import SectionHeader from '#lib/components/catalogue/SectionHeader.svelte';

	let { data } = $props();
	const feed = $derived(data.feed);
	const rows = $derived(feed.rows);

	const topTen = $derived((rows.find((row) => row.id === 'trending')?.items ?? []).slice(0, 10));
	const series = $derived(rows.find((row) => row.id === 'series')?.items ?? []);
	const movies = $derived(rows.find((row) => row.id === 'movies')?.items ?? []);
	const remaining = $derived(
		rows.filter((row) => !['studios', 'trending', 'series', 'movies'].includes(row.id))
	);

	// Real backdrops from the feed keep the mood cards photographic without
	// another network request.
	const moodImages = $derived(
		[
			...new Set(
				rows
					.flatMap((row) => row.items)
					.map((item) => item.backdrop?.url)
					.filter((url): url is string => Boolean(url))
			)
		].slice(0, 6)
	);

	const worldLanguages = [
		{ label: 'Korean', code: 'ko' },
		{ label: 'Japanese', code: 'ja' },
		{ label: 'Spanish', code: 'es' },
		{ label: 'French', code: 'fr' },
		{ label: 'Hindi', code: 'hi' },
		{ label: 'Italian', code: 'it' }
	];
	const aroundWorld = $derived(
		worldLanguages.map((lang, i) => ({
			label: lang.label,
			image: data.aroundWorld[i]?.[0]?.backdrop?.url ?? null,
			hrefMovie: `/discover?media=movie&language=${lang.code}`,
			hrefTv: `/discover?media=tv&language=${lang.code}`
		}))
	);

	const decades = [
		{ label: '2020s', from: 2020, to: 2029 },
		{ label: '2010s', from: 2010, to: 2019 },
		{ label: '2000s', from: 2000, to: 2009 },
		{ label: '1990s', from: 1990, to: 1999 },
		{ label: '1980s', from: 1980, to: 1989 },
		{ label: '1970s', from: 1970, to: 1979 }
	];
	const timeMachine = $derived(
		decades.map((decade, i) => ({
			label: decade.label,
			image: data.timeMachine[i]?.[0]?.backdrop?.url ?? null,
			href: `/discover?media=movie&from_year=${decade.from}&to_year=${decade.to}`
		}))
	);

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

	<div class="relative z-10 flex flex-col gap-9 pb-14 pt-8 sm:gap-11 sm:pt-10">
		{#if topTen.length > 0}
			<Row eyebrow="Top 10" title="Trending Now" items={topTen} ranked />
		{/if}

		{#if series.length > 0}
			<Row
				eyebrow="On television"
				title="Trending TV Shows"
				items={series}
				href="/series"
			/>
		{/if}

		<MoodStrip images={moodImages} />

		<ProviderStrip providers={data.providers} />

		{#if data.hiddenGems.length > 0}
			<LiveRow
				eyebrow="Hidden gems"
				title="Hidden Gems"
				subtitle="Rated 7+ by a small crowd. Great films almost nobody is talking about."
				items={data.hiddenGems}
				href="/discover?media=movie&sort=rating&vote_gte=7"
			/>
		{/if}

		{#if data.underRadar.length > 0}
			<LiveRow
				eyebrow="Hidden gems"
				title="Under-the-Radar Series"
				subtitle="Loved by the few who found them. Shows that never got the big push."
				items={data.underRadar}
				href="/discover?media=tv&sort=rating&vote_gte=7"
			/>
		{/if}

		{#if movies.length > 0}
			<Row eyebrow="Popular" title="Popular Movies" items={movies} href="/movies" />
		{/if}

		<LanguageStrip
			eyebrow="Beyond the charts"
			title="Around the World"
			subtitle="What's big right now beyond Hollywood, by original language."
			items={aroundWorld}
		/>

		{#if data.recent.length > 0}
			<LiveRow
				eyebrow="Recent"
				title="Recent and Easy to Miss"
				subtitle="Out in the last few months, well reviewed, still flying under the radar."
				items={data.recent}
				href="/discover?media=movie&sort=newest&vote_gte=7"
			/>
		{/if}

		<DecadeStrip
			eyebrow="Beyond the charts"
			title="Time Machine"
			subtitle="The best of each decade, minus the usual suspects."
			items={timeMachine}
		/>

		{#if data.premiered.length > 0}
			<LiveRow
				eyebrow="Just premiered"
				title="Just Premiered"
				subtitle="Series that started in the last few months. Get in early."
				items={data.premiered}
				href="/discover?media=tv&sort=newest&vote_gte=7"
			/>
		{/if}

		{#if data.topRated.length > 0}
			<LiveRow
				eyebrow="Top rated"
				title="Top Rated"
				items={data.topRated}
				href="/discover?media=movie&sort=rating&vote_gte=7.5"
			/>
		{/if}

		{#if data.studios.length > 0}
			<StudioStrip studios={data.studios} />
		{/if}

		{#each remaining as row (row.id)}
			<Row title={row.title} items={row.items} href={row.href} />
		{/each}

		{#if data.genres.length > 0}
			<section>
				<SectionHeader eyebrow="Browse" title="Browse by genre" />
				<div class="flex flex-wrap gap-2 px-[var(--page-gutter)] lg:px-10">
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

		<section>
			<SectionHeader eyebrow="Beyond the charts" title="Browse by theme" />
			<div class="flex flex-wrap gap-2 px-[var(--page-gutter)] lg:px-10">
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
