<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { UiEmptyState, UiPageHeader, roleMeta, type UserRole } from '@/ui'

const route = useRoute()

const role = computed<UserRole>(() => (route.meta.role as UserRole | undefined) ?? 'docente')
const meta = computed(() => roleMeta[role.value])
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      :title="`Panel ${meta.label.toLowerCase()}`"
      description="Esta vista todavía no se ha construido."
      :icon="meta.icon"
    />

    <UiEmptyState
      icon="clock"
      title="En construcción"
      :description="`El panel de ${meta.label.toLowerCase()} se arma vista por vista, igual que el resto de SIGET. Vuelve pronto.`"
    />
  </div>
</template>
