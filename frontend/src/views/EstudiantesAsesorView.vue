<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAsesorStore } from '@/stores/asesor'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiInput,
  UiPageHeader,
  UiProgress,
  UiStatusBadge,
} from '@/ui'

const store = useAsesorStore()
const busqueda = ref('')

const lista = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return store.estudiantes.filter(
    (e) => !q || e.nombre.toLowerCase().includes(q) || e.codigo.includes(q) || e.tesis.toLowerCase().includes(q),
  )
})
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Mis estudiantes"
      description="Tesistas a tu cargo, su etapa y lo que tienes pendiente con cada uno."
      icon="users"
    />

    <UiInput v-model="busqueda" icon="search" placeholder="Buscar por nombre, código o tema…" class="sm:max-w-md" />

    <ul v-if="lista.length" class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="e in lista" :key="e.id" class="min-w-0">
        <UiCard class="h-full">
          <div class="flex items-center gap-3">
            <UiAvatar :name="e.nombre" size="lg" />
            <div class="min-w-0">
              <p class="truncate text-[15px] font-semibold text-text">{{ e.nombre }}</p>
              <p class="text-[12px] text-text-subtle">{{ e.codigo }}</p>
            </div>
          </div>

          <p class="mt-3 line-clamp-2 text-[13px] leading-relaxed text-text-muted">{{ e.tesis }}</p>

          <div class="mt-3 flex flex-wrap items-center gap-2">
            <UiStatusBadge :status="e.etapa" size="sm" />
            <UiBadge v-if="store.porRevisarDe(e.id)" tone="accent" icon="inbox" size="sm">
              {{ store.porRevisarDe(e.id) }} por revisar
            </UiBadge>
          </div>

          <div class="mt-4">
            <UiProgress :value="store.avanceDe(e.id)" size="sm" tone="accent" label="Avance" show-value />
          </div>

          <template #footer>
            <UiButton :to="`/mis-estudiantes/${e.id}`" icon="arrow-right" block>Abrir panel</UiButton>
          </template>
        </UiCard>
      </li>
    </ul>
    <UiEmptyState v-else bordered icon="search" title="Sin resultados" description="Prueba con otro nombre o código." />
  </div>
</template>
