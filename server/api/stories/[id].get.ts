// GET /api/stories/<id>   one story: every report of it, and every primary source
//
// A story that became part of another answers with that one, whose `id` then differs from the
// one asked for; the page moves to it.
import type { StoryResponse } from '#shared/utils/stories'
import { STORY_ID } from '#shared/utils/stories'

export default defineEventHandler(async (event): Promise<StoryResponse> => {
  const id = getRouterParam(event, 'id') ?? ''
  if (!STORY_ID.test(id)) throw createError({ statusCode: 404, statusMessage: 'No such story' })

  let story
  try {
    story = await findStory(newsDb(event.context), id)
  }
  catch (error) {
    if (isMissingTable(error)) throw createError({ statusCode: 503, statusMessage: 'The database has no tables yet: pnpm db:migrate' })
    throw error
  }
  // Gone after a month without a new report, or never there.
  if (!story) throw createError({ statusCode: 404, statusMessage: 'No such story' })

  setHeader(event, 'cache-control', 'public, max-age=60')
  return { story, now: Date.now() }
})
