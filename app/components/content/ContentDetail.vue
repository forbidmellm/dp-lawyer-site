<script setup lang="ts">
import type { RichNode } from '~~/shared/types/rich-text'
import RichText from './RichText.vue'
import ArrowDownIcon from '~/components/ui/ArrowDownIcon.vue'
import ArrowIcon from '~/components/ui/ArrowIcon.vue'
type ContentKind = 'practice' | 'publications' | 'cases'
type Detail = {
  title: string
  image?: string | null
  richContent?: RichNode[]
  description?: string
  excerpt?: string
  situation?: string
  legalPosition?: string
  result?: string
  seoTitle?: string | null
  seoDescription?: string | null
}
const props = defineProps<{ kind: ContentKind; label: string }>()
const route = useRoute()
const slug = typeof route.params.slug === 'string' ? route.params.slug : ''
const { data, error } = await useFetch<Detail>(
  `/api/${props.kind}/${encodeURIComponent(slug)}`,
)
if (error.value)
  throw createError({
    status: error.value.status || 500,
    statusText:
      error.value.status === 404
        ? 'Материал не найден'
        : 'Не удалось загрузить материал',
  })
if (!data.value)
  throw createError({ status: 404, statusText: 'Материал не найден' })
useSeoMeta({
  ogTitle: data.value.seoTitle || data.value.title,
  ogDescription:
    data.value.seoDescription ||
    data.value.description ||
    data.value.excerpt ||
    undefined,
  title:
    data.value.seoTitle ||
    `${data.value.title} — Подопригора Дмитрий Андреевич`,
  description:
    data.value.seoDescription ||
    data.value.description ||
    data.value.excerpt ||
    undefined,
})
</script>

<template>
  <main v-if="data" id="main-content" class="content-page page-width">
    <NuxtLink
      :to="
        kind === 'practice'
          ? '/#practice'
          : kind === 'cases'
            ? '/#cases'
            : '/#publications'
      "
      class="content-back"
      ><ArrowIcon direction="left" /> {{ label }}</NuxtLink
    >
    <h1>{{ data.title }}<span class="accent">.</span></h1>
    <p v-if="data.description || data.excerpt" class="content-lead">
      {{ data.description || data.excerpt }}
    </p>
    <img
      v-if="data.image"
      class="content-image"
      :src="data.image"
      :alt="data.title"
    />
    <div class="content-body">
      <RichText v-if="data.richContent" :nodes="data.richContent" />
      <template v-if="data.situation"
        ><h2>Ситуация</h2>
        <p>{{ data.situation }}</p></template
      ><template v-if="data.legalPosition"
        ><h2>Правовая позиция</h2>
        <p>{{ data.legalPosition }}</p></template
      ><template v-if="data.result"
        ><h2>Результат</h2>
        <p>{{ data.result }}</p></template
      >
    </div>
    <NuxtLink class="button content-contact" to="/#contacts"
      >Обсудить ситуацию <ArrowDownIcon
    /></NuxtLink>
  </main>
</template>
