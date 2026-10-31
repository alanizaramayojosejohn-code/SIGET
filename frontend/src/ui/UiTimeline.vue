<script setup lang="ts">
import UiAvatar from './UiAvatar.vue'
import UiIcon from './UiIcon.vue'
import type { TimelineItem, TimelineTone } from './types'
import { cn, formatDateTime, formatRelative } from './utils'

withDefaults(
  defineProps<{
    items: TimelineItem[]
    /** Muestra el avatar del responsable en lugar del icono */
    withAvatars?: boolean
    /** Fechas en formato relativo («hace 3 días») */
    relative?: boolean
    compact?: boolean
  }>(),
  {},
)

const tones: Record<TimelineTone, string> = {
  neutral: 'bg-surface-3 text-text-muted ring-border',
  primary: 'bg-primary-soft text-primary-soft-fg ring-primary/20',
  accent: 'bg-accent-soft text-accent-soft-fg ring-accent/20',
  success: 'bg-success-soft text-success-soft-fg ring-success/25',
  warning: 'bg-warning-soft text-warning-soft-fg ring-warning/25',
  danger: 'bg-danger-soft text-danger-soft-fg ring-danger/25',
}
</script>

<template>
  <ol class="relative flex flex-col">
    <li
      v-for="(item, i) in items"
      :key="item.id"
      :class="cn('relative flex gap-3.5', compact ? 'pb-4' : 'pb-6', 'last:pb-0')"
    >
      <span
        v-if="i < items.length - 1"
        class="absolute top-9 bottom-0 left-[17.5px] w-px bg-border"
      />

      <div class="relative z-10 shrink-0">
        <UiAvatar v-if="withAvatars && item.actor" :name="item.actor" size="md" ring />
        <span
          v-else
          :class="
            cn(
              'grid size-9 place-items-center rounded-full ring-1 ring-inset',
              tones[item.tone ?? 'neutral'],
            )
          "
        >
          <UiIcon :name="item.icon ?? 'dot'" :size="16" />
        </span>
      </div>

      <div class="min-w-0 flex-1 pt-1">
        <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p class="text-[13.5px] font-semibold text-text">{{ item.title }}</p>
          <span
            v-if="item.date"
            class="text-[11.5px] text-text-subtle"
            :title="formatDateTime(item.date)"
          >
            · {{ relative ? formatRelative(item.date) : formatDateTime(item.date) }}
          </span>
        </div>

        <p v-if="item.actor" class="mt-0.5 text-[12px] text-text-muted">
          {{ item.actor }}
          <span v-if="item.actorRole" class="text-text-subtle">· {{ item.actorRole }}</span>
        </p>

        <p
          v-if="item.description"
          class="mt-1.5 rounded-lg bg-surface-2 px-3 py-2 text-[12.5px] leading-relaxed text-text-muted"
        >
          {{ item.description }}
        </p>

        <div v-if="$slots.default" class="mt-2">
          <slot :item="item" :index="i" />
        </div>
      </div>
    </li>
  </ol>
</template>
