<script setup lang="ts">
import type { z } from 'zod'
import { settingsSchema } from '~~/shared/schemas/settings'
type Settings = z.infer<typeof settingsSchema>
type Media = { id: string; url: string; size: number }
const { data, error } = await useFetch<Settings>('/api/admin/settings')
if (error.value || !data.value)
  throw createError({
    status: error.value?.status || 500,
    statusText: 'Не удалось загрузить настройки',
  })
const form = reactive<Settings>({ ...data.value })
const { data: media, refresh } = await useFetch<Media[]>('/api/admin/media')
const message = ref('')
const uploadMessage = ref('')
const pending = ref(false)
const errors = ref<Record<string, string>>({})
function formatPhone(): void {
  const digits = form.phone.replace(/\D/g, '')
  if (
    digits.length === 11 &&
    (digits.startsWith('7') || digits.startsWith('8'))
  ) {
    form.phone = `+7 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7, 9)}-${digits.slice(9)}`
  }
}

async function save(): Promise<void> {
  message.value = ''
  errors.value = {}
  const result = settingsSchema.safeParse(form)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0]
      if (typeof field === 'string') errors.value[field] = issue.message
    }
    message.value = 'Проверьте выделенные поля.'
    return
  }
  pending.value = true
  try {
    await $fetch('/api/admin/settings', { method: 'PUT', body: result.data })
    Object.assign(form, result.data)
    message.value = 'Настройки сохранены.'
  } catch {
    message.value =
      'Не удалось сохранить настройки. Проверьте соединение и повторите попытку.'
  } finally {
    pending.value = false
  }
}
async function upload(event: Event): Promise<void> {
  const target = event.target
  if (!(target instanceof HTMLInputElement)) return
  const file = target.files?.[0]
  if (!file) return
  uploadMessage.value = ''
  if (file.size > 5 * 1024 * 1024) {
    uploadMessage.value = 'Размер файла не должен превышать 5 МБ.'
    target.value = ''
    return
  }
  pending.value = true
  try {
    const uploaded = await $fetch<Media>('/api/admin/media', {
      method: 'POST',
      body: file,
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
    })
    await refresh()
    form.photoId = uploaded.id
    uploadMessage.value =
      'Изображение загружено и выбрано. Сохраните настройки, чтобы оно появилось на сайте.'
  } catch {
    uploadMessage.value = 'Не удалось загрузить изображение.'
  } finally {
    target.value = ''
    pending.value = false
  }
}
useSeoMeta({ title: 'Настройки сайта', robots: 'noindex, nofollow' })
</script>

<template>
  <main id="main-content" class="content-page page-width">
    <NuxtLink to="/admin" class="content-back">← Управление</NuxtLink>
    <h1>Настройки сайта</h1>
    <p>Все поля необязательны. Заполненные контакты будут показаны на сайте.</p>
    <form class="admin-form admin-edit" @submit.prevent="save">
      <label>Имя<input v-model="form.fullName" maxlength="200" /></label
      ><label>Слоган<input v-model="form.slogan" maxlength="200" /></label
      ><label
        >Биография<textarea v-model="form.biography" maxlength="10000" />
      </label>
      <label
        >Телефон<input
          v-model="form.phone"
          type="tel"
          maxlength="30"
          placeholder="+7 (900) 000-00-00"
          :aria-invalid="Boolean(errors.phone)"
          aria-describedby="phone-error"
          @blur="formatPhone"
        /><span v-if="errors.phone" id="phone-error" class="field-error">{{
          errors.phone
        }}</span></label
      >
      <label
        >Telegram<input
          v-model="form.telegram"
          placeholder="@username или https://t.me/username"
          :aria-invalid="Boolean(errors.telegram)"
          aria-describedby="telegram-error"
        /><span
          v-if="errors.telegram"
          id="telegram-error"
          class="field-error"
          >{{ errors.telegram }}</span
        ></label
      >
      <label
        >VK<input
          v-model="form.vk"
          placeholder="Имя или https://vk.com/имя"
          :aria-invalid="Boolean(errors.vk)"
          aria-describedby="vk-error"
        /><span v-if="errors.vk" id="vk-error" class="field-error">{{
          errors.vk
        }}</span></label
      >
      <label
        >MAX<input
          v-model="form.max"
          placeholder="Ссылка или идентификатор после /u/"
          :aria-invalid="Boolean(errors.max)"
          aria-describedby="max-error"
        /><span v-if="errors.max" id="max-error" class="field-error">{{
          errors.max
        }}</span></label
      >
      <label
        >Instagram<input
          v-model="form.instagram"
          placeholder="@username или ссылка на профиль"
          :aria-invalid="Boolean(errors.instagram)"
          aria-describedby="instagram-error"
        /><span
          v-if="errors.instagram"
          id="instagram-error"
          class="field-error"
          >{{ errors.instagram }}</span
        ></label
      >
      <label
        >SEO-заголовок<input v-model="form.seoTitle" maxlength="200" /></label
      ><label
        >SEO-описание<textarea v-model="form.seoDescription" maxlength="500" />
      </label>
      <fieldset>
        <legend>Фотография специалиста</legend>
        <label class="photo-empty-option"
          ><input v-model="form.photoId" type="radio" :value="null" /> Не
          выбрана</label
        >
        <div class="media-grid">
          <label v-for="item in media" :key="item.id"
            ><input v-model="form.photoId" type="radio" :value="item.id" /><img
              :src="item.url"
              alt="Загруженное изображение"
            /><span>{{ item.url }}</span></label
          >
        </div>
      </fieldset>
      <p v-if="message" role="status">{{ message }}</p>
      <button class="button" type="submit" :disabled="pending">
        Сохранить настройки
      </button>
    </form>
    <div class="admin-edit media-upload">
      <label
        >Фотография: JPEG, PNG или WebP до 5 МБ<input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          :disabled="pending"
          @change="upload"
      /></label>
      <p v-if="!uploadMessage">Загрузка начнётся сразу после выбора файла.</p>
      <p v-if="uploadMessage" role="status">{{ uploadMessage }}</p>
    </div>
  </main>
</template>

<style scoped>
[aria-invalid='true'] {
  border-color: #b42318;
  outline: 1px solid #b42318;
}

.field-error {
  color: #a11b12;
}
</style>
