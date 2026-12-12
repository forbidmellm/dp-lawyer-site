<script setup lang="ts">
type Legal = { version: string; policy: string; consent: string }
const props = defineProps<{ kind: 'policy' | 'consent'; title: string }>()
const { data: response, error } = await useFetch<{ document: Legal | null }>(
  '/api/legal',
)
const data = computed(() => response.value?.document ?? null)
if (error.value)
  throw createError({
    status: 500,
    statusText: 'Не удалось загрузить документ',
  })
useSeoMeta({ title: `${props.title} — Подопригора`, ogTitle: props.title })
</script>
<template>
  <main id="main-content" class="content-page page-width">
    <h1>{{ title }}</h1>
    <p v-if="!data">Документ пока не опубликован.</p>
    <template v-else
      ><p>Версия: {{ data.version }}</p>
      <div class="content-body">{{ data[kind] }}</div></template
    >
  </main>
</template>
