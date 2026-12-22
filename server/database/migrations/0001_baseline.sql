-- news.klonow.ski: everything the site knows.
--
-- Headlines and links only: no article text, no summary, no picture is ever stored. Times are
-- epoch milliseconds. `sections` is the section ids between commas with one at each end
-- (',world,us,' or ',' for none), so a section is found with LIKE '%,world,%'.

-- One row per feed in shared/utils/sources.ts, once it has been asked.
CREATE TABLE feeds (
  url TEXT PRIMARY KEY,
  -- When it was last asked, whatever came of it.
  read_at INTEGER NOT NULL,
  -- When it last answered; NULL until it has.
  ok_at INTEGER,
  -- How many readings in a row have failed; 0 after one that worked.
  failures INTEGER NOT NULL DEFAULT 0,
  -- What the publisher gave last time, sent back so an unchanged feed costs a 304.
  etag TEXT,
  last_modified TEXT
);

-- An event, as the articles about it. `first_at`, `last_at`, `coverage`, `articles` and
-- `sections` are worked out from its articles each time one is added (shared/utils/storyPlan.ts)
-- and kept here so the lists can be sorted and cut without reading the articles.
CREATE TABLE stories (
  id TEXT PRIMARY KEY,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  -- How many newsrooms reported it independently.
  coverage INTEGER NOT NULL,
  articles INTEGER NOT NULL,
  sections TEXT NOT NULL,
  -- Set when the story turned out to be part of another: the row then holds no articles and
  -- only says where its address leads.
  merged_into TEXT
);

-- The lists: newest first, and the most covered of the last day.
CREATE INDEX stories_latest ON stories (last_at DESC, id DESC) WHERE merged_into IS NULL;
CREATE INDEX stories_covered ON stories (last_at) WHERE merged_into IS NULL AND coverage >= 2;
CREATE INDEX stories_merged ON stories (merged_into) WHERE merged_into IS NOT NULL;

CREATE TABLE articles (
  -- The article's address on the publisher's site, tidied; always http(s).
  url TEXT PRIMARY KEY,
  -- A source's id (shared/utils/sources.ts).
  source TEXT NOT NULL,
  headline TEXT NOT NULL,
  -- When it was published.
  at INTEGER NOT NULL,
  sections TEXT NOT NULL,
  story_id TEXT NOT NULL
);

CREATE INDEX articles_story ON articles (story_id);
CREATE INDEX articles_at ON articles (at);
