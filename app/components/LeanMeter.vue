<template>
  <!-- Sized in `em` of its own text, so it grows with the reader's text size. To a screen
       reader it is one picture with the counts as its name; the marks are only that picture. -->
  <span
    v-if="total"
    class="inline-flex shrink-0 items-center gap-[0.5em] text-micro leading-none tracking-normal text-faint"
    role="img"
    :aria-label="said"
  >
    <!-- Off the scale, and before it so the scales of a column of rows end at one edge. -->
    <span
      v-if="breakdown.unrated.length"
      class="flex items-center gap-[0.3em]"
      :title="`Not rated: ${breakdown.unrated.join(' · ')}`"
    >
      <span aria-hidden="true">?</span>
      <span class="flex h-[0.9em] gap-px">
        <span
          v-for="name in breakdown.unrated"
          :key="name"
          class="w-[0.3em] bg-ghost"
        />
      </span>
    </span>
    <span aria-hidden="true">L</span>
    <!-- Five places, left to right, the empty ones drawn too: who is not reporting a story is
         half of what this says. The places are drawn in the page's own grey and only the marks
         in the accent, so a column of these is a column of marks, not of boxes. The marks stand
         in the middle of their place, so one alone is not read as sitting on the line between
         two, and narrow before a place overflows. -->
    <span
      class="flex gap-px"
      aria-hidden="true"
    >
      <span
        v-for="row in breakdown.rated"
        :key="row.lean"
        class="flex h-[0.9em] justify-center gap-px bg-line-soft"
        :class="compact ? 'w-[2.2em]' : 'w-[3.6em]'"
        :title="`${row.label}: ${row.newsrooms.join(' · ') || 'none'}`"
      >
        <span
          v-for="name in row.newsrooms"
          :key="name"
          class="max-w-[0.3em] min-w-px flex-1 bg-accent"
        />
      </span>
    </span>
    <span aria-hidden="true">R</span>
  </span>
</template>

<script setup lang="ts">
// Where the newsrooms reporting a story sit, left to right, as a strip small enough for a row
// of a list: one mark for each newsroom, in the place of its AllSides rating. It is the picture
// of StoryLean's five rows; the names are on the story's page. Drawn in the accent alone, by
// position: no red and blue. Whatever shows one also shows LeanCredit, which the licence asks.
const props = defineProps<{
  /** The source ids of the story's articles, repeats and institutions and all. */
  sources: string[]
  /** Narrower places, for a scale that holds one newsroom's mark beside its name. */
  compact?: boolean
}>()

const breakdown = computed(() => leanBreakdown(props.sources))
const total = computed(() => breakdown.value.rated.reduce((sum, row) => sum + row.newsrooms.length, 0) + breakdown.value.unrated.length)

/** `Lean of its newsrooms: lean left 3, center 1; not rated 1`; of one newsroom alone,
 *  `Rated lean left`. */
const said = computed(() => {
  if (total.value === 1) {
    const one = breakdown.value.rated.find(row => row.newsrooms.length)
    return one ? `Rated ${one.label.toLowerCase()}` : 'Not rated'
  }
  const rated = breakdown.value.rated.filter(row => row.newsrooms.length).map(row => `${row.label.toLowerCase()} ${row.newsrooms.length}`)
  const unrated = breakdown.value.unrated.length ? [`not rated ${breakdown.value.unrated.length}`] : []
  return `Lean of its newsrooms: ${[rated.join(', '), ...unrated].filter(Boolean).join('; ')}`
})
</script>
