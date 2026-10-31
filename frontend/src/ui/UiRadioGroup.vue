<script setup lang="ts">
import UiFormField from './UiFormField.vue'
import UiIcon from './UiIcon.vue'
import type { RadioOption } from './types'
import { cn, uid } from './utils'

const props = withDefaults(
  defineProps<{
    options: RadioOption[]
    label?: string
    hint?: string
    error?: string
    required?: boolean
    /** `cards` muestra cada opción como tarjeta seleccionable */
    variant?: 'list' | 'cards'
    columns?: 1 | 2 | 3
  }>(),
  { variant: 'list', columns: 1 },
)

const model = defineModel<string | number | null>({ default: null })
const groupName = uid('radio')

const cols = { 1: 'grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' }
</script>

<template>
  <UiFormField :label="label" :hint="hint" :error="error" :required="required">
    <div
      role="radiogroup"
      :class="cn('grid gap-2.5', props.variant === 'cards' ? cols[columns] : 'grid-cols-1')"
    >
      <label
        v-for="opt in options"
        :key="opt.value"
        :class="
          cn(
            'group relative flex items-start gap-3',
            opt.disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer',
            props.variant === 'cards' &&
              'rounded-xl border p-3.5 transition-[border-color,background-color,box-shadow] duration-150',
            props.variant === 'cards' &&
              (model === opt.value
                ? 'border-accent bg-accent-soft/50 shadow-xs ring-1 ring-accent/20'
                : 'border-border bg-surface hover:border-border-strong hover:bg-surface-2'),
          )
        "
      >
        <span class="relative mt-px flex size-[18px] shrink-0 items-center justify-center">
          <input
            v-model="model"
            type="radio"
            :name="groupName"
            :value="opt.value"
            :disabled="opt.disabled"
            class="peer size-[18px] cursor-pointer appearance-none rounded-full border border-border-strong bg-surface transition-colors duration-150 checked:border-[5px] checked:border-primary hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed"
          />
        </span>

        <span class="min-w-0 flex-1 leading-snug">
          <span class="flex items-center gap-2 text-sm font-medium text-text select-none">
            <UiIcon v-if="opt.icon" :name="opt.icon" :size="15" class="text-text-muted" />
            {{ opt.label }}
          </span>
          <span v-if="opt.hint" class="mt-0.5 block text-[12px] leading-relaxed text-text-subtle">
            {{ opt.hint }}
          </span>
        </span>
      </label>
    </div>
  </UiFormField>
</template>
