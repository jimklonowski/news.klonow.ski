// GET /api/stories                 the front page: every section
// GET /api/stories?section=world   one section
// GET /api/stories?before=<more>   the page after one whose `more` this is
//
// Stories newest first, and the most covered of the last day. Headlines and links only. It
// reads the store and nothing else: the feeds are read on a schedule (server/tasks/news).
import { isSectionId } from '#shared/utils/sections'
import { FEEDS } from '#shared/utils/sources'
import type { StoriesResponse } from '#shared/utils/stories'

/** Stories in one answer. */
const PAGE = 50
const MAX_COVERED = 10
const DAY_MS = 24 * 60 * 60_000

export default defineEventHandler(async (event): Promise<StoriesResponse> => {
  const { section, before } = getQuery(event)
  if (section !== undefined && !isSectionId(section)) {
    throw createError({ statusCode: 400, statusMessage: 'section: one of the sections' })
  }
  if (before !== undefined && !isCursor(before)) {
    throw createError({ statusCode: 400, statusMessage: 'before: the `more` of an earlier answer' })
  }

  const db = newsDb(event.context)
  const now = Date.now()
  try {
    // Under `pnpm dev` only: nothing ever read is read now, so a new checkout has a front page,
    // and after that feeds that are due are read behind the answer, whether or not the dev
    // server's own schedule is running. `ingestOnce` keeps the two from running at once.
    if (import.meta.dev) {
      const read = await readFeedStates(db)
      if (!read.size) await ingestOnce(db)
      else if (dueFeeds(read, FEEDS, now).length) event.waitUntil(ingestOnce(db).catch(() => {}))
    }

    const [page, covered, states] = await Promise.all([
      latestStories(db, { section, before, limit: PAGE }),
      // Only the first page shows them.
      before ? [] : coveredStories(db, { section, since: now - DAY_MS, limit: MAX_COVERED }),
      readFeedStates(db)
    ])
    const feeds = section ? FEEDS.filter(feed => feed.section === section) : FEEDS

    // The same for every reader, and good until the feeds are next read.
    setHeader(event, 'cache-control', 'public, max-age=60')
    return { stories: page.stories, more: page.more, covered, now, oldestRead: oldestRead(states, feeds), feeds: feedCounts(states, feeds) }
  }
  catch (error) {
    if (isMissingTable(error)) throw createError({ statusCode: 503, statusMessage: 'The database has no tables yet: pnpm db:migrate' })
    throw error
  }
})
