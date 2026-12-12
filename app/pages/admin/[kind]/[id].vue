<script setup lang="ts">
import { contentKindSchema } from '~~/shared/schemas/admin-content'
import RichEditor from '~/components/admin/RichEditor.vue'
type Entry = {
  slug: string
  title: string
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  description?: string
  excerpt?: string
  content?: string
  image?: string | null
  coverImage?: string | null
  sortOrder?: number
  seoTitle?: string | null
  seoDescription?: string | null
  situation?: string
  legalPosition?: string
  result?: string
  practiceAreaId?: number | null
  publishedAt?: string | null
}
const route = useRoute()
const parsedKind = contentKindSchema.safeParse(route.params.kind)
if (!parsedKind.success)
  throw createError({ status: 404, statusText: 'Раздел не найден' })
const kind = parsedKind.data
const id = typeof route.params.id === 'string' ? route.params.id : ''
const isNew = id === 'new'
const labels = {
  practice: 'Практика',
  publications: 'Публикации',
  cases: 'Судебные дела',
}
const form = reactive<Entry & { content: string }>({
  slug: '',
  title: '',
  status: 'DRAFT',
  description: '',
  excerpt: '',
  content: '',
  image: null,
  coverImage: null,
  sortOrder: 0,
  seoTitle: null,
  seoDescription: null,
  situation: '',
  legalPosition: '',
  result: '',
  practiceAreaId: null,
  publishedAt: null,
})
if (!isNew) {
  const { data, error } = await useFetch<Entry>(`/api/admin/${kind}/${id}`)
  if (error.value || !data.value)
    throw createError({
      status: error.value?.status || 404,
      statusText: 'Материал не найден',
    })
  Object.assign(form, data.value)
}
const { data: images } =
  await useFetch<{ id: string; url: string }[]>('/api/admin/media')
const message = ref('')
const saving = ref(false)
async function save(): Promise<void> {
  message.value = ''
  saving.value = true
  const common = { slug: form.slug, title: form.title, status: form.status }
  const body =
    kind === 'practice'
      ? {
          ...common,
          description: form.description,
          content: form.content,
          image: form.image,
          sortOrder: form.sortOrder,
          seoTitle: form.seoTitle,
          seoDescription: form.seoDescription,
        }
      : kind === 'publications'
        ? {
            ...common,
            excerpt: form.excerpt,
            content: form.content,
            coverImage: form.coverImage,
            publishedAt: form.publishedAt || null,
            seoTitle: form.seoTitle,
            seoDescription: form.seoDescription,
          }
        : {
            ...common,
            situation: form.situation,
            legalPosition: form.legalPosition,
            result: form.result,
            practiceAreaId:
              typeof form.practiceAreaId === 'number'
                ? form.practiceAreaId
                : null,
            publishedAt: form.publishedAt || null,
          }
  try {
    await $fetch(isNew ? `/api/admin/${kind}` : `/api/admin/${kind}/${id}`, {
      method: isNew ? 'POST' : 'PUT',
      body,
    })
    await navigateTo(`/admin/${kind}`)
  } catch {
    message.value =
      'Не удалось сохранить. Проверьте поля и уникальность адреса.'
  } finally {
    saving.value = false
  }
}
useSeoMeta({ title: 'Редактирование материала', robots: 'noindex, nofollow' })
</script>

<template>
  <main id="main-content" class="content-page page-width">
    <NuxtLink :to="`/admin/${kind}`" class="content-back"
      >← {{ labels[kind] }}</NuxtLink
    >
    <h1>{{ isNew ? 'Новый материал' : 'Редактирование' }}</h1>
    <form class="admin-form admin-edit" @submit.prevent="save">
      <label
        >Заголовок<input v-model="form.title" required maxlength="200"
      /></label>
      <label
        >Адрес (латиница и дефисы)<input
          v-model="form.slug"
          required
          maxlength="160"
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
      /></label>
      <label
        >Статус<select v-model="form.status">
          <option value="DRAFT">Черновик</option>
          <option value="PUBLISHED">Опубликован</option>
          <option value="ARCHIVED">Архив</option>
        </select></label
      >
      <template v-if="kind === 'practice'"
        ><label
          >Краткое описание<textarea
            v-model="form.description"
            maxlength="2000"
          /></label
        ><label
          >Порядок<input
            v-model.number="form.sortOrder"
            type="number"
            min="0"
            max="100000" /></label
      ></template>
      <label v-if="kind === 'publications'"
        >Анонс<textarea v-model="form.excerpt" maxlength="2000" />
      </label>
      <label v-if="kind === 'practice'"
        >Изображение<select v-model="form.image">
          <option :value="null">Без изображения</option>
          <option v-for="image in images" :key="image.id" :value="image.url">
            {{ image.id }}
          </option>
        </select></label
      ><label v-if="kind === 'publications'"
        >Обложка<select v-model="form.coverImage">
          <option :value="null">Без изображения</option>
          <option v-for="image in images" :key="image.id" :value="image.url">
            {{ image.id }}
          </option>
        </select></label
      >
      <template v-if="kind !== 'cases'"
        ><span>Текст материала</span
        ><ClientOnly><RichEditor v-model="form.content" /></ClientOnly
        ><label
          >SEO-заголовок<input v-model="form.seoTitle" maxlength="200" /></label
        ><label
          >SEO-описание<textarea
            v-model="form.seoDescription"
            maxlength="500"
          /></label
      ></template>
      <template v-else
        ><label
          >ID направления (необязательно)<input
            v-model.number="form.practiceAreaId"
            type="number"
            min="1" /></label
        ><label
          >Ситуация<textarea
            v-model="form.situation"
            maxlength="20000"
          /></label
        ><label
          >Правовая позиция<textarea
            v-model="form.legalPosition"
            maxlength="20000"
          /></label
        ><label
          >Результат<textarea v-model="form.result" maxlength="20000" /></label
      ></template>
      <label v-if="kind !== 'practice'"
        >Дата публикации (ISO 8601, необязательно)<input
          v-model="form.publishedAt"
          placeholder="2026-01-01T12:00:00Z"
      /></label>
      <p v-if="message" role="alert">{{ message }}</p>
      <button class="button" type="submit" :disabled="saving">
        {{ saving ? 'Сохранение…' : 'Сохранить' }}
      </button>
    </form>
  </main>
</template>
