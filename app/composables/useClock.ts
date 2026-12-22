// The clock ages ("14m") are counted by.
//
// At first it is the answer's own time, on the server and in the browser alike, so the two
// write the same thing; once the page has mounted it is the browser's, and it ticks.
export function useClock() {
  const now = ref(Date.now())
  const mounted = ref(false)

  useIntervalFn(() => {
    now.value = Date.now()
  }, 30_000)
  onMounted(() => {
    mounted.value = true
    now.value = Date.now()
  })

  /** Take an answer's time, until the page has a clock of its own. */
  function setFrom(at: number | undefined) {
    now.value = mounted.value || at === undefined ? Date.now() : at
  }

  return { now, setFrom }
}
