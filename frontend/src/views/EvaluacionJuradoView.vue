<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiErrorMessage } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { abrirArchivo } from '@/lib/tesis-api'
import { criterios, dictamenMeta, useJuradoStore, type Dictamen } from '@/stores/jurado'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiInput,
  UiPageHeader,
  UiRadioGroup,
  UiTextarea,
  formatDate,
  formatRelative,
  useToast,
  type Crumb,
  type RadioOption,
} from '@/ui'

const route = useRoute()
const store = useJuradoStore()
const toast = useToast()

const tesis = computed(() => store.tesisPorId(String(route.params.id)))
const ev = computed(() => (tesis.value ? store.evaluaciones[tesis.value.id] : undefined))
const cerrada = computed(() => Boolean(ev.value?.dictamen) || ev.value?.editable === false)
const nota = computed(() => (tesis.value ? store.notaDe(tesis.value.id) : null))
const completa = computed(() => (tesis.value ? store.evaluacionCompleta(tesis.value.id) : false))

const crumbs = computed<Crumb[]>(() => [
  { label: 'Tesis asignadas', to: '/tesis-asignadas', icon: 'book-open' },
  { label: tesis.value?.codigo ?? 'Evaluación' },
])

function onNota(criterioId: string, raw: string | number | null) {
  if (!tesis.value) return
  const texto = String(raw ?? "").trim()
  store.ponerNota(tesis.value.id, criterioId, texto === '' || Number.isNaN(Number(texto)) ? null : Number(texto))
}

// ── Observaciones ────────────────────────────────────────────

const nuevaObs = ref('')

async function agregar() {
  if (!tesis.value || !nuevaObs.value.trim()) return
  try {
    await store.agregarObservacion(tesis.value.id, nuevaObs.value)
    nuevaObs.value = ''
  } catch (error) {
    toast.error('No se pudo agregar', { description: apiErrorMessage(error), icon: 'x-circle' })
  }
}

async function quitar(id: string) {
  if (!tesis.value) return
  try {
    await store.quitarObservacion(tesis.value.id, id)
  } catch (error) {
    toast.error('No se pudo quitar', { description: apiErrorMessage(error), icon: 'x-circle' })
  }
}

// ── Dictamen ─────────────────────────────────────────────────

const dictamen = ref<Dictamen | null>(null)

const opciones: RadioOption[] = (Object.keys(dictamenMeta) as Dictamen[]).map((k) => ({
  value: k,
  label: dictamenMeta[k].label,
  icon: dictamenMeta[k].icon,
}))

const aprobadoConNotaBaja = computed(
  () => dictamen.value === 'aprobado' && nota.value !== null && nota.value < store.NOTA_APROBATORIA,
)
const puedeEmitir = computed(() => completa.value && dictamen.value && !aprobadoConNotaBaja.value)

const emitiendo = ref(false)

async function emitir() {
  if (!tesis.value || !dictamen.value || !puedeEmitir.value || emitiendo.value) return
  emitiendo.value = true
  try {
    await store.dictaminar(tesis.value.id, dictamen.value)
    toast.success('Dictamen emitido', { description: dictamenMeta[dictamen.value].label, icon: 'check-circle' })
  } catch (error) {
    toast.error('No se pudo emitir el dictamen', { description: apiErrorMessage(error), icon: 'x-circle' })
  } finally {
    emitiendo.value = false
  }
}

async function descargar() {
  if (!backendEnabled || !tesis.value) {
    toast.info('Descarga no disponible', { description: 'En la demo este archivo es solo de ejemplo.', icon: 'info' })
    return
  }
  try {
    const blob = await store.descargarInforme(tesis.value.id)
    const url = URL.createObjectURL(blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = tesis.value.informe.archivo
    enlace.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    toast.error('No se pudo descargar', { description: apiErrorMessage(error), icon: 'x-circle' })
  }
}

/** Muestra el informe en una pestaña nueva si es PDF o imagen; si no, lo descarga. */
async function ver() {
  if (!backendEnabled || !tesis.value) {
    toast.info('Vista no disponible', { description: 'En la demo este archivo es solo de ejemplo.', icon: 'info' })
    return
  }
  try {
    const resultado = abrirArchivo(await store.descargarInforme(tesis.value.id), tesis.value.informe.archivo)
    if (resultado === 'descargado') {
      toast.info('Se descargó el archivo', { description: 'Este tipo de archivo no se puede mostrar en el navegador.' })
    } else if (resultado === 'bloqueado') {
      toast.warning('No se pudo abrir', {
        description: 'El navegador bloqueó la pestaña nueva. Permite las ventanas emergentes para este sitio.',
      })
    }
  } catch (error) {
    toast.error('No se pudo abrir', { description: apiErrorMessage(error), icon: 'x-circle' })
  }
}
</script>

<template>
  <UiEmptyState
    v-if="!tesis || !ev"
    bordered
    icon="book-open"
    title="Tesis no encontrada"
    description="Vuelve a la lista para elegir una de tus tesis."
  >
    <UiButton to="/tesis-asignadas" variant="secondary" icon="arrow-left">Tesis asignadas</UiButton>
  </UiEmptyState>

  <div v-else class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader :title="tesis.estudiante" :description="tesis.titulo" icon="file-check" :breadcrumbs="crumbs">
      <template #meta>
        <UiBadge v-if="ev.dictamen" :tone="dictamenMeta[ev.dictamen].tone" :icon="dictamenMeta[ev.dictamen].icon">
          {{ dictamenMeta[ev.dictamen].label }}
        </UiBadge>
        <UiBadge tone="outline" icon="user-check">Asesor: {{ tesis.asesor }}</UiBadge>
      </template>
    </UiPageHeader>

    <UiAlert v-if="!ev.dictamen && ev.editable === false" tone="info" icon="info" title="No se puede evaluar todavía">
      La tesis aún no está en evaluación del jurado o el estudiante no subió el informe final.
    </UiAlert>

    <UiCard title="Informe" icon="file-text">
      <div class="flex items-center gap-3">
        <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
          <UiIcon name="file-text" :size="17" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-[13.5px] font-medium text-text">{{ tesis.informe.archivo }}</p>
          <p class="text-[12px] text-text-subtle">
            Versión {{ tesis.informe.version }} · {{ formatDate(tesis.informe.at) }}
          </p>
        </div>
        <UiButton variant="secondary" size="sm" icon="eye" @click="ver">Ver</UiButton>
        <UiButton variant="secondary" size="sm" icon="download" @click="descargar">Descargar</UiButton>
      </div>
    </UiCard>

    <!-- ── Rúbrica ──────────────────────────────────────── -->
    <UiCard title="Rúbrica" description="Califica cada criterio de 0 a 20." icon="list-checks">
      <ul class="flex flex-col gap-3">
        <li
          v-for="c in criterios"
          :key="c.id"
          class="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 p-3"
        >
          <div class="min-w-0">
            <p class="text-[13.5px] font-medium text-text">{{ c.nombre }}</p>
            <p class="text-[11.5px] text-text-subtle">Peso {{ c.peso }}%</p>
          </div>
          <UiInput
            :model-value="ev.notas[c.id] ?? ''"
            type="number"
            :min="0"
            :max="20"
            :step="0.5"
            placeholder="—"
            :disabled="cerrada"
            class="w-24 shrink-0"
            @update:model-value="onNota(c.id, $event)"
          />
        </li>
      </ul>

      <template #footer>
        <p class="flex-1 text-[12.5px] text-text-muted">Nota final ponderada</p>
        <span class="text-[22px] font-bold text-text">{{ nota ?? '—' }}<span class="text-[13px] font-medium text-text-subtle"> / 20</span></span>
      </template>
    </UiCard>

    <!-- ── Observaciones ────────────────────────────────── -->
    <UiCard title="Observaciones al informe" icon="message-square">
      <div v-if="!cerrada" class="flex flex-col gap-2.5">
        <UiTextarea v-model="nuevaObs" :rows="2" placeholder="Escribe una observación para el estudiante…" />
        <UiButton variant="soft" icon="plus" :disabled="!nuevaObs.trim()" class="max-sm:w-full sm:self-end" @click="agregar">
          Agregar observación
        </UiButton>
      </div>

      <ul v-if="ev.observaciones.length" :class="['flex flex-col gap-2.5', !cerrada && 'mt-4']">
        <li v-for="o in ev.observaciones" :key="o.id" class="rounded-xl border border-warning/30 bg-warning-soft/40 p-3.5">
          <p class="text-[13px] leading-relaxed text-text">{{ o.detalle }}</p>
          <div class="mt-2 flex items-center justify-between">
            <span class="text-[11.5px] text-text-subtle">{{ formatRelative(o.at) }}</span>
            <UiButton v-if="!cerrada" variant="danger-soft" size="xs" icon="trash" @click="quitar(o.id)">
              Quitar
            </UiButton>
          </div>
        </li>
      </ul>
      <UiEmptyState v-else-if="cerrada" icon="message-square" title="Sin observaciones" size="sm" />
    </UiCard>

    <!-- ── Dictamen ─────────────────────────────────────── -->
    <UiCard v-if="!cerrada" title="Dictamen" description="Es definitivo una vez emitido." icon="award">
      <UiAlert v-if="!completa" tone="info" icon="info" title="Completa la rúbrica">
        Debes calificar los 5 criterios antes de emitir el dictamen.
      </UiAlert>
      <UiAlert v-if="aprobadoConNotaBaja" tone="warning" icon="alert-triangle" title="Nota insuficiente">
        Para aprobar se necesita al menos {{ store.NOTA_APROBATORIA }}. Elige observado o desaprobado.
      </UiAlert>

      <UiRadioGroup v-model="dictamen" :options="opciones" :class="!completa || aprobadoConNotaBaja ? 'mt-4' : ''" />

      <template #footer>
        <UiButton icon="check" :loading="emitiendo" :disabled="!puedeEmitir" class="max-sm:w-full" @click="emitir">Emitir dictamen</UiButton>
      </template>
    </UiCard>
  </div>
</template>
