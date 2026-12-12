<script setup lang="ts">
type Inquiry = {
  id: number
  name: string
  contact: string
  message: string
  status: 'NEW' | 'IN_PROGRESS' | 'CLOSED'
  consentAt: number
  expiresAt: number
}
const { data, refresh, error } = await useFetch<Inquiry[]>(
  '/api/admin/inquiries',
)
if (error.value)
  throw createError({
    status: error.value.status || 500,
    statusText: 'Не удалось загрузить обращения',
  })
const message = ref('')
async function changeStatus(id: number, event: Event): Promise<void> {
  const target = event.target
  if (!(target instanceof HTMLSelectElement)) return
  try {
    await $fetch(`/api/admin/inquiries/${String(id)}`, {
      method: 'PUT',
      body: { status: target.value },
    })
    await refresh()
  } catch {
    message.value = 'Не удалось изменить статус.'
  }
}
async function remove(id: number): Promise<void> {
  if (!confirm('Удалить обращение?')) return
  try {
    await $fetch(`/api/admin/inquiries/${String(id)}`, { method: 'DELETE' })
    await refresh()
  } catch {
    message.value = 'Не удалось удалить обращение.'
  }
}
useSeoMeta({ title: 'Обращения', robots: 'noindex, nofollow' })
</script>

<template>
  <main id="main-content" class="content-page page-width">
    <NuxtLink to="/admin" class="content-back">← Управление</NuxtLink>
    <h1>Обращения</h1>
    <p v-if="message" role="alert">{{ message }}</p>
    <p v-if="!data?.length">Обращений пока нет.</p>
    <div v-else class="inquiry-list">
      <article
        v-for="item in data"
        :key="item.id"
        class="glass-card inquiry-card"
      >
        <h2>{{ item.name }}</h2>
        <p>{{ item.contact }}</p>
        <p class="inquiry-message">{{ item.message }}</p>
        <p>
          Согласие:
          {{
            new Date(item.consentAt).toLocaleString('ru-RU', {
              timeZone: 'Europe/Moscow',
            })
          }}
        </p>
        <p>
          Удаление после:
          {{
            new Date(item.expiresAt).toLocaleDateString('ru-RU', {
              timeZone: 'Europe/Moscow',
            })
          }}
        </p>
        <label
          >Статус<select
            :value="item.status"
            @change="changeStatus(item.id, $event)"
          >
            <option value="NEW">Новое</option>
            <option value="IN_PROGRESS">В работе</option>
            <option value="CLOSED">Закрыто</option>
          </select></label
        ><button type="button" class="admin-delete" @click="remove(item.id)">
          Удалить
        </button>
      </article>
    </div>
  </main>
</template>
