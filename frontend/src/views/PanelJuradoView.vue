<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { documentoEtapaLabel } from '@/models/documento.model'
import { useJuradoStore } from '@/stores/jurado'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiPageHeader,
  formatDateTime,
  formatRelative,
} from '@/ui'

const auth = useAuthStore()
const store = useJuradoStore()
const { porVotar, proximasSustentaciones } = storeToRefs(store)

const nombre = computed(() => auth.user?.nombre.replace(/^(Mg\.|Dr\.|Dra\.)\s*/, '').split(' ')[0] ?? '')

const dayFmt = (iso: string) => new Date(iso).getDate()
const monthFmt = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { month: 'short' }).format(new Date(iso)).replace('.', '')
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      :title="`Hola, ${nombre}`"
      description="Perfiles y proyectos que debes evaluar y tus próximas defensas."
      icon="scale"
    />

    <UiAlert v-if="store.errorCarga" tone="danger" title="No se pudo cargar">
      {{ store.errorCarga }}
    </UiAlert>

    <UiAlert
      v-if="porVotar.length"
      tone="info"
      icon="file-check"
      :title="`${porVotar.length} documento${porVotar.length === 1 ? '' : 's'} esperan tu voto`"
    >
      El proyecto de {{ porVotar[0].tesis.estudiante }} espera tu decisión. Se aprueba cuando votan a favor todos los tribunales.
    </UiAlert>

    <div class="grid items-start gap-5 lg:grid-cols-5">
      <UiCard class="min-w-0 lg:col-span-3" title="Por votar" description="Perfiles y proyectos que esperan tu decisión." icon="file-check">
        <ul v-if="porVotar.length" class="flex flex-col gap-2.5">
          <li v-for="p in porVotar" :key="`${p.tesis.id}-${p.tipo}`">
            <RouterLink
              :to="{ name: 'documentos-etapa', params: { id: p.tesis.id } }"
              class="flex flex-col gap-2 rounded-xl border border-border bg-surface-2 p-3.5 transition-colors hover:border-border-strong"
            >
              <span class="flex items-start justify-between gap-2">
                <span class="line-clamp-2 min-w-0 text-[13.5px] font-semibold text-text">{{ p.tesis.titulo }}</span>
                <UiBadge tone="info" size="sm" class="shrink-0">{{ documentoEtapaLabel[p.tipo] }}</UiBadge>
              </span>
              <span class="flex items-center gap-2 text-[12.5px] text-text-muted">
                <UiAvatar :name="p.tesis.estudiante" size="xs" />
                <span class="truncate">{{ p.tesis.estudiante }}</span>
                <span class="text-text-subtle">· {{ p.documento.jurado.votos }}/{{ p.documento.jurado.total }} votos · {{ formatRelative(p.documento.actualizadoEn) }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <UiEmptyState v-else icon="check-circle" title="Nada por votar" description="Cuando coordinación te envíe un perfil o proyecto, aparecerá aquí." />

        <template #footer>
          <UiButton variant="secondary" size="sm" icon="book-open" to="/tesis-asignadas" class="max-sm:w-full">
            Ver proyectos asignados
          </UiButton>
        </template>
      </UiCard>

      <UiCard class="min-w-0 lg:col-span-2" title="Próximas defensas" icon="calendar-check">
        <ul v-if="proximasSustentaciones.length" class="flex flex-col gap-3">
          <li v-for="s in proximasSustentaciones" :key="s.id" class="flex items-center gap-3">
            <div class="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-soft leading-none text-primary-soft-fg">
              <span class="text-[17px] font-bold">{{ dayFmt(s.at) }}</span>
              <span class="text-[10px] font-semibold uppercase">{{ monthFmt(s.at) }}</span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-medium text-text">{{ store.tesisPorId(s.tesisId)?.estudiante }}</p>
              <p class="truncate text-[12px] text-text-subtle">{{ formatDateTime(s.at) }}</p>
              <p class="flex items-center gap-1.5 truncate text-[12px] text-text-subtle">
                <UiIcon :name="s.modo === 'virtual' ? 'video' : 'map-pin'" :size="12" />{{ s.lugar }}
              </p>
            </div>
          </li>
        </ul>
        <UiEmptyState v-else icon="calendar" title="Sin defensas próximas" />

        <template #footer>
          <UiButton variant="secondary" size="sm" icon="calendar-check" to="/sustentaciones" class="max-sm:w-full">
            Ver agenda
          </UiButton>
        </template>
      </UiCard>
    </div>
  </div>
</template>
