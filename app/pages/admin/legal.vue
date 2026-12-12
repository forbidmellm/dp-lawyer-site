<script setup lang="ts">
type Legal = {
  version: string
  policy: string
  consent: string
  retentionDays: number
}
const { data: response } = await useFetch<{ document: Legal | null }>(
  '/api/legal',
)
const current = computed(() => response.value?.document ?? null)
const form = reactive<Legal>({
  version: '',
  policy: current.value?.policy || '',
  consent: current.value?.consent || '',
  retentionDays: current.value?.retentionDays || 30,
})
const message = ref('')
async function save(): Promise<void> {
  message.value = ''
  try {
    await $fetch('/api/admin/legal', { method: 'POST', body: form })
    message.value = 'Новая версия сохранена. Форма обращений доступна.'
  } catch {
    message.value =
      'Не удалось сохранить. Проверьте поля и уникальность версии.'
  }
}
useSeoMeta({ title: 'Документы и согласие', robots: 'noindex, nofollow' })
</script>

<template>
  <main id="main-content" class="content-page page-width">
    <NuxtLink to="/admin" class="content-back">← Управление</NuxtLink>
    <h1>Документы и согласие</h1>
    <p class="admin-edit">
      Сохранение делает новую версию действующей и включает форму. Убедитесь,
      что тексты, реквизиты и срок хранения проверены и согласованы. Старые
      версии сохраняются.
    </p>
    <p v-if="current" class="admin-empty">
      Текущая версия: {{ current.version }}
    </p>
    <form class="admin-form admin-edit" @submit.prevent="save">
      <label
        >Новая версия<input
          v-model="form.version"
          required
          pattern="[A-Za-z0-9._-]{1,64}"
      /></label>
      <label
        >Политика обработки данных<textarea
          v-model="form.policy"
          required
          minlength="30"
          maxlength="30000"
        />
      </label>
      <label
        >Отдельное согласие<textarea
          v-model="form.consent"
          required
          minlength="30"
          maxlength="15000"
        />
      </label>
      <label
        >Срок хранения обращений, дней<input
          v-model.number="form.retentionDays"
          required
          type="number"
          min="1"
          max="3650"
      /></label>
      <p v-if="message" role="status">{{ message }}</p>
      <button class="button" type="submit">Сохранить новую версию</button>
    </form>
  </main>
</template>
