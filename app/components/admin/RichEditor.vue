<script setup lang="ts">
import { EditorContent, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
const model = defineModel<string>({ required: true })
const editor = useEditor({
  content: model.value,
  extensions: [
    StarterKit.configure({ heading: { levels: [2, 3] }, link: false }),
  ],
  onUpdate: ({ editor: current }) => {
    model.value = current.getHTML()
  },
})
onBeforeUnmount(() => editor.value?.destroy())
</script>

<template>
  <div v-if="editor" class="editor-shell">
    <div class="editor-toolbar" aria-label="Форматирование текста">
      <button type="button" @click="editor.chain().focus().toggleBold().run()">
        Жирный
      </button>
      <button
        type="button"
        @click="editor.chain().focus().toggleItalic().run()"
      >
        Курсив
      </button>
      <button
        type="button"
        @click="editor.chain().focus().toggleHeading({ level: 2 }).run()"
      >
        Заголовок
      </button>
      <button
        type="button"
        @click="editor.chain().focus().toggleBulletList().run()"
      >
        Список
      </button>
    </div>
    <EditorContent :editor="editor" />
  </div>
</template>
