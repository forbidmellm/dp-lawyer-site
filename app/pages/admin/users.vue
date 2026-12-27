<script setup lang="ts">
import { passwordPolicyError } from '../../../shared/password-policy'
type AdminUser = {
  id: number
  username: string
  isActive: boolean
  mustChangePassword: boolean
  createdAt: number
}
type UsersResponse = { currentId: number; users: AdminUser[] }
const { data, refresh, error } =
  await useFetch<UsersResponse>('/api/admin/users')
if (error.value)
  throw createError({
    status: error.value.status || 500,
    statusText: 'Не удалось загрузить администраторов',
  })
const username = ref('')
const password = ref('')
const resetId = ref<number | null>(null)
const resetPassword = ref('')
const message = ref('')
const pending = ref(false)
async function createUser(): Promise<void> {
  const policyError = passwordPolicyError(password.value)
  if (policyError) {
    message.value = policyError
    return
  }
  pending.value = true
  message.value = ''
  try {
    await $fetch('/api/admin/users', {
      method: 'POST',
      body: { username: username.value, password: password.value },
    })
    username.value = ''
    message.value =
      'Администратор создан. Передайте временный пароль по защищённому каналу.'
    await refresh()
  } catch {
    message.value =
      'Не удалось создать администратора. Проверьте логин и пароль.'
  } finally {
    password.value = ''
    pending.value = false
  }
}
async function setActive(user: AdminUser): Promise<void> {
  if (
    !confirm(
      `${user.isActive ? 'Заблокировать' : 'Разблокировать'} ${user.username}?`,
    )
  )
    return
  pending.value = true
  message.value = ''
  try {
    await $fetch(`/api/admin/users/${String(user.id)}`, {
      method: 'PUT',
      body: { isActive: !user.isActive },
    })
    await refresh()
  } catch {
    message.value = 'Не удалось изменить доступ администратора.'
  } finally {
    pending.value = false
  }
}
function selectReset(id: number | null): void {
  resetId.value = id
  resetPassword.value = ''
}
async function resetUserPassword(): Promise<void> {
  if (resetId.value === null) return
  const policyError = passwordPolicyError(resetPassword.value)
  if (policyError) {
    message.value = policyError
    return
  }
  pending.value = true
  message.value = ''
  try {
    await $fetch(`/api/admin/users/${String(resetId.value)}/password`, {
      method: 'PUT',
      body: { password: resetPassword.value },
    })
    message.value =
      'Пароль сброшен. Передайте временный пароль по защищённому каналу.'
    resetId.value = null
    await refresh()
  } catch {
    message.value = 'Не удалось сбросить пароль.'
  } finally {
    resetPassword.value = ''
    pending.value = false
  }
}
useSeoMeta({ title: 'Администраторы', robots: 'noindex, nofollow' })
</script>

<template>
  <main id="main-content" class="content-page page-width admin-users">
    <NuxtLink to="/admin" class="content-back">← Управление</NuxtLink>
    <h1 class="admin-users-title">Администраторы</h1>
    <p v-if="message" role="status">{{ message }}</p>
    <div class="inquiry-list">
      <article
        v-for="user in data?.users"
        :key="user.id"
        class="glass-card inquiry-card"
      >
        <h2>
          {{ user.username
          }}<span v-if="user.id === data?.currentId"> (вы)</span>
        </h2>
        <p>
          {{ user.isActive ? 'Активен' : 'Заблокирован'
          }}<span v-if="user.mustChangePassword">
            · Требуется смена пароля</span
          >
        </p>
        <template v-if="user.id !== data?.currentId">
          <button
            type="button"
            class="button"
            :disabled="pending"
            @click="setActive(user)"
          >
            {{ user.isActive ? 'Заблокировать' : 'Разблокировать' }}
          </button>
          <button
            type="button"
            class="button"
            :disabled="pending"
            @click="selectReset(user.id)"
          >
            Сбросить пароль
          </button>
          <form
            v-if="resetId === user.id"
            class="admin-form"
            @submit.prevent="resetUserPassword"
          >
            <label
              >Новый временный пароль<input
                v-model="resetPassword"
                type="password"
                autocomplete="new-password"
                required
            /></label>
            <button type="submit" class="button" :disabled="pending">
              Сохранить временный пароль
            </button>
            <button type="button" class="button" @click="selectReset(null)">
              Отмена
            </button>
          </form>
        </template>
      </article>
    </div>
    <section class="glass-card admin-panel">
      <h2>Добавить администратора</h2>
      <form class="admin-form" @submit.prevent="createUser">
        <label
          >Логин<input
            v-model="username"
            autocomplete="off"
            required
            minlength="3"
            maxlength="64"
            pattern="[A-Za-z0-9._-]+"
        /></label>
        <label
          >Временный пароль<input
            v-model="password"
            type="password"
            autocomplete="new-password"
            required
        /></label>
        <p>
          Логин: латинские буквы, цифры, точка, дефис или подчёркивание. Пароль:
          не менее 12 символов и не более 72 байт UTF-8.
        </p>
        <button type="submit" class="button" :disabled="pending">
          Добавить
        </button>
      </form>
    </section>
  </main>
</template>

<style scoped>
.admin-users .admin-users-title {
  font-size: clamp(2rem, 7vw, 4rem);
  overflow-wrap: anywhere;
}

.admin-users .inquiry-list,
.admin-users .admin-form {
  grid-template-columns: minmax(0, 1fr);
}

.admin-users .inquiry-card h2 {
  overflow-wrap: anywhere;
}

.admin-users .button {
  max-width: 100%;
  white-space: normal;
  text-align: center;
}
</style>
