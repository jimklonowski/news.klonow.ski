<script setup lang="ts">
// The viewport, theme-color and status-bar tags are SuiteApp's: they follow the reader's mode.
useHead({
  titleTemplate: title => title ? `${title} · news.klonow.ski` : 'news.klonow.ski'
})

useSeoMeta({
  description: 'The day\'s news from many newsrooms, grouped by story. Headlines and links only: no ads, no tracking.',
  ogSiteName: 'news.klonow.ski',
  twitterCard: 'summary'
})
</script>

<template>
  <!-- SuiteApp (base layer) is Nuxt UI's <UApp> plus the theme on <html> and the loading bar. -->
  <SuiteApp>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </SuiteApp>
</template>
