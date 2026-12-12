<script setup lang="ts">
import type { RichNode } from '~~/shared/types/rich-text'
defineProps<{ nodes: RichNode[] }>()
</script>

<template>
  <template v-for="(node, index) in nodes" :key="index">
    <template v-if="node.type === 'text'">{{ node.text }}</template>
    <component :is="node.tag" v-else
      ><ContentRichText :nodes="node.children"
    /></component>
  </template>
</template>
