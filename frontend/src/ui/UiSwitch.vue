<script setup lang="ts">
import { cn, uid } from './utils'

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    disabled?: boolean
    size?: 'sm' | 'md'
    id?: string
  }>(),
  { size: 'md' },
)

const model = defineModel<boolean>({ default: false })
const switchId = props.id ?? uid('switch')

const track = {
  sm: 'h-5 w-9',
  md: 'h-6 w-11',
}
const thumb = {
  sm: 'size-3.5 peer-checked:translate-x-4',
  md: 'size-4.5 peer-checked:translate-x-5',
}
</script>

<template>
  <label
    :for="switchId"
    :class="
      cn(
        'group inline-flex items-start gap-3',
        disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer',
      )
    "
  >
    <span class="relative inline-flex shrink-0 items-center">
      <input
        :id="switchId"
        v-model="model"
        type="checkbox"
        role="switch"
        :disabled="disabled"
        :class="
          cn(
            'peer cursor-pointer appearance-none rounded-full border border-border-strong bg-surface-3',
            'transition-colors duration-200 checked:border-primary checked:bg-primary',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            'disabled:cursor-not-allowed',
            track[size],
          )
        "
      />
      <span
        :class="
          cn(
            'pointer-events-none absolute left-[3px] rounded-full bg-white shadow-sm',
            'transition-transform duration-200 ease-[var(--ease-snap)]',
            'peer-checked:bg-primary-fg',
            thumb[size],
          )
        "
      />
    </span>

    <span v-if="label || hint || $slots.default" class="min-w-0 leading-snug">
      <span class="block text-sm text-text select-none">
        <slot>{{ label }}</slot>
      </span>
      <span v-if="hint" class="mt-0.5 block text-[12px] text-text-subtle">{{ hint }}</span>
    </span>
  </label>
</template>
