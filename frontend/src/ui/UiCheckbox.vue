<script setup lang="ts">
import UiIcon from './UiIcon.vue'
import { cn, uid } from './utils'

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    disabled?: boolean
    indeterminate?: boolean
    /** Valor que se agrega/quita cuando el modelo es un arreglo */
    value?: string | number
    id?: string
  }>(),
  {},
)

const model = defineModel<boolean | (string | number)[]>({ default: false })
const boxId = props.id ?? uid('checkbox')
</script>

<template>
  <label
    :for="boxId"
    :class="
      cn(
        'group inline-flex items-start gap-2.5',
        disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer',
      )
    "
  >
    <span class="relative mt-px flex size-[18px] shrink-0 items-center justify-center">
      <input
        :id="boxId"
        v-model="model"
        type="checkbox"
        :value="value"
        :disabled="disabled"
        :indeterminate="indeterminate"
        class="peer size-[18px] cursor-pointer appearance-none rounded-[6px] border border-border-strong bg-surface transition-[background-color,border-color,box-shadow] duration-150 checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed"
      />
      <UiIcon
        v-if="!indeterminate"
        name="check"
        :size="12"
        :stroke="3"
        class="pointer-events-none absolute text-primary-fg opacity-0 transition-opacity duration-150 peer-checked:opacity-100"
      />
      <span
        v-else
        class="pointer-events-none absolute h-0.5 w-2.5 rounded-full bg-primary-fg"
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
