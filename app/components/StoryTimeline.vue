<template>
  <!-- One picture to a screen reader, named by what it shows; the bars are only that picture. -->
  <div
    class="flex max-w-[60ch] flex-col gap-1"
    role="img"
    :aria-label="said"
  >
    <div
      class="flex h-8 items-end gap-px border-b border-line"
      aria-hidden="true"
    >
      <span
        v-for="(count, i) in bins"
        :key="i"
        class="flex-1 bg-accent"
        :style="{ height: count ? `${Math.max(12, (count / most) * 100)}%` : '0' }"
      />
    </div>
    <div
      class="flex justify-between gap-x-3 text-label tracking-[0.06em] text-faint uppercase"
      aria-hidden="true"
    >
      <span>{{ ago(from) }}</span>
      <span>reports over time</span>
      <span>now</span>
    </div>
  </div>
</template>

<script setup lang="ts">
// When a story's reports came, from the first of them to now: a bar for each span of time, as
// tall as its share of the busiest one. It shows whether a story is still being written about
// or has gone quiet. The times are the publishers' own.
const props = defineProps<{
  /** The time of each report, in epoch milliseconds. */
  times: number[]
  /** What ages are counted from, in epoch milliseconds. */
  now: number
}>()

/** Enough to show a burst inside two days, few enough to be bars on a phone. */
const BINS = 48

const from = computed(() => Math.min(...props.times))
// A publisher's clock ahead of ours does not put a report past the end.
const to = computed(() => Math.max(props.now, ...props.times))
const bins = computed(() => timeline(props.times, from.value, to.value, BINS))
const most = computed(() => Math.max(1, ...bins.value))

/** `3h ago`, or `just now`. */
function ago(at: number): string {
  const age = formatAge(at, props.now)
  return age === 'now' ? 'just now' : `${age} ago`
}

const said = computed(() => {
  const count = props.times.length
  return `${count} ${count === 1 ? 'report' : 'reports'} over time: the first ${ago(from.value)}, the latest ${ago(Math.max(...props.times))}`
})
</script>
