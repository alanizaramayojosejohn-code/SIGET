<script setup lang="ts">
import { onBeforeUnmount, useSlots, watch } from 'vue'
import UiIcon from './UiIcon.vue'
import UiIconButton from './UiIconButton.vue'
import type { IconName } from './icons'
import { cn } from './utils'

const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    icon?: IconName
    side?: 'right' | 'left'
    size?: 'sm' | 'md' | 'lg'
    persistent?: boolean
  }>(),
  { side: 'right', size: 'md' },
)

const open = defineModel<boolean>('open', { default: false })
const slots = useSlots()

const sizes = { sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-2xl' }

function close() {
  if (!props.persistent) open.value = false
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
}

let previousOverflow = ''

watch(open, (isOpen) => {
  if (isOpen) {
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
  } else {
    document.body.style.overflow = previousOverflow
    document.removeEventListener('keydown', onKey)
  }
})

onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="fixed inset-0 z-50">
        <div class="absolute inset-0 bg-overlay backdrop-blur-[3px]" @click="close" />

        <Transition
          :enter-active-class="'transition-transform duration-300 ease-[var(--ease-snap)]'"
          :leave-active-class="'transition-transform duration-200 ease-in'"
          :enter-from-class="side === 'right' ? 'translate-x-full' : '-translate-x-full'"
          :leave-to-class="side === 'right' ? 'translate-x-full' : '-translate-x-full'"
          appear
        >
          <aside
            v-if="open"
            role="dialog"
            aria-modal="true"
            :class="
              cn(
                'absolute inset-y-0 flex w-full flex-col border-border bg-surface shadow-xl',
                side === 'right' ? 'right-0 border-l' : 'left-0 border-r',
                sizes[size],
              )
            "
          >
            <header
              v-if="title || slots.header"
              class="flex shrink-0 items-start gap-3 border-b border-border-subtle px-5 py-4"
            >
              <slot name="header">
                <div
                  v-if="icon"
                  class="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-soft-fg"
                >
                  <UiIcon :name="icon" :size="17" />
                </div>
                <div class="min-w-0 flex-1">
                  <h2 class="text-[15px] font-semibold text-text">{{ title }}</h2>
                  <p v-if="description" class="mt-0.5 text-[13px] text-text-muted">
                    {{ description }}
                  </p>
                </div>
              </slot>
              <UiIconButton
                icon="x"
                label="Cerrar"
                size="sm"
                class="-mt-0.5 -mr-1.5"
                @click="open = false"
              />
            </header>

            <div class="min-h-0 flex-1 overflow-y-auto px-5 py-5">
              <slot />
            </div>

            <footer
              v-if="slots.footer"
              class="flex shrink-0 items-center gap-2.5 border-t border-border-subtle bg-surface-2 px-5 py-4"
            >
              <slot name="footer" />
            </footer>
          </aside>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
