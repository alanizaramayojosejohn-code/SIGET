<script setup lang="ts">
import AppShell from '@/layouts/AppShell.vue'
import { UiToaster } from '@/ui'
</script>

<template>
  <AppShell>
    <RouterView v-slot="{ Component }">
      <Transition
        enter-active-class="transition-all duration-300 ease-[var(--ease-premium)]"
        enter-from-class="translate-y-2 opacity-0"
        mode="out-in"
      >
        <component :is="Component" />
      </Transition>
    </RouterView>
  </AppShell>

  <UiToaster position="bottom-right" />
</template>
