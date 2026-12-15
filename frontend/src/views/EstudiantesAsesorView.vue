<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { PASOS_PROYECTO, pasoActual } from '@/lib/etapas'
import type { Estudiante } from '@/models/asesor.model'
import { useAsesorStore } from '@/stores/asesor'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiInput,
  UiPageHeader,
  UiProgress,
  UiStatusBadge,
  UiTable,
  type TableColumn,
} from '@/ui'

const router = useRouter()
const store = useAsesorStore()
const busqueda = ref('')

/** En qué paso del proyecto va (tema, perfil, proyecto, defensa), el mismo que ve en su panel. */
const paso = (e: Estudiante) => pasoActual({ estado: e.etapa }, store.documentosDe(e.id) ?? null)
const pasoLabel = (e: Estudiante) => `${PASOS_PROYECTO[paso(e)].label} (${paso(e) + 1} de ${PASOS_PROYECTO.length})`
const progreso = (e: Estudiante) => Math.round(((paso(e) + 1) / PASOS_PROYECTO.length) * 100)

const lista = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return store.estudiantes.filter(
    (e) => !q || e.nombre.toLowerCase().includes(q) || e.codigo.includes(q) || e.tesis.toLowerCase().includes(q),
  )
})

const columns: TableColumn[] = [
  { key: 'nombre', label: 'Estudiante', width: '16rem' },
  { key: 'tesis', label: 'Tema', hideOnMobile: true },
  { key: 'etapa', label: 'Estado', width: '11rem' },
  { key: 'progreso', label: 'Etapa del proyecto', width: '13rem', hideOnMobile: true },
  { key: 'actions', label: '', width: '8rem', align: 'right' },
]

const abrir = (e: Estudiante) => router.push(`/mis-estudiantes/${e.id}`)
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Mis estudiantes"
      description="Tesistas a tu cargo, su etapa y lo que tienes pendiente con cada uno."
      icon="users"
    />

    <UiInput v-model="busqueda" icon="search" placeholder="Buscar por nombre, código o tema…" class="sm:max-w-md" />

    <UiTable
      :columns="columns"
      :rows="lista"
      fixed
      min-width="56rem"
      empty-icon="search"
      empty-title="Sin resultados"
      empty-description="Prueba con otro nombre o código."
      @row-click="abrir"
    >
      <template #cell-nombre="{ row }">
        <div class="flex items-center gap-2.5">
          <UiAvatar :name="row.nombre" size="sm" />
          <div class="min-w-0">
            <p class="truncate text-[13px] font-medium text-text">{{ row.nombre }}</p>
            <p class="text-[11.5px] text-text-subtle">{{ row.codigo }}</p>
          </div>
        </div>
      </template>

      <template #cell-tesis="{ row }">
        <p class="line-clamp-2 text-[12.5px] leading-snug text-text-muted">{{ row.tesis }}</p>
      </template>

      <template #cell-etapa="{ row }">
        <div class="flex flex-col items-start gap-1.5">
          <UiStatusBadge :status="row.etapa" size="sm" />
          <UiBadge v-if="store.porRevisarDe(row.id)" tone="accent" icon="inbox" size="sm">
            {{ store.porRevisarDe(row.id) }} por revisar
          </UiBadge>
        </div>
      </template>

      <template #cell-progreso="{ row }">
        <UiProgress :value="progreso(row)" size="sm" tone="accent" :label="pasoLabel(row)" />
      </template>

      <template #cell-actions="{ row }">
        <UiButton size="xs" variant="secondary" icon="arrow-right" @click="abrir(row)">Abrir panel</UiButton>
      </template>
    </UiTable>
  </div>
</template>
