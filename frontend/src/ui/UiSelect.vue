<script setup lang="ts">
import UiFormField from './UiFormField.vue'
import UiIcon from './UiIcon.vue'
import type { IconName } from './icons'
import type { SelectOption } from './types'
import { cn, uid } from './utils'

const props = withDefaults(
  defineProps<{
    options: SelectOption[]
    label?: string
    hint?: string
    error?: string
    placeholder?: string
    size?: 'sm' | 'md' | 'lg'
    icon?: IconName
    disabled?: boolean
    required?: boolean
    id?: string
  }>(),
  { size: 'md', placeholder: 'Seleccionar…' },
)

const model = defineModel<string | number | null>({ default: null })
const selectId = props.id ?? uid('select')

const sizes = {
  sm: 'h-9 text-[13px] rounded-lg',
  md: 'h-10.5 text-sm rounded-lg',
  lg: 'h-12 text-[15px] rounded-xl',
}
</script>

<template>
  <UiFormField
    :label="label"
    :for="selectId"
    :hint="hint"
    :error="error"
    :required="required"
  >
    <div class="relative">
      <div
        v-if="icon"
        class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-text-subtle"
      >
        <UiIcon :name="icon" :size="16" />
      </div>

      <select
        :id="selectId"
        v-model="model"
        :disabled="disabled"
        :required="required"
        :aria-invalid="Boolean(error) || undefined"
        :class="
          cn(
            'w-full appearance-none border bg-surface pr-10 pl-3.5 text-text',
            'transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-4',
            'disabled:cursor-not-allowed disabled:bg-surface-inset disabled:text-text-subtle',
            sizes[size],
            model === null || model === '' ? 'text-text-subtle/80' : '',
            error
              ? 'border-danger focus:border-danger focus:ring-danger/15'
              : 'border-border hover:border-border-strong focus:border-accent focus:ring-accent/15',
            icon && 'pl-10',
          )
        "
      >
        <option :value="null" disabled>{{ placeholder }}</option>
        <option
          v-for="opt in options"
          :key="opt.value"
          :value="opt.value"
          :disabled="opt.disabled"
          class="bg-surface text-text"
        >
          {{ opt.label }}
        </option>
      </select>

      <div
        class="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-text-subtle"
      >
        <UiIcon name="chevron-down" :size="16" />
      </div>
    </div>
  </UiFormField>
</template>
