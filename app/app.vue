<script setup lang="ts">
import { canonicalUrl } from '~~/shared/utils/site-origin'
const route = useRoute()
const config = useRuntimeConfig()
useHead(() => ({
  htmlAttrs: { lang: 'ru' },
  link:
    !route.path.startsWith('/admin') &&
    canonicalUrl(config.public.siteUrl, route.path)
      ? [
          {
            rel: 'canonical',
            href: canonicalUrl(config.public.siteUrl, route.path) ?? undefined,
          },
        ]
      : [],
}))
useSeoMeta({
  ogType: 'website',
  ogSiteName: 'Подопригора — юридическая практика',
})
</script>

<template>
  <a class="skip-link" href="#main-content">Перейти к содержимому</a>
  <LayoutSiteNavigation />
  <NuxtPage />
</template>
