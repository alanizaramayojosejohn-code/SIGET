<script setup lang="ts">
import { computed, ref } from 'vue'
import UiFormField from './UiFormField.vue'
import UiIcon from './UiIcon.vue'
import UiIconButton from './UiIconButton.vue'
import { cn, formatBytes, uid } from './utils'

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    error?: string
    /** Tipos aceptados, p. ej. '.pdf,.docx' */
    accept?: string
    multiple?: boolean
    disabled?: boolean
    required?: boolean
    /** Tamaño máximo por archivo, en MB */
    maxSizeMb?: number
  }>(),
  { accept: '.pdf', maxSizeMb: 25 },
)

const emit = defineEmits<{ reject: [reason: string, file: File] }>()

const files = defineModel<File[]>({ default: () => [] })
const inputId = uid('file')
const input = ref<HTMLInputElement | null>(null)
const dragging = ref(false)

const formatsLabel = computed(() =>
  props.accept
    .split(',')
    .map((p) => p.trim().replace(/^\./, '').toUpperCase())
    .filter(Boolean)
    .join(' · '),
)

function accepts(file: File): boolean {
  if (props.maxSizeMb && file.size > props.maxSizeMb * 1024 * 1024) {
    emit('reject', `El archivo supera ${props.maxSizeMb} MB`, file)
    return false
  }
  if (!props.accept) return true

  const patterns = props.accept.split(',').map((p) => p.trim().toLowerCase())
  const name = file.name.toLowerCase()
  const ok = patterns.some((p) =>
    p.startsWith('.') ? name.endsWith(p) : file.type === p || file.type.startsWith(p.replace('/*', '/')),
  )
  if (!ok) emit('reject', 'Formato no permitido', file)
  return ok
}

function add(list: FileList | null) {
  if (!list || props.disabled) return
  const incoming = Array.from(list).filter(accepts)
  files.value = props.multiple ? [...files.value, ...incoming] : incoming.slice(0, 1)
}

function remove(index: number) {
  files.value = files.value.filter((_, i) => i !== index)
}

function onDrop(e: DragEvent) {
  dragging.value = false
  add(e.dataTransfer?.files ?? null)
}
</script>

<template>
  <UiFormField :label="label" :hint="hint" :error="error" :required="required">
    <div
      :class="
        cn(
          'relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors duration-200',
          disabled
            ? 'cursor-not-allowed border-border bg-surface-inset opacity-60'
            : 'cursor-pointer',
          dragging
            ? 'border-accent bg-accent-soft/60'
            : error
              ? 'border-danger/50 bg-danger-soft/30'
              : 'border-border hover:border-accent/60 hover:bg-surface-2',
        )
      "
      @click="!disabled && input?.click()"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <div
        :class="
          cn(
            'grid size-11 place-items-center rounded-xl transition-colors',
            dragging ? 'bg-accent text-accent-fg' : 'bg-surface-3 text-text-muted',
          )
        "
      >
        <UiIcon name="upload" :size="20" />
      </div>

      <p class="text-[13.5px] font-medium text-text">
        Arrastra el archivo o
        <span class="text-accent underline-offset-2 hover:underline">búscalo en tu equipo</span>
      </p>
      <p class="text-[12px] text-text-subtle">{{ formatsLabel }} · hasta {{ maxSizeMb }} MB</p>

      <input
        :id="inputId"
        ref="input"
        type="file"
        class="hidden"
        :accept="accept"
        :multiple="multiple"
        :disabled="disabled"
        @change="add(($event.target as HTMLInputElement).files); ($event.target as HTMLInputElement).value = ''"
      />
    </div>

    <ul v-if="files.length" class="mt-2.5 flex flex-col gap-2">
      <li
        v-for="(file, i) in files"
        :key="`${file.name}-${i}`"
        class="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5"
      >
        <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-soft-fg">
          <UiIcon name="file-text" :size="16" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-[13px] font-medium text-text">{{ file.name }}</p>
          <p class="text-[11.5px] text-text-subtle">{{ formatBytes(file.size) }}</p>
        </div>
        <UiIconButton
          icon="trash"
          label="Quitar archivo"
          size="sm"
          variant="ghost"
          class="hover:text-danger"
          @click.stop="remove(i)"
        />
      </li>
    </ul>
  </UiFormField>
</template>
