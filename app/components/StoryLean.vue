<template>
  <section
    class="flex min-w-0 flex-col gap-0.5"
    aria-label="Lean of the newsrooms reporting this"
  >
    <TuiHeader
      as="h2"
      label="Lean"
      fill
    >
      {{ total }} {{ total === 1 ? 'newsroom' : 'newsrooms' }}
    </TuiHeader>

    <!-- One row per rating, left to right as top to bottom, the empty ones included: who is not
         reporting a story is half of what this says. The bar is only a picture of the count
         beside it; the count and the names are text. -->
    <ol>
      <li
        v-for="row in breakdown.rated"
        :key="row.lean"
        class="flex flex-col gap-1 border-b border-line-soft py-2"
      >
        <div class="grid grid-cols-[10ch_minmax(0,1fr)_2ch] items-center gap-x-3">
          <span
            class="text-label tracking-[0.06em] uppercase"
            :class="row.newsrooms.length ? 'text-body' : 'text-faint'"
          >{{ row.label }}</span>
          <span
            class="h-2 bg-line-soft"
            aria-hidden="true"
          ><span
            class="block h-full bg-accent"
            :style="{ width: `${(row.newsrooms.length / most) * 100}%` }"
          /></span>
          <span
            class="text-right text-small tabular-nums"
            :class="row.newsrooms.length ? 'font-medium text-hi' : 'text-faint'"
          >{{ row.newsrooms.length }}</span>
        </div>
        <span
          v-if="row.newsrooms.length"
          class="text-meta text-muted"
        >{{ row.newsrooms.join(' · ') }}</span>
      </li>
    </ol>

    <p
      v-if="breakdown.unrated.length"
      class="pt-2 text-meta text-muted"
    >
      Not rated: {{ breakdown.unrated.join(' · ') }}
    </p>
    <!-- Whose ratings these are, and that they are not this site's. -->
    <p class="pt-2 text-meta text-faint">
      Each newsroom once, by the rating of its news reporting in the
      <a
        href="https://www.allsides.com/media-bias/ratings"
        target="_blank"
        rel="noopener noreferrer"
        class="tap text-muted underline decoration-line underline-offset-2 transition-colors hover:text-accent"
      >AllSides Media Bias Ratings™<span class="sr-only"> (opens allsides.com in a new tab)</span></a>
      as of {{ LEANS_AS_OF }} (CC BY-NC 4.0). The ratings are theirs; this site rates nobody.
    </p>
  </section>
</template>

<script setup lang="ts">
// Where the newsrooms reporting a story sit, left to right, by AllSides' rating of each: five
// rows, a count and the names. It says who is reporting, and who is not; it does not say the
// story is slanted, and no rating here is this site's own (shared/utils/sources.ts).
const props = defineProps<{
  /** The source ids of the story's reports, repeats and all. */
  sources: string[]
}>()

const breakdown = computed(() => leanBreakdown(props.sources))
const total = computed(() => breakdown.value.rated.reduce((sum, row) => sum + row.newsrooms.length, 0) + breakdown.value.unrated.length)
/** What a full bar stands for: the fullest row. */
const most = computed(() => Math.max(1, ...breakdown.value.rated.map(row => row.newsrooms.length)))
</script>
