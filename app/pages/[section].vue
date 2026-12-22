<template>
  <NewsBoard
    :key="section"
    :section="section"
  />
</template>

<script setup lang="ts">
// One section's stories: /world, /tech. Any other address is not a page.
import type { SectionId } from '#shared/utils/sections'

definePageMeta({
  validate: route => isSectionId(route.params.section)
})

const route = useRoute()
const section = computed(() => route.params.section as SectionId)

useSeoMeta({ title: () => sectionLabel(section.value) })
</script>
