<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import BandejaItem from '@/components/avances/BandejaItem.vue'
import type { Estudiante } from '@/models/asesor.model'
import { useAsesorStore } from '@/stores/asesor'
import { useAuthStore } from '@/stores/auth'
import { PASOS_PROYECTO, pasoActual } from '@/lib/etapas'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiPageHeader,
  UiProgress,
  eventoTipoMeta,
  formatRelative,
} from '@/ui'

const auth = useAuthStore()
const store = useAsesorStore()
const { porRevisar, proximosEventos, maestras, estudiantes } = storeToRefs(store)

const nombre = computed(() => auth.user?.nombre.replace(/^(Mg\.|Dr\.)\s*/, '').split(' ')[0] ?? '')
const eventos = computed(() => proximosEventos.value.slice(0, 5))

/** Lo último que llegó a la bandeja; la lista completa, del más antiguo al más reciente, está en Revisión. */
const MAX_BANDEJA = 5
const recientes = computed(() =>
  [...porRevisar.value].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()).slice(0, MAX_BANDEJA),
)

/** Las últimas entregas programadas; el resto, con todas las acciones, está en Entregas. */
const MAX_PROGRAMADAS = 4
const programadas = computed(() =>
  [...maestras.value]
    .sort((a, b) => new Date(b.publicada ?? b.limite).getTime() - new Date(a.publicada ?? a.limite).getTime())
    .slice(0, MAX_PROGRAMADAS),
)
const vencida = (limite: string) => new Date(limite).getTime() < Date.now()

const etapaDe = (e: Estudiante) => {
  const paso = pasoActual({ estado: e.etapa }, store.documentosDe(e.id) ?? null)
  return `${PASOS_PROYECTO[paso].label} (${paso + 1} de ${PASOS_PROYECTO.length})`
}

const dayFmt = (iso: string) => new Date(iso).getDate()
const monthFmt = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { month: 'short' }).format(new Date(iso)).replace('.', '')
const formatoHora = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      :title="`Hola, ${nombre}`"
      description="Lo que espera tu revisión, lo que programaste y tus estudiantes a cargo."
      icon="user-check"
    />

    <div class="grid items-start gap-5 lg:grid-cols-5">
      <UiCard class="min-w-0 lg:col-span-3" title="Por revisar" description="Lo más reciente que llegó." icon="inbox">
        <ul v-if="recientes.length" class="flex flex-col gap-2.5">
          <li v-for="r in recientes" :key="`${r.estudianteId}-${r.tipo}`">
            <BandejaItem :item="r" />
          </li>
        </ul>
        <UiEmptyState v-else icon="check-circle" title="Todo revisado" description="No hay nada esperando." />

        <template #footer>
          <UiButton variant="secondary" size="sm" icon="inbox" to="/revision" class="max-sm:w-full">
            Ver todos<template v-if="porRevisar.length"> ({{ porRevisar.length }})</template>
          </UiButton>
        </template>
      </UiCard>

      <UiCard class="min-w-0 lg:col-span-2" title="Próximos eventos" description="Tu agenda." icon="calendar">
        <ul v-if="eventos.length" class="flex flex-col gap-3">
          <li v-for="evento in eventos" :key="evento.id" class="flex items-center gap-3">
            <div class="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-soft leading-none text-primary-soft-fg">
              <span class="text-[17px] font-bold">{{ dayFmt(evento.at) }}</span>
              <span class="text-[10px] font-semibold uppercase">{{ monthFmt(evento.at) }}</span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-medium text-text">{{ evento.titulo }}</p>
              <p class="truncate text-[12px] text-text-subtle">{{ evento.detalle }} · {{ formatoHora(evento.at) }}</p>
            </div>
            <UiBadge :tone="eventoTipoMeta[evento.tipo].tone" size="sm" class="hidden sm:inline-flex">
              {{ eventoTipoMeta[evento.tipo].label }}
            </UiBadge>
          </li>
        </ul>
        <UiEmptyState v-else icon="calendar" title="Sin eventos próximos" />
      </UiCard>
    </div>
    <div class="grid items-start gap-5 lg:grid-cols-5">
      <UiCard
        class="min-w-0 lg:col-span-3"
        title="Entregas programadas"
        description="Las últimas que creaste."
        icon="clipboard-list"
      >
        <ul v-if="programadas.length" class="flex flex-col gap-2.5">
          <li v-for="m in programadas" :key="m.id">
            <RouterLink
              to="/entregas"
              class="block rounded-xl border border-border bg-surface px-3.5 py-3 transition-colors hover:border-border-strong"
            >
              <div class="flex items-start justify-between gap-3">
                <p class="min-w-0 flex-1 truncate text-[13.5px] font-medium text-text">{{ m.titulo }}</p>
                <UiBadge :tone="vencida(m.limite) ? 'danger' : 'neutral'" size="sm">
                  {{ vencida(m.limite) ? 'Venció' : 'Vence' }} {{ formatRelative(m.limite) }}
                </UiBadge>
              </div>
              <UiProgress
                class="mt-2.5"
                :value="store.entregadosDe(m.id)"
                :max="m.estudianteIds.length"
                size="xs"
                tone="accent"
                :label="`${store.entregadosDe(m.id)} de ${m.estudianteIds.length} entregaron`"
              />
            </RouterLink>
          </li>
        </ul>
        <UiEmptyState v-else icon="clipboard-list" title="Aún no programas entregas" description="Crea la primera y asígnala a tus estudiantes." />

        <template #footer>
          <UiButton icon="plus" size="sm" to="/entregas?nueva=1" class="max-sm:w-full">Programar nueva</UiButton>
          <UiButton variant="ghost" size="sm" to="/entregas" class="max-sm:w-full">Ver todas</UiButton>
        </template>
      </UiCard>

      <UiCard
        class="min-w-0 lg:col-span-2"
        title="Mis estudiantes"
        :description="`${estudiantes.length} a tu cargo.`"
        icon="users"
      >
        <ul v-if="estudiantes.length" class="flex flex-col gap-1">
          <li v-for="e in estudiantes" :key="e.id">
            <RouterLink
              :to="{ name: 'estudiante-panel', params: { id: e.id } }"
              class="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface-2"
            >
              <UiAvatar :name="e.nombre" size="sm" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-[13.5px] font-medium text-text">{{ e.nombre }}</p>
                <p class="truncate text-[12px] text-text-subtle">{{ etapaDe(e) }}</p>
              </div>
            </RouterLink>
          </li>
        </ul>
        <UiEmptyState v-else icon="users" title="Sin estudiantes a cargo" />

        <template #footer>
          <UiButton variant="secondary" size="sm" icon="users" to="/mis-estudiantes" class="max-sm:w-full">Ver todos</UiButton>
        </template>
      </UiCard>
    </div>
  </div>
</template>
