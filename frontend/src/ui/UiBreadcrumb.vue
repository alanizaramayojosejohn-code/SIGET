<script setup lang="ts">
import UiIcon from './UiIcon.vue'
import type { Crumb } from './types'

defineProps<{ items: Crumb[] }>()
</script>

<template>
  <nav aria-label="Ruta de navegación">
    <ol class="flex flex-wrap items-center gap-1 text-[12.5px]">
      <li v-for="(item, i) in items" :key="i" class="flex items-center gap-1">
        <UiIcon
          v-if="i > 0"
          name="chevron-right"
          :size="13"
          class="text-text-subtle/70"
        />

        <component
          :is="item.to ? 'router-link' : item.href ? 'a' : 'span'"
          :to="item.to"
          :href="item.href"
          :aria-current="i === items.length - 1 ? 'page' : undefined"
          :class="[
            'inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors',
            i === items.length - 1
              ? 'font-medium text-text'
              : 'text-text-muted hover:text-accent',
          ]"
        >
          <UiIcon v-if="item.icon" :name="item.icon" :size="13" />
          {{ item.label }}
        </component>
      </li>
    </ol>
  </nav>
</template>
