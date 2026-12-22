// Every five minutes (server/schedule.ts): the feeds that are due are read and their articles
// filed into stories. This is the only thing that reads a feed.
export default defineTask({
  meta: {
    name: 'news:ingest',
    description: 'Read the feeds that are due and file their articles into stories'
  },
  async run(event) {
    const result = await ingestOnce(newsDb(event.context))
    console.info(JSON.stringify({ task: 'news:ingest', ...result }))
    return { result }
  }
})
