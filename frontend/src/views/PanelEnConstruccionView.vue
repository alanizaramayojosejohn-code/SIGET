<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { UiEmptyState, UiPageHeader, metaRol, type RolUsuario } from '@/ui'

const route = useRoute()

const role = computed<RolUsuario>(() => (route.meta.role as RolUsuario | undefined) ?? 'docente')
const meta = computed(() => metaRol[role.value])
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
