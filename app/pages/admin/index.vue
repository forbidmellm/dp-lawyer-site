<script setup lang="ts">
async function logout(): Promise<void> {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await navigateTo('/admin/login')
}
useSeoMeta({ title: 'Управление сайтом', robots: 'noindex, nofollow' })
</script>

<template>
  <main id="main-content" class="content-page page-width">
    <div class="admin-panel glass-card">
      <p class="eyebrow">УПРАВЛЕНИЕ САЙТОМ</p>
      <h1>Управление сайтом</h1>
      <div class="admin-list">
        <NuxtLink class="admin-list-link" to="/admin/users"
          >Администраторы →</NuxtLink
        >
        <NuxtLink class="admin-list-link" to="/admin/change-password"
          >Сменить пароль →</NuxtLink
        >
        <NuxtLink class="admin-list-link" to="/admin/inquiries"
          >Обращения →</NuxtLink
        ><NuxtLink class="admin-list-link" to="/admin/legal"
          >Политика и согласие →</NuxtLink
        >
        <NuxtLink class="admin-list-link" to="/admin/practice"
          >Направления практики →</NuxtLink
        ><NuxtLink class="admin-list-link" to="/admin/publications"
          >Публикации →</NuxtLink
        ><NuxtLink class="admin-list-link" to="/admin/settings"
          >Настройки и изображения →</NuxtLink
        ><NuxtLink class="admin-list-link" to="/admin/cases"
          >Судебные дела →</NuxtLink
        >
      </div>
      <button class="button" type="button" @click="logout">Выйти</button>
    </div>
  </main>
</template>
