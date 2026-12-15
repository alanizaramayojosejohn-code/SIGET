<script setup lang="ts">
import { useRoute } from 'vue-router'
import AppShell from '@/layouts/AppShell.vue'
import { UiConfirmDialog, UiToaster } from '@/ui'

const route = useRoute()
</script>

<template>
  <RouterView v-if="route.meta.public || route.meta.bare" />

  <AppShell v-else>
    <RouterView v-slot="{ Component }">
      <!-- Al salir, la página se desvanece; al entrar, sus secciones aparecen escalonadas (`stagger`). -->
      <Transition
        leave-active-class="transition-opacity duration-150 ease-in"
        leave-to-class="opacity-0"
        mode="out-in"
      >
        <component :is="Component" class="stagger" />
      </Transition>
    </RouterView>
  </AppShell>

  <UiToaster position="bottom-right" />
  <UiConfirmDialog />
</template>
