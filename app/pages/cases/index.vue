<script setup lang="ts">
definePageMeta({
  middleware: () => navigateTo('/#cases', { redirectCode: 301 }),
})
</script>

<template>
  <main />
</template>
