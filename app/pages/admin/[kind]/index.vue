<script setup lang="ts">
import { contentKindSchema } from '~~/shared/schemas/admin-content'
type Entry = {
  id: number
  title: string
  slug: string
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
}
const statusLabels = {
  DRAFT: 'Черновик',
  PUBLISHED: 'Опубликован',
  ARCHIVED: 'Архив',
}
const route = useRoute()
const result = contentKindSchema.safeParse(route.params.kind)
if (!result.success)
  throw createError({ status: 404, statusText: 'Раздел не найден' })
const kind = result.data
const labels = {
  practice: 'Практика',
  publications: 'Публикации',
  cases: 'Судебные дела',
}
const { data, error } = await useFetch<Entry[]>(`/api/admin/${kind}`)
if (error.value)
  throw createError({
    status: error.value.status || 500,
    statusText: 'Не удалось загрузить материалы',
  })
useSeoMeta({
  title: `${labels[kind]} — управление`,
  robots: 'noindex, nofollow',
})
</script>

<template>
  <main id="main-content" class="content-page page-width">
    <NuxtLink to="/admin" class="content-back">← Управление</NuxtLink>
    <h1>{{ labels[kind] }}</h1>
    <NuxtLink class="button" :to="`/admin/${kind}/new`"
      >Добавить материал</NuxtLink
    >
    <p v-if="!data?.length" class="admin-empty">Материалов пока нет.</p>
    <div v-else class="admin-list">
      <NuxtLink
        v-for="item in data"
        :key="item.id"
        class="admin-list-link"
        :to="`/admin/${kind}/${item.id}`"
        ><strong>{{ item.title }}</strong
        ><span
          >{{ statusLabels[item.status] }} / {{ item.slug }}</span
        ></NuxtLink
      >
    </div>
  </main>
</template>
