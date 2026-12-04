# Bitflix V3.0.0-alpha

A streaming platform frontend built as a pnpm monorepo: a SvelteKit web app and a
Hono metadata API sharing one typed contract.

The product targets a cinematic, dark-first experience: generated artwork, a
theatre-mode player with ambient lighting, a day-navigable EPG, studio landing
pages and a deterministic recommender.

> **Alpha scope.** Catalogue data is a hand-authored seed dataset. Artwork is
> generated locally as inline SVG. Playback resolves to a public HLS test stream
> so the player can be measured end to end. There is no scraper, no DRM
> handling, and no third-party media in this repository.

---

## Requirements

| Tool | Version | Notes |
|---|---|---|
| Node.js | 24.x | Installed locally at `~/.local/node-v24.23.0-darwin-x64` |
| pnpm | 10.27.0 | Pinned via `packageManager` and activated with Corepack |
| SQLite | bundled | `node:sqlite`, no server required |

This machine has no Homebrew and no global Node. `~/.zprofile` adds
`~/.local/bin` to `PATH`.

## Quick start

```bash
pnpm install          # shared store, exact versions
pnpm seed             # create and populate data/bitflix.db
pnpm dev              # web on :5173, api on :8787
```

Then open <http://localhost:5173>.

Individual services:

```bash
pnpm dev:web
pnpm dev:api
```

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Run web and api together |
| `pnpm build` | Production build of the web app (`adapter-node`) |
| `pnpm check` | `svelte-check` type and template validation |
| `pnpm test` | Unit tests (Vitest, node environment) |
| `pnpm seed` | Wipe and reseed the SQLite catalogue |

## Layout

```
apps/web            SvelteKit application
  src/lib/
    components/     ui · layout · catalogue
    features/       browse, and future surface features
    player/         framework-agnostic playback engine, metrics
    server/         load-function data access
    services/       client-side API calls
    design/         tokens, artwork generator, theme controller
  src/routes/       flat routes per content type
apps/api            Hono service
  src/db/           schema and node:sqlite client
  src/repos/        query layer
  src/routes/       iptv, playback
  src/services/     home composition, EPG ingestion
  src/seed/         seed dataset
packages/shared     Zod contracts and inferred domain types
```

## Routes

| Route | Renders |
|---|---|
| `/` | Hero carousel, studio strip, trending, new, popular, genres |
| `/movies` `/series` `/anime` `/kdrama` | Browse with URL-synced filters |
| `/live` | Channel groups and day-navigable EPG |
| `/studio/[slug]` | Studio landing page |
| `/title/[slug]` | Detail panel: metadata, ratings, cast, episodes, reviews |
| `/watch/[id]` | Full-screen player (VOD and live) |
| `/discover` | Live catalogue discovery, paginated |
| `/providers` `/provider/[id]` | Streaming providers |
| `/credits` | Attribution and licensing |
| `/my-list` `/history` `/settings` | Library and preferences |

Search is a modal (⌘K / Ctrl-K), not a route.

## API

Base: `http://localhost:8787`

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness and seed status |
| GET | `/api/v1/home` | Composed homepage feed |
| GET | `/api/v1/titles` | Filter by type, genre, decade, rating, studio, query |
| GET | `/api/v1/titles/:id` | Full detail by id or slug |
| GET | `/api/v1/titles/:id/episodes` | Episodes, optional `?season=` |
| GET | `/api/v1/titles/:id/reviews` | Sample reviews, optional `?source=` |
| GET | `/api/v1/genres` `/api/v1/studios` | Taxonomy |
| POST | `/api/v1/playback/sessions` | Create session, returns manifest URL |
| POST | `/api/v1/playback/live/:channelId` | Live TV session for an imported channel |
| PATCH | `/api/v1/playback/sessions/:id` | Position heartbeat |
| GET | `/iptv/playlist.m3u` | Generated M3U |
| GET | `/iptv/epg.xml` | Generated XMLTV |
| GET | `/iptv/channels` `/iptv/epg?date=` | JSON guide |
| POST | `/iptv/refresh` | Sync configured XMLTV sources |

## Data budget

This project is developed under a **500 MB** download ceiling.

| Item | Used |
|---|---|
| Node 24 tarball | 52 MB |
| pnpm via Corepack | 8 MB |
| GitHub CLI | 15 MB |
| Web + API dependencies | ~48 MB |
| Peak reference clone | ~33 MB |
| Inter variable font | 0.05 MB |
| **Total to date** | **~190 MB** |
| **Remaining** | **~310 MB** |

No browser binaries, icon fonts, image CDNs or media assets are downloaded.

## Conventions

- pnpm only. No `package-lock.json`, no Yarn.
- Exact dependency versions (`save-exact`).
- Shared domain types come from `packages/shared`; never re-declare them.
- The player engine does not import Svelte.
- Filters live in the URL.
- Every animation respects `prefers-reduced-motion`.

## Licence

Private project. Seed titles, studios and reviews are fictional sample data.
