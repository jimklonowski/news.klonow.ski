// The stories of the front page, or of one section, and the clock their ages are counted by.
//
// Fetched on the server, so the page arrives with its headlines in it. In the browser the first
// page of them is asked for again every few minutes while the tab is in view (the feeds are
// read on a schedule, so there is nothing to hurry), and `more` adds the page after the last.
import type { SectionId } from '#shared/utils/sections'
import type { StoriesResponse, Story } from '#shared/utils/stories'

const REFRESH_MS = 5 * 60_000

export function useStories(section?: SectionId) {
  const query = section ? { section } : {}
  const fetched = useFetch('/api/stories', { key: `stories:${section ?? ''}`, query })
  const { data, error, refresh } = fetched
  const { now, setFrom } = useClock()

  /** Settled once the first answer is in. A page awaits it; everything that hooks into the
   *  component's life is set up here, before anything is awaited. */
  const ready = fetched.then(() => setFrom(data.value?.now))

  /** The pages asked for after the first, and where the last of them ends. */
  const older = ref<Story[]>([])
  const olderMore = ref<string | null>()
  const loadingMore = ref(false)
  const moreFailed = ref(false)

  /** Every story on the page, each once: a story that moves while the reader is further down
   *  comes back in the first page, and is not listed a second time below. */
  const stories = computed(() => {
    const first = data.value?.stories ?? []
    const ids = new Set(first.map(story => story.id))
    return [...first, ...older.value.filter(story => !ids.has(story.id))]
  })
  /** What `more` would ask for; null when there is nothing further. */
  const next = computed(() => (olderMore.value === undefined ? data.value?.more ?? null : olderMore.value))

  async function more() {
    if (!next.value || loadingMore.value) return
    loadingMore.value = true
    moreFailed.value = false
    try {
      const page = await $fetch<StoriesResponse>('/api/stories', { query: { ...query, before: next.value } })
      older.value = [...older.value, ...page.stories]
      olderMore.value = page.more
    }
    catch {
      moreFailed.value = true
    }
    finally {
      loadingMore.value = false
    }
  }

  async function retry() {
    await refresh()
    now.value = Date.now()
  }

  const visibility = useDocumentVisibility()
  useIntervalFn(() => {
    if (visibility.value === 'visible') retry()
  }, REFRESH_MS)

  return { data, error, stories, now, next, more, loadingMore, moreFailed, retry, ready }
}
