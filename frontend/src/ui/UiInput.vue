<script setup lang="ts">
import { computed, useSlots } from 'vue'
import UiFormField from './UiFormField.vue'
import UiIcon from './UiIcon.vue'
import type { IconName } from './icons'
import { cn, uid } from './utils'

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    error?: string
    placeholder?: string
    type?: string
    size?: 'sm' | 'md' | 'lg'
    icon?: IconName
    iconRight?: IconName
    disabled?: boolean
    readonly?: boolean
    required?: boolean
    clearable?: boolean
    autocomplete?: string
    max?: string | number
    min?: string | number
    step?: string | number
    maxlength?: number
    /** Muestra el contador de caracteres junto a la etiqueta */
    counter?: boolean
    id?: string
  }>(),
  { type: 'text', size: 'md' },
)

const model = defineModel<string | number | null>({ default: '' })
const slots = useSlots()
const inputId = props.id ?? uid('input')

const sizes = {
  sm: 'h-9 text-[13px] rounded-lg',
  md: 'h-10.5 text-sm rounded-lg',
  lg: 'h-12 text-[15px] rounded-xl',
}

const hasLeft = computed(() => Boolean(props.icon || slots.prefix))
const hasRight = computed(
  () => Boolean(props.iconRight || slots.suffix || (props.clearable && model.value)),
)
const counterText = computed(() =>
  props.counter && props.maxlength
    ? `${String(model.value ?? '').length}/${props.maxlength}`
    : undefined,
)
</script>

<template>
  <UiFormField
    :label="label"
    :for="inputId"
    :hint="hint"
    :error="error"
    :required="required"
    :aside="counterText"
  >
    <div class="relative">
      <div
        v-if="hasLeft"
        class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-text-subtle"
      >
        <slot name="prefix">
          <UiIcon v-if="icon" :name="icon" :size="16" />
        </slot>
      </div>

      <input
        :id="inputId"
        v-model="model"
        :type="type"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :autocomplete="autocomplete"
        :max="max"
        :min="min"
        :step="step"
        :maxlength="maxlength"
        :aria-invalid="Boolean(error) || undefined"
        :class="
          cn(
            'w-full border bg-surface text-text placeholder:text-text-subtle/80',
            'px-3.5 transition-[border-color,box-shadow,background-color] duration-150',
            'focus:outline-none focus:ring-4',
            'disabled:cursor-not-allowed disabled:bg-surface-inset disabled:text-text-subtle',
            'read-only:bg-surface-inset read-only:text-text-muted',
            sizes[size],
            error
              ? 'border-danger focus:border-danger focus:ring-danger/15'
              : 'border-border shadow-xs hover:border-border-strong focus:border-accent focus:shadow-[0_6px_18px_-10px_rgb(from_var(--accent)_r_g_b/0.55)] focus:ring-accent/15',
            hasLeft && 'pl-10',
            hasRight && 'pr-10',
          )
        "
      />

      <div
        v-if="hasRight"
        class="absolute inset-y-0 right-0 flex items-center pr-3 text-text-subtle"
      >
        <slot name="suffix">
          <button
            v-if="clearable && model"
            type="button"
            class="rounded-full p-0.5 transition-colors hover:bg-surface-3 hover:text-text"
            aria-label="Limpiar"
            @click="model = ''"
          >
            <UiIcon name="x" :size="14" />
          </button>
          <UiIcon v-else-if="iconRight" :name="iconRight" :size="16" />
        </slot>
      </div>
    </div>
  </UiFormField>
</template>
