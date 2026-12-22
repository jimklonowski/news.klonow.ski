<template>
  <div class="flex min-h-dvh flex-col">
    <a
      href="#main"
      class="sr-only border border-line-accent bg-raised text-label font-medium tracking-[0.1em] text-accent uppercase focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2"
    >
      Skip to content
    </a>

    <!-- The suite's bar (base layer), with the sections as its strip of links. -->
    <SuiteHeader
      name="news"
      :nav="NAV"
    />

    <!-- The status line is the page's (NewsBoard): what it says comes with the page's stories. -->
    <main
      id="main"
      class="flex flex-1 flex-col"
    >
      <slot />
    </main>

    <SuiteFooter>
      <div class="flex flex-wrap gap-x-6 gap-y-1">
        <span>headlines link to their publishers</span>
        <span>no article text is kept</span>
        <span>opinion left out</span>
        <span class="sm:ml-auto">no ads · no tracking</span>
      </div>
    </SuiteFooter>
  </div>
</template>

<script setup lang="ts">
// Every page's frame: header and footer. The pages fill <main>.
const NAV = [
  { label: 'Front page', to: '/' },
  ...SECTIONS.map(s => ({ label: s.label, to: `/${s.id}` }))
]
</script>
