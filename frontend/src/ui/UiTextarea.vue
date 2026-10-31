<script setup lang="ts">
import { computed } from 'vue'
import UiFormField from './UiFormField.vue'
import { cn, uid } from './utils'

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    error?: string
    placeholder?: string
    rows?: number
    disabled?: boolean
    readonly?: boolean
    required?: boolean
    maxlength?: number
    counter?: boolean
    resize?: boolean
    id?: string
  }>(),
  { rows: 4, counter: true, resize: true },
)

const model = defineModel<string>({ default: '' })
const areaId = props.id ?? uid('textarea')

const counterText = computed(() =>
  props.counter && props.maxlength
    ? `${model.value?.length ?? 0}/${props.maxlength}`
    : undefined,
)
</script>

<template>
  <UiFormField
    :label="label"
    :for="areaId"
    :hint="hint"
    :error="error"
    :required="required"
    :aside="counterText"
  >
    <textarea
      :id="areaId"
      v-model="model"
      :rows="rows"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :required="required"
      :maxlength="maxlength"
      :aria-invalid="Boolean(error) || undefined"
      :class="
        cn(
          'w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-text',
          'placeholder:text-text-subtle/80 transition-[border-color,box-shadow] duration-150',
          'focus:outline-none focus:ring-4',
          'disabled:cursor-not-allowed disabled:bg-surface-inset disabled:text-text-subtle',
          'read-only:bg-surface-inset read-only:text-text-muted',
          resize ? 'resize-y' : 'resize-none',
          error
            ? 'border-danger focus:border-danger focus:ring-danger/15'
            : 'border-border hover:border-border-strong focus:border-accent focus:ring-accent/15',
        )
      "
    />
  </UiFormField>
</template>
