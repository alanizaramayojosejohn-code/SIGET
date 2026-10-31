<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import UiIcon from './UiIcon.vue'
import type { DropdownItem } from './types'
import { cn } from './utils'

withDefaults(
  defineProps<{
    items?: DropdownItem[]
    align?: 'start' | 'end'
    /** Posición vertical del menú */
    position?: 'bottom' | 'top'
    width?: string
    label?: string
  }>(),
  { align: 'end', position: 'bottom', width: 'min-w-52' },
)

const emit = defineEmits<{ select: [item: DropdownItem, index: number] }>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)

function toggle() {
  open.value = !open.value
}

function onSelect(item: DropdownItem, index: number) {
  if (item.disabled || item.divider || item.header) return
  emit('select', item, index)
  open.value = false
}

function onDocumentClick(e: MouseEvent) {
  if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKey)
})

defineExpose({ close: () => (open.value = false) })
</script>

<template>
  <div ref="root" class="relative inline-flex">
    <div @click="toggle">
      <slot name="trigger" :open="open" :toggle="toggle" />
    </div>

    <Transition name="pop">
      <div
        v-if="open"
        role="menu"
        :aria-label="label"
        :class="
          cn(
            'absolute z-40 overflow-hidden rounded-xl border border-border bg-surface p-1.5 shadow-lg',
            width,
            position === 'bottom' ? 'top-[calc(100%+6px)]' : 'bottom-[calc(100%+6px)]',
            align === 'end' ? 'right-0' : 'left-0',
          )
        "
      >
        <slot :close="() => (open = false)">
          <template v-for="(item, i) in items" :key="i">
            <div v-if="item.divider" class="my-1.5 h-px bg-border-subtle" />

            <p
              v-else-if="item.header"
              class="px-2.5 pt-2 pb-1.5 text-[11px] font-semibold tracking-wide text-text-subtle uppercase"
            >
              {{ item.header }}
            </p>

            <button
              v-else
              type="button"
              role="menuitem"
              :disabled="item.disabled"
              :class="
                cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors',
                  'disabled:pointer-events-none disabled:opacity-45',
                  item.danger
                    ? 'text-danger hover:bg-danger-soft'
                    : 'text-text hover:bg-surface-3',
                  item.active && 'bg-surface-3',
                )
              "
              @click="onSelect(item, i)"
            >
              <UiIcon
                v-if="item.icon"
                :name="item.icon"
                :size="15"
                :class="item.danger ? '' : 'text-text-muted'"
              />
              <span class="flex-1 truncate">{{ item.label }}</span>
              <UiIcon v-if="item.active" name="check" :size="14" class="text-accent" />
            </button>
          </template>
        </slot>
      </div>
    </Transition>
  </div>
</template>
