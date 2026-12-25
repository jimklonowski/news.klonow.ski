# news.klonow.ski

The day's news from many newsrooms, grouped by story, at
[news.klonow.ski](https://news.klonow.ski). A Nuxt app on Cloudflare Workers, built on the
suite's shared layer, [`@klonowski/base`](https://github.com/jimklonowski/base.klonow.ski).

Headlines and links only. A story's page lists every newsroom's report of it, each a headline
that opens on its publisher's own site; no article text, summary or picture is copied or kept.
No ads, no tracking, and nothing a reader does changes what is shown.

Three kinds of page:

- **The front page** (`/`): the stories, newest first, and beside them the stories the most
  newsrooms carry.
- **A section** (`/world`, `/us`, `/politics`, `/business`, `/tech`, `/science`, `/sports`,
  `/chicago`): the same, for that section's feeds.
- **A story** (`/story/<id>`): every report of one event, each newsroom's own headline linking
  to its own page, any primary source (an institution's own statement), where the newsrooms
  reporting it sit from left to right, and who reported it when. The lists lead here; this is
  the only page a reader leaves the site from.

## How a page is made

| Step | Where | What it does |
| --- | --- | --- |
| The list | `shared/utils/sources.ts` | Which publishers are read, which of their feeds, and the section each feed belongs to |
| Read | `server/utils/feedReader.ts`, `shared/utils/feedXml.ts` | Fetches a feed (RSS, RDF or Atom) and takes each item's title, link, time and category labels |
| Check | `shared/utils/articles.ts` | Makes articles of the items: http(s) links only, tracking parameters removed, a headline as one line of plain text, opinion left out, nothing older than 72 hours |
| Match | `shared/utils/stories.ts` | Says which headlines are alike: they share enough uncommon words |
| File | `shared/utils/storyPlan.ts` | Puts each new article in the story of the articles it is like, or starts one; an article like two stories joins them |
| Keep | `server/utils/ingest.ts`, `server/utils/newsStore.ts` | Runs the steps above on a schedule and writes the result to the database |
| Serve | `server/api/stories.get.ts`, `server/api/stories/[id].get.ts` | `GET /api/stories[?section=…][&before=…]` and `GET /api/stories/<id>`, from the database |

**A publisher's mark** stands before its name, in the lists and on a story's page, for the
publishers that have one in `app/assets/outlets` (that folder's README says where each drawing
is from). The marks are their owners' trademarks, drawn in the page's own text color and shipped
with the app: nothing is fetched from a publisher or anyone else to show one.

**Grouping reads headlines, not articles.** It is tuned to be cautious: two stories are rarely
taken for one, and the cost is that two reports of one event, worded differently, sometimes stay
apart.

**"N newsrooms"** on a story is how many reported it independently. Two newsrooms that run the
same headline ran the same wire copy and count once. An institution's own statement (the Federal
Reserve, the SEC, NASA: `kind: 'official'` in the list) is marked "primary source" and does not
count as coverage.

**"Most covered"** is ranked by that number, then by time, over the last 24 hours. That is the
whole ranking.

**"Lean"** on a story's page counts the newsrooms reporting it by where they sit from left to
right: Left, Lean left, Center, Lean right, Right, the empty rows included, so it is plain who
is reporting a story and who is not. The ratings are not this site's. Each newsroom's is its
[AllSides Media Bias Rating™](https://www.allsides.com/media-bias/ratings) (of its news
reporting, where AllSides rates news and opinion apart), copied by hand into
`shared/utils/sources.ts` and used under AllSides' CC BY-NC 4.0 licence, which allows
non-commercial use with attribution. A newsroom AllSides has not rated is listed as not rated.
The list of newsrooms is kept broad across the five ratings on purpose.

**A story keeps its address.** Its id is made when it is first filed and never changes. A
story is never taken apart, and when two turn out to be one, the one that began first keeps its
id and the other's address leads to it.

### The schedule and the database

A Cron Trigger runs the `news:ingest` task every five minutes (`server/tasks/news/ingest.ts`).
Each feed is read every ten minutes, and less often while it is failing. No reader's request
reads a feed: pages are answered from the database alone, and the status line says how long ago
the feeds were read.

The database is Cloudflare D1 (`DB` in `wrangler.jsonc`), three tables, in
`server/database/migrations`: `feeds` (when each was last read), `articles` and `stories`.
A story is kept for 30 days after its last report; the `news:purge` task removes older ones
once a day.

The schedule is written down twice, in `server/schedule.ts` for Nitro and under `triggers.crons`
in `wrangler.jsonc` for Cloudflare. They must match; a test checks it.

### Adding a publisher

Add it to `SOURCES` and its feeds to `FEEDS` in `shared/utils/sources.ts`. First fetch the feed,
check that it answers a plain request and dates its items, and read the publisher's terms for
its feeds. Give a newsroom its `lean` from its AllSides page, or none if AllSides has not rated
it. AP and Reuters publish no public feed, and the Guardian's refuses requests from a server,
so they are not in the list.

The ratings change. When they are checked against AllSides again, update `LEANS_AS_OF` in the
same file: the page shows it.

To take a publisher out, delete it and its feeds from the same file and deploy. Its headlines
stop being shown at once, and the daily `news:purge` task deletes what was stored of it.

## Requirements

- Node 24 (`.nvmrc`; 22.22+ also works)
- pnpm through corepack: `corepack enable`, and the version in `package.json` is used automatically

## Commands

| Command | Does |
| --- | --- |
| `pnpm install` | Installs dependencies, the base layer included, then writes the Worker's types and runs `nuxt prepare` |
| `pnpm db:migrate` | Creates or updates the local database (in `.wrangler/`). Run it once before the first `pnpm dev`, and after adding a migration |
| `pnpm dev` | Dev server on http://localhost:3000 |
| `pnpm check` | Lint, typecheck and tests |
| `pnpm build` | Builds for Cloudflare Workers |
| `pnpm preview` | Builds, then runs the Worker locally with wrangler |
| `pnpm db:new <name>` | Starts a new migration file |
| `pnpm db:status`, `pnpm db:status:remote` | Lists the migrations not yet applied, locally or to the live database |
| `pnpm db:migrate:remote` | Applies migrations to the live database |
| `pnpm deploy` | Checks, builds and deploys |

There are no API keys: every feed is public. To serve the dev server under another hostname or
over https, copy `.env.example` to `.env`.

Under `pnpm dev` the first page load reads every feed (about ten seconds, once); after that
they are re-read as they fall due. To run the schedule against a built Worker:
`pnpm build`, then `wrangler dev --test-scheduled`, and open
`http://localhost:8787/__scheduled?cron=*/5+*+*+*+*`.

## The base layer

The theme, fonts, Nuxt UI setup, Workers preset, lint rules and the shared components
(`SuiteApp`, `SuiteHeader`, `SuiteStatusLine`, `SuiteFooter` and the `Tui*` pieces) come from
`@klonowski/base`, installed from GitHub at the tag in `package.json`. Its README describes what
it provides.

To take a new release of it, change the tag in `package.json` and run `pnpm install`.

To work on the layer and see it here, clone it beside this folder, add one line under
`overrides` in `pnpm-workspace.yaml`, and run `pnpm install`:

```yaml
  '@klonowski/base': link:../base.klonow.ski
```

Do not commit that line: delete it and run `pnpm install` to go back to the released package.

## Deploying

```sh
pnpm db:migrate:remote   # only when there is a migration the live database does not have
pnpm deploy
```

The Worker is `news-klonow-ski` (`wrangler.jsonc`), with the custom domain `news.klonow.ski`
attached in the Cloudflare dashboard. It has one binding, the D1 database `news-klonow-ski-db`
as `DB`, two Cron Triggers, and no secrets. Apply a new migration before deploying the code
that needs it.
`compatibilityDate` in `nuxt.config.ts` and `compatibility_date` in `wrangler.jsonc` must be
equal; a test checks it.

## Branches

Git flow. Features branch from `develop` (`git flow feature start <name>`) and merge back; a
release (`git flow release start <yyyy.mm.dd>`) merges into `master` and `develop`, is tagged,
and is what gets deployed.
