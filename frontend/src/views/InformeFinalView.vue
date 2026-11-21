<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { apiErrorMessage } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { abrirArchivo, ESTADOS_SUBIDA_INFORME, guardarArchivo, modalidadLabel } from '@/lib/tesis-api'
import { useEstudianteStore } from '@/stores/estudiante'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiDescriptionList,
  UiEmptyState,
  UiFileDrop,
  UiIconButton,
  UiIcon,
  UiPageHeader,
  UiSpinner,
  UiStatusBadge,
  UiTextarea,
  formatBytes,
  formatDateTime,
  formatRelative,
  thesisStatusMeta,
  useToast,
  type DescriptionItem,
} from '@/ui'

const store = useEstudianteStore()
const toast = useToast()
const { tesis, informes, cargandoTesis, errorTesis } = storeToRefs(store)

onMounted(() => {
  if (backendEnabled && !tesis.value) store.cargarTesis()
})

const puedeSubir = computed(() => !!tesis.value && ESTADOS_SUBIDA_INFORME.includes(tesis.value.status))

/** Por qué no se puede subir, según la etapa de la tesis. */
const motivoBloqueo = computed(() => {
  const status = tesis.value?.status
  if (!status || puedeSubir.value) return ''
  if (status === 'propuesta' || status === 'tema_aprobado') {
    return 'El informe final se sube cuando tu tesis pasa a desarrollo.'
  }
  if (status === 'archivada') return 'La tesis está archivada.'
  return 'Tu informe ya está con el jurado o la tesis cerró su etapa: no admite nuevas versiones.'
})

const datos = computed<DescriptionItem[]>(() =>
  tesis.value
    ? [
        { key: 'code', label: 'Expediente', value: tesis.value.code, icon: 'folder' },
        { key: 'period', label: 'Periodo', value: tesis.value.period, icon: 'calendar' },
        { key: 'modality', label: 'Modalidad', value: modalidadLabel[tesis.value.modality], icon: 'book-open' },
        { key: 'line', label: 'Línea de investigación', value: tesis.value.line || '—', icon: 'tag' },
      ]
    : [],
)

// ── Subida ───────────────────────────────────────────────────

const archivos = ref<File[]>([])
const comentario = ref('')
const enviando = ref(false)

async function subir() {
  if (!archivos.value.length || enviando.value) return
  enviando.value = true
  try {
    await store.subirInforme(archivos.value[0], comentario.value.trim())
    toast.success('Informe enviado', {
      description: `Versión ${informes.value[0]?.version ?? ''} registrada.`,
      icon: 'check-circle',
    })
    archivos.value = []
    comentario.value = ''
  } catch (error) {
    toast.error('No se pudo enviar el informe', { description: apiErrorMessage(error) })
  } finally {
    enviando.value = false
  }
}

// ── Descarga ─────────────────────────────────────────────────

const descargando = ref<string | null>(null)

async function descargar(id: string, nombre: string) {
  if (!backendEnabled) {
    toast.info('Descarga no disponible', { description: 'En la demo los archivos son solo de ejemplo.' })
    return
  }
  descargando.value = id
  try {
    guardarArchivo(await store.descargarInforme(id), nombre)
  } catch (error) {
    toast.error('No se pudo descargar', { description: apiErrorMessage(error) })
  } finally {
    descargando.value = null
  }
}

/** Muestra la versión en una pestaña nueva si es PDF o imagen; si no, la descarga. */
async function ver(id: string, nombre: string) {
  if (!backendEnabled) {
    toast.info('Vista no disponible', { description: 'En la demo los archivos son solo de ejemplo.' })
    return
  }
  descargando.value = id
  try {
    const resultado = abrirArchivo(await store.descargarInforme(id), nombre)
    if (resultado === 'descargado') {
      toast.info('Se descargó el archivo', { description: 'Este tipo de archivo no se puede mostrar en el navegador.' })
    } else if (resultado === 'bloqueado') {
      toast.warning('No se pudo abrir', {
        description: 'El navegador bloqueó la pestaña nueva. Permite las ventanas emergentes para este sitio.',
      })
    }
  } catch (error) {
    toast.error('No se pudo abrir', { description: apiErrorMessage(error) })
  } finally {
    descargando.value = null
  }
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Informe final"
      description="Sube el documento completo de tu tesis. El jurado evaluará la última versión que envíes."
      icon="file-text"
    >
      <template v-if="tesis" #meta>
        <UiStatusBadge :status="tesis.status" with-icon />
      </template>
    </UiPageHeader>

    <div v-if="cargandoTesis && !tesis" class="grid place-items-center py-16">
      <UiSpinner />
    </div>

    <UiAlert v-else-if="errorTesis" tone="danger" icon="alert-triangle" title="Error de carga">
      {{ errorTesis }}
      <button type="button" class="ml-1 font-medium underline" @click="store.cargarTesis()">Reintentar</button>
    </UiAlert>

    <UiCard v-else-if="!tesis">
      <UiEmptyState
        icon="book-open"
        title="Aún no tienes una tesis registrada"
        description="Cuando coordinación registre tu tesis podrás subir aquí el informe final."
      />
    </UiCard>

    <template v-else>
      <UiCard :title="tesis.title" :description="thesisStatusMeta[tesis.status].hint" icon="book-open">
        <UiDescriptionList :items="datos" :columns="2" />
      </UiCard>

      <div class="grid items-start gap-5 lg:grid-cols-5">
        <!-- ── Nueva versión ──────────────────────────────── -->
        <UiCard
          class="min-w-0 lg:col-span-2"
          title="Enviar nueva versión"
          :description="informes.length ? `La siguiente será la versión ${informes[0].version + 1}.` : 'Será la versión 1.'"
          icon="upload"
        >
          <UiAlert v-if="!puedeSubir" tone="info" icon="lock" title="No disponible por ahora">
            {{ motivoBloqueo }}
          </UiAlert>

          <div v-else class="flex flex-col gap-5">
            <UiFileDrop
              v-model="archivos"
              label="Documento"
              accept=".pdf,.docx"
              required
              @reject="(motivo: string) => toast.error('Archivo no válido', { description: motivo })"
            />
            <UiTextarea
              v-model="comentario"
              label="Comentario"
              hint="Opcional. Por ejemplo, qué cambió respecto a la versión anterior."
              :rows="3"
              :maxlength="1000"
            />
          </div>

          <template v-if="puedeSubir" #footer>
            <UiButton icon="send" block :disabled="!archivos.length" :loading="enviando" @click="subir">
              Enviar informe
            </UiButton>
          </template>
        </UiCard>

        <!-- ── Versiones ──────────────────────────────────── -->
        <UiCard class="min-w-0 lg:col-span-3" title="Versiones enviadas" description="La más reciente primero." icon="history">
          <ul v-if="informes.length" class="divide-y divide-border-subtle">
            <li
              v-for="(informe, i) in informes"
              :key="informe.id"
              class="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
            >
              <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
                <UiIcon name="file-text" :size="17" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-text">
                  <span class="truncate">{{ informe.originalName }}</span>
                  <UiBadge size="sm" :tone="i === 0 ? 'primary' : 'neutral'">v{{ informe.version }}</UiBadge>
                  <UiBadge v-if="i === 0" size="sm" tone="success">Vigente</UiBadge>
                </p>
                <p class="mt-0.5 text-[12px] text-text-subtle" :title="formatDateTime(informe.submittedAt)">
                  {{ formatRelative(informe.submittedAt) }} · {{ formatBytes(informe.sizeBytes) }}
                </p>
                <p v-if="informe.comment" class="mt-1.5 text-[12.5px] text-text-muted">{{ informe.comment }}</p>
              </div>
              <UiIconButton
                icon="eye"
                label="Ver en el navegador"
                size="sm"
                :loading="descargando === informe.id"
                @click="ver(informe.id, informe.originalName)"
              />
              <UiIconButton
                icon="download"
                label="Descargar"
                size="sm"
                :loading="descargando === informe.id"
                @click="descargar(informe.id, informe.originalName)"
              />
            </li>
          </ul>
          <UiEmptyState
            v-else
            icon="inbox"
            title="Aún no enviaste tu informe"
            description="Cuando lo subas, aparecerá aquí con su número de versión."
          />
        </UiCard>
      </div>
    </template>
  </div>
</template>
