<script setup lang="ts">
import { ref } from 'vue'
import { cn } from './utils'

withDefaults(
  defineProps<{
    content: string
    side?: 'top' | 'bottom' | 'left' | 'right'
    /** Retardo de aparición en ms */
    delay?: number
  }>(),
  { side: 'top', delay: 150 },
)

const visible = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

function show(delay: number) {
  timer = setTimeout(() => (visible.value = true), delay)
}
function hide() {
  clearTimeout(timer)
  visible.value = false
}

const positions = {
  top: 'bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2',
  bottom: 'top-[calc(100%+8px)] left-1/2 -translate-x-1/2',
  left: 'right-[calc(100%+8px)] top-1/2 -translate-y-1/2',
  right: 'left-[calc(100%+8px)] top-1/2 -translate-y-1/2',
}
</script>

<template>
  <span
    class="relative inline-flex"
    @mouseenter="show(delay)"
    @mouseleave="hide"
    @focusin="show(0)"
    @focusout="hide"
  >
    <slot />

    <Transition name="fade">
      <span
        v-if="visible"
        role="tooltip"
        :class="
          cn(
            'pointer-events-none absolute z-50 max-w-60 rounded-lg px-2.5 py-1.5 text-center text-[12px] leading-snug font-medium whitespace-normal shadow-lg',
            'bg-navy-900 text-white dark:bg-slate-100 dark:text-slate-900',
            positions[side],
          )
        "
      >
        {{ content }}
      </span>
    </Transition>
  </span>
</template>
