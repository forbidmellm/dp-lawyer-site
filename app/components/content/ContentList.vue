<script setup lang="ts">
import ArrowIcon from '~/components/ui/ArrowIcon.vue'
type ContentKind = 'publications' | 'cases'
type ListItem = {
  slug: string
  title: string
  summary: string
  image?: string | null
}
const props = defineProps<{ kind: ContentKind; title: string }>()
const { data, error } = await useFetch<ListItem[]>(`/api/${props.kind}`)
if (error.value)
  throw createError({
    status: error.value.status || 500,
    statusText: 'Не удалось загрузить материалы',
  })
useSeoMeta({
  title: `${props.title} — Подопригора Дмитрий Андреевич`,
  ogTitle: `${props.title} — Подопригора Дмитрий Андреевич`,
})
</script>

<template>
  <main id="main-content" class="content-page page-width">
    <p class="eyebrow">ПОДОПРИГОРА / ЮРИСТ</p>
    <h1>{{ title }}<span class="accent">.</span></h1>
    <p v-if="!data?.length" class="content-empty">
      Опубликованных материалов пока нет.
    </p>
    <div v-else class="content-list">
      <NuxtLink
        v-for="item in data"
        :key="item.slug"
        :to="`/${kind}/${item.slug}`"
        class="content-list-item glass-card"
      >
        <img
          v-if="item.image"
          :src="item.image"
          :alt="item.title"
          loading="lazy"
        />
        <h2>{{ item.title }}</h2>
        <p>{{ item.summary }}</p>
        <ArrowIcon />
      </NuxtLink>
    </div>
  </main>
</template>
