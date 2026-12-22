// Once a day (server/schedule.ts): stories that have not moved in a month go, with their
// articles, and so do the feeds that have left the list.
export default defineTask({
  meta: {
    name: 'news:purge',
    description: 'Drop the stories that have not moved in a month, and feeds no longer listed'
  },
  async run(event) {
    const result = await purge(newsDb(event.context))
    console.info(JSON.stringify({ task: 'news:purge', ...result }))
    return { result }
  }
})
