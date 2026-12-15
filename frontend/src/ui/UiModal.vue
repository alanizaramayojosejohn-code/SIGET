<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useSlots, watch } from 'vue'
import UiIcon from './UiIcon.vue'
import UiIconButton from './UiIconButton.vue'
import type { IconName } from './icons'
import { cn, uid } from './utils'

type Size = 'sm' | 'md' | 'lg' | 'xl' | 'full'
type Tone = 'neutral' | 'primary' | 'danger' | 'success' | 'warning'

const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    icon?: IconName
    tone?: Tone
    size?: Size
    /** Impide cerrar con clic en el fondo o con Escape */
    persistent?: boolean
    /** Oculta el botón de cierre de la cabecera */
    hideClose?: boolean
    /** Centra el contenido de la cabecera (diálogos de confirmación) */
    centered?: boolean
    /** Se dibuja por encima de otros modales (diálogos de confirmación) */
    top?: boolean
  }>(),
  { tone: 'primary', size: 'md' },
)

const open = defineModel<boolean>('open', { default: false })
const slots = useSlots()
const panel = ref<HTMLElement | null>(null)
const titleId = uid('modal-title')

const sizes: Record<Size, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
  full: 'max-w-[min(96rem,calc(100vw-2rem))]',
}

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-3 text-text-muted',
  primary: 'bg-primary-soft text-primary-soft-fg',
  danger: 'bg-danger-soft text-danger-soft-fg',
  success: 'bg-success-soft text-success-soft-fg',
  warning: 'bg-warning-soft text-warning-soft-fg',
}

function close() {
  if (!props.persistent) open.value = false
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    close()
    return
  }
  if (e.key !== 'Tab' || !panel.value) return

  const focusables = panel.value.querySelectorAll<HTMLElement>(
    'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])',
  )
  if (!focusables.length) return

  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  const active = document.activeElement

  if (e.shiftKey && active === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && active === last) {
    e.preventDefault()
    first.focus()
  }
}

let previousOverflow = ''
let lastFocused: HTMLElement | null = null

watch(open, async (isOpen) => {
  if (isOpen) {
    lastFocused = document.activeElement as HTMLElement | null
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeydown, true)
    await nextTick()
    panel.value
      ?.querySelector<HTMLElement>(
        '[autofocus],button:not([disabled]),a[href],input,select,textarea',
      )
      ?.focus()
  } else {
    document.body.style.overflow = previousOverflow
    document.removeEventListener('keydown', onKeydown, true)
    lastFocused?.focus?.()
  }
})

onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow
  document.removeEventListener('keydown', onKeydown, true)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        :class="top ? 'z-[90]' : 'z-50'"
        class="fixed inset-0 flex items-end justify-center overflow-y-auto p-0 sm:items-center sm:p-6"
      >
        <div
          class="fixed inset-0 bg-overlay backdrop-blur-[6px]"
          @click="close"
          aria-hidden="true"
        />

        <Transition name="pop" appear>
          <div
            v-if="open"
            ref="panel"
            role="dialog"
            aria-modal="true"
            :aria-labelledby="title ? titleId : undefined"
            :class="
              cn(
                'relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden border border-border bg-surface shadow-xl',
                'rounded-t-2xl sm:rounded-2xl',
                sizes[size],
              )
            "
          >
            <header
              v-if="title || slots.header"
              :class="
                cn(
                  'flex shrink-0 items-start gap-3.5 border-b border-border-subtle px-5 py-4 sm:px-6',
                  centered && 'flex-col items-center text-center',
                )
              "
            >
              <slot name="header">
                <div
                  v-if="icon"
                  :class="cn('grid size-10 shrink-0 place-items-center rounded-xl', tones[tone])"
                >
                  <UiIcon :name="icon" :size="19" />
                </div>

                <div :class="cn('min-w-0 flex-1', centered && 'w-full')">
                  <h2 :id="titleId" class="text-base font-semibold text-text">{{ title }}</h2>
                  <p
                    v-if="description"
                    class="mt-1 text-[13px] leading-relaxed text-text-muted"
                  >
                    {{ description }}
                  </p>
                </div>
              </slot>

              <UiIconButton
                v-if="!hideClose && !centered"
                icon="x"
                label="Cerrar"
                size="sm"
                class="-mt-0.5 -mr-1.5 shrink-0"
                @click="open = false"
              />
            </header>

            <div class="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              <slot />
            </div>

            <footer
              v-if="slots.footer"
              class="flex shrink-0 flex-col-reverse gap-2.5 border-t border-border-subtle bg-surface-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6"
            >
              <slot name="footer" />
            </footer>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
