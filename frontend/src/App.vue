<script setup lang="ts">
import { useRoute } from 'vue-router'
import AppShell from '@/layouts/AppShell.vue'
import { UiToaster } from '@/ui'

const route = useRoute()
</script>

<template>
  <RouterView v-if="route.meta.public || route.meta.bare" />

  <AppShell v-else>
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
