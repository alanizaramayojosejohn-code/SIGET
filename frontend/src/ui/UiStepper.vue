<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from './UiIcon.vue'
import type { Step, StepState } from './types'
import { cn } from './utils'

const props = withDefaults(
  defineProps<{
    steps: Step[]
    /** Índice o clave del paso actual */
    current: number | string
    orientation?: 'horizontal' | 'vertical'
    size?: 'sm' | 'md'
    /** Permite hacer clic en pasos ya completados */
    clickable?: boolean
  }>(),
  { orientation: 'horizontal', size: 'md' },
)

const emit = defineEmits<{ select: [step: Step, index: number] }>()

const currentIndex = computed(() =>
  typeof props.current === 'number'
    ? props.current
    : Math.max(0, props.steps.findIndex((s) => s.key === props.current)),
)

function stateOf(step: Step, i: number): StepState {
  if (step.failed) return 'failed'
  if (i < currentIndex.value) return 'done'
  if (i === currentIndex.value) return 'current'
  return 'todo'
}

const bubble: Record<StepState, string> = {
  done: 'bg-success text-success-fg border-success',
  current: 'bg-primary text-primary-fg border-primary shadow-sm',
  todo: 'bg-surface text-text-subtle border-border-strong',
  failed: 'bg-danger text-danger-fg border-danger',
}

const dim = computed(() => (props.size === 'sm' ? 'size-7 text-[11px]' : 'size-9 text-[13px]'))
</script>

<template>
  <!-- Horizontal -->
  <ol v-if="orientation === 'horizontal'" class="flex w-full items-start">
    <li
      v-for="(step, i) in steps"
      :key="step.key"
      class="relative flex min-w-0 flex-1 flex-col items-center last:flex-none"
    >
      <div class="flex w-full items-center">
        <span
          v-if="i > 0"
          :class="
            cn(
              'h-0.5 flex-1 rounded-full transition-colors duration-300',
              i <= currentIndex ? 'bg-success' : 'bg-border',
            )
          "
        />

        <button
          type="button"
          :disabled="!clickable || i > currentIndex"
          :aria-current="i === currentIndex ? 'step' : undefined"
          :class="
            cn(
              'relative z-10 grid shrink-0 place-items-center rounded-full border-2 font-semibold transition-all duration-200',
              dim,
              bubble[stateOf(step, i)],
              clickable && i <= currentIndex ? 'cursor-pointer hover:scale-105' : 'cursor-default',
              i === currentIndex && 'ring-4 ring-primary/15',
            )
          "
          @click="emit('select', step, i)"
        >
          <UiIcon
            v-if="stateOf(step, i) === 'done'"
            name="check"
            :size="size === 'sm' ? 13 : 15"
            :stroke="2.5"
          />
          <UiIcon
            v-else-if="stateOf(step, i) === 'failed'"
            name="x"
            :size="size === 'sm' ? 13 : 15"
            :stroke="2.5"
          />
          <UiIcon
            v-else-if="step.icon"
            :name="step.icon"
            :size="size === 'sm' ? 13 : 16"
          />
          <template v-else>{{ i + 1 }}</template>
        </button>

        <span
          v-if="i < steps.length - 1"
          :class="
            cn(
              'h-0.5 flex-1 rounded-full transition-colors duration-300',
              i < currentIndex ? 'bg-success' : 'bg-border',
            )
          "
        />
      </div>

      <div class="mt-2 max-w-[9rem] px-1 text-center">
        <p
          :class="
            cn(
              'truncate text-[12.5px] leading-tight font-medium',
              i === currentIndex ? 'text-text' : 'text-text-muted',
            )
          "
          :title="step.label"
        >
          {{ step.label }}
        </p>
        <p
          v-if="step.description && size !== 'sm'"
          class="mt-0.5 text-[11px] leading-tight text-text-subtle"
        >
          {{ step.description }}
        </p>
      </div>
    </li>
  </ol>

  <!-- Vertical -->
  <ol v-else class="flex flex-col">
    <li v-for="(step, i) in steps" :key="step.key" class="relative flex gap-3.5 pb-6 last:pb-0">
      <span
        v-if="i < steps.length - 1"
        :class="
          cn(
            'absolute top-9 bottom-1 left-[17px] w-0.5 rounded-full',
            i < currentIndex ? 'bg-success' : 'bg-border',
          )
        "
      />

      <button
        type="button"
        :disabled="!clickable || i > currentIndex"
        :class="
          cn(
            'relative z-10 grid size-9 shrink-0 place-items-center rounded-full border-2 text-[13px] font-semibold transition-all duration-200',
            bubble[stateOf(step, i)],
            i === currentIndex && 'ring-4 ring-primary/15',
            clickable && i <= currentIndex ? 'cursor-pointer' : 'cursor-default',
          )
        "
        @click="emit('select', step, i)"
      >
        <UiIcon v-if="stateOf(step, i) === 'done'" name="check" :size="15" :stroke="2.5" />
        <UiIcon v-else-if="stateOf(step, i) === 'failed'" name="x" :size="15" :stroke="2.5" />
        <UiIcon v-else-if="step.icon" :name="step.icon" :size="16" />
        <template v-else>{{ i + 1 }}</template>
      </button>

      <div class="min-w-0 flex-1 pt-1.5">
        <p
          :class="
            cn(
              'text-[13.5px] font-medium',
              i === currentIndex ? 'text-text' : 'text-text-muted',
            )
          "
        >
          {{ step.label }}
        </p>
        <p v-if="step.description" class="mt-0.5 text-[12px] leading-relaxed text-text-subtle">
          {{ step.description }}
        </p>
        <div v-if="$slots.default" class="mt-2">
          <slot :step="step" :index="i" :state="stateOf(step, i)" />
        </div>
      </div>
    </li>
  </ol>
</template>
