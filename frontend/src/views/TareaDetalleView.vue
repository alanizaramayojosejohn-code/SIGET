<script setup lang="ts">
import { abrirArchivo } from '@/lib/archivos'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { useDocumentosStore } from '@/stores/documentos'
import { useEstudianteStore } from '@/stores/estudiante'
import { documentoEtapaLabel, type TipoDocumento } from '@/models/documento.model'
import type { Material } from '@/models/estudiante.model'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiFileDrop,
  UiIcon,
  UiSpinner,
  UiTextarea,
  cn,
  formatBytes,
  formatDate,
  formatDateTime,
  formatRelative,
  useToast,
  tareaEstadoMeta,
} from '@/ui'

const route = useRoute()
const store = useEstudianteStore()
const docs = useDocumentosStore()
const toast = useToast()

const tarea = computed(() => store.tareaPorId(String(route.params.id)))
const tutor = computed(() => (tarea.value ? store.tutorPorId(tarea.value.tutorId) : undefined))
const meta = computed(() => (tarea.value ? tareaEstadoMeta[tarea.value.estado] : undefined))

/** Etapa en la que cae el avance: el proyecto si ya está abierto; si no, el perfil. */
const etapa = computed<TipoDocumento>(() => (docs.proyecto ? 'proyecto' : 'perfil'))
const documentoEtapa = computed(() => docs.documentoDe(etapa.value))
/** Los avances se suben mientras la etapa no esté aprobada. */
const etapaAbierta = computed(() => !!documentoEtapa.value && documentoEtapa.value.estado !== 'aprobado_jurado')

const puedeEntregar = computed(
  () => tarea.value?.estado === 'pendiente' || tarea.value?.estado === 'observado',
)
const vencida = computed(
  () => puedeEntregar.value && !!tarea.value && new Date(tarea.value.limite).getTime() < Date.now(),
)

const materiales = computed(() => tarea.value?.materiales ?? [])
const documentos = computed(() => materiales.value.filter((m) => m.tipo === 'documento'))
const imagenes = computed(() => materiales.value.filter((m) => m.tipo === 'imagen'))

const observaciones = computed(() =>
  tarea.value
    ? store.observaciones
        .filter((o) => o.tareaId === tarea.value!.id)
        .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    : [],
)
const abiertas = computed(() => observaciones.value.filter((o) => !o.resuelta).length)

/** Entregas de la más reciente a la más antigua. */
const historial = computed(() => [...(tarea.value?.entregas ?? [])].reverse())

// ── Carga ────────────────────────────────────────────────────

/** La tarea se pide a la API (trae las observaciones). */
const cargada = ref(false)

onMounted(async () => {
  const id = String(route.params.id)
  try {
    await store.cargarTarea(id)
    await store.cargarVistasPrevias(id)
    if (store.tesis) await docs.cargar(store.tesis.id)
  } catch {
    /* sin tarea: se muestra el aviso de que no existe */
  } finally {
    cargada.value = true
  }
})

async function abrirMaterial(m: Material) {
  try {
    // PDF e imágenes se muestran en el navegador; el resto de tipos se descarga.
    const resultado = abrirArchivo(await store.descargarMaterial(tarea.value!.id, m), m.nombre)
    if (resultado === 'bloqueado') {
      toast.warning('No se pudo abrir', {
        description: 'El navegador bloqueó la pestaña nueva. Permite las ventanas emergentes para este sitio.',
      })
    }
  } catch (error) {
    toast.error('No se pudo descargar', { description: apiErrorMessage(error) })
  }
}

// ── Entrega ──────────────────────────────────────────────────

const archivos = ref<File[]>([])
const comentario = ref('')
const enviando = ref(false)

async function entregar() {
  if (!tarea.value || !archivos.value.length || enviando.value) return
  enviando.value = true
  try {
    await store.entregarArchivo(tarea.value.id, archivos.value[0], comentario.value.trim(), etapa.value)
    toast.success('Avance entregado', { description: tarea.value.titulo, icon: 'check-circle' })
    archivos.value = []
    comentario.value = ''
  } catch (error) {
    toast.error('No se pudo enviar', { description: apiErrorMessage(error) })
  } finally {
    enviando.value = false
  }
}

async function resolver(id: string) {
  try {
    await store.atenderObservacion(id)
  } catch (error) {
    toast.error('No se pudo actualizar', { description: apiErrorMessage(error) })
  }
}
</script>

<template>
  <div v-if="tarea && meta" class="flex flex-col gap-5 sm:gap-6">
    <router-link
      to="/tareas"
      class="inline-flex w-fit items-center gap-1.5 rounded-md text-[13px] font-medium text-text-muted transition-colors hover:text-accent"
    >
      <UiIcon name="arrow-left" :size="15" />
      Avances
    </router-link>

    <div class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
      <!-- ── Contenido de la tarea ─────────────────────── -->
      <div class="flex min-w-0 flex-col gap-5">
        <UiCard padding="lg">
          <div class="flex items-start gap-4">
            <span class="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <UiIcon name="clipboard-list" :size="22" />
            </span>
            <div class="min-w-0 flex-1">
              <h1 class="font-display text-[22px] font-bold leading-tight text-text sm:text-[26px]">
                {{ tarea.titulo }}
              </h1>
              <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-text-muted">
                <span class="inline-flex items-center gap-2">
                  <UiAvatar :name="tutor?.nombre" size="xs" />
                  <span class="font-medium text-text">{{ tutor?.nombre }}</span>
                </span>
                <span>Publicada {{ formatDate(tarea.publicada ?? tarea.limite) }}</span>
              </div>
            </div>
          </div>

          <dl class="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-5 sm:grid-cols-3">
            <div>
              <dt class="text-[11.5px] font-medium uppercase tracking-wide text-text-subtle">Estado</dt>
              <dd class="mt-1.5">
                <UiBadge :tone="meta.tone" :icon="meta.icon" size="sm">{{ meta.label }}</UiBadge>
              </dd>
            </div>
            <div>
              <dt class="text-[11.5px] font-medium uppercase tracking-wide text-text-subtle">Fecha límite</dt>
              <dd :class="cn('mt-1.5 text-[13.5px] font-medium', vencida ? 'text-danger' : 'text-text')">
                {{ formatDate(tarea.limite) }}
              </dd>
            </div>
            <div class="col-span-2 sm:col-span-1">
              <dt class="text-[11.5px] font-medium uppercase tracking-wide text-text-subtle">
                {{ vencida ? 'Venció' : 'Plazo' }}
              </dt>
              <dd :class="cn('mt-1.5 text-[13.5px]', vencida ? 'font-medium text-danger' : 'text-text-muted')">
                {{ formatRelative(tarea.limite) }}
              </dd>
            </div>
          </dl>

          <div class="mt-5 border-t border-border pt-5">
            <h2 class="text-[13px] font-semibold text-text">Indicaciones</h2>
            <p
              v-if="tarea.descripcion"
              class="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-text-muted"
            >
              {{ tarea.descripcion }}
            </p>
            <p v-else class="mt-2 text-[13.5px] text-text-subtle">El tutor no añadió indicaciones.</p>
          </div>
        </UiCard>

        <!-- Material de ayuda -->
        <UiCard
          v-if="materiales.length"
          title="Material de ayuda"
          :description="`Lo adjuntó ${tutor?.nombre ?? 'tu tutor'} para esta tarea.`"
          icon="paperclip"
        >
          <ul v-if="documentos.length" class="flex flex-col gap-2">
            <li v-for="m in documentos" :key="m.id">
              <button
                type="button"
                class="group flex w-full items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:border-accent/50 hover:bg-surface-2"
                @click="abrirMaterial(m)"
              >
                <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-soft-fg">
                  <UiIcon name="file-text" :size="16" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[13px] font-medium text-text">{{ m.nombre }}</span>
                  <span class="block text-[11.5px] text-text-subtle">{{ formatBytes(m.tamano) }}</span>
                </span>
                <UiIcon name="download" :size="16" class="shrink-0 text-text-subtle group-hover:text-accent" />
              </button>
            </li>
          </ul>

          <ul
            v-if="imagenes.length"
            :class="cn('grid gap-3 sm:grid-cols-2', documentos.length && 'mt-4')"
          >
            <li v-for="m in imagenes" :key="m.id">
              <button
                type="button"
                class="group block w-full overflow-hidden rounded-xl border border-border bg-surface-2 text-left transition-colors hover:border-accent/50"
                @click="abrirMaterial(m)"
              >
                <img
                  v-if="m.url"
                  :src="m.url"
                  :alt="m.nombre"
                  loading="lazy"
                  class="aspect-video w-full object-cover"
                />
                <span v-else class="grid aspect-video w-full place-items-center text-text-subtle">
                  <UiIcon name="image" :size="28" />
                </span>
                <span class="flex items-center gap-2 border-t border-border bg-surface px-3 py-2">
                  <UiIcon name="image" :size="14" class="shrink-0 text-text-subtle" />
                  <span class="min-w-0 flex-1 truncate text-[12.5px] text-text">{{ m.nombre }}</span>
                  <span class="shrink-0 text-[11.5px] text-text-subtle">{{ formatBytes(m.tamano) }}</span>
                </span>
              </button>
            </li>
          </ul>
        </UiCard>

        <!-- Observaciones del tutor -->
        <UiCard
          v-if="observaciones.length"
          title="Observaciones del tutor"
          :description="abiertas ? `${abiertas} por atender` : 'Todas resueltas'"
          icon="message-square"
        >
          <ul class="flex flex-col gap-3">
            <li
              v-for="o in observaciones"
              :key="o.id"
              :class="
                cn(
                  'rounded-xl border px-4 py-3',
                  o.resuelta ? 'border-border bg-surface-2' : 'border-warning/40 bg-warning-soft/60',
                )
              "
            >
              <p class="text-[13.5px] leading-relaxed text-text">{{ o.detalle }}</p>
              <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p class="text-[11.5px] text-text-subtle">
                  {{ store.tutorPorId(o.tutorId)?.nombre }} · {{ formatDateTime(o.at) }}
                </p>
                <UiBadge v-if="o.resuelta" tone="success" icon="check-circle" size="sm">
                  {{ o.estado === 'atendida' ? 'Atendida' : 'Resuelta' }}
                </UiBadge>
                <UiButton v-else variant="soft" size="xs" icon="check" @click="resolver(o.id)">
                  Marcar como atendida
                </UiButton>
              </div>
            </li>
          </ul>
        </UiCard>
      </div>

      <!-- ── Tu entrega ────────────────────────────────── -->
      <aside class="flex flex-col gap-4 lg:sticky lg:top-20">
        <UiCard title="Tu entrega" icon="upload">
          <UiAlert
            v-if="tarea.estado === 'aprobado'"
            tone="success"
            title="Tarea aprobada"
          >
            Tu tutor aprobó esta entrega. No necesitas hacer nada más.
          </UiAlert>
          <UiAlert v-else-if="tarea.estado === 'entregado'" tone="info" title="En revisión">
            Entregaste esta tarea y tu tutor la está revisando.
          </UiAlert>

          <div v-else class="flex flex-col gap-4">
            <UiAlert v-if="tarea.estado === 'observado'" tone="warning" title="Tienes observaciones">
              Corrige lo indicado y vuelve a entregar.
            </UiAlert>
            <UiAlert v-else-if="vencida" tone="danger" title="Plazo vencido">
              Aún puedes entregar, pero avisa a tu tutor.
            </UiAlert>

            <UiAlert v-if="!etapaAbierta" tone="info" icon="lock" :title="`Tu ${documentoEtapaLabel[etapa].toLowerCase()} ya está aprobado`">
              Esta etapa está cerrada: ya no admite más avances.
            </UiAlert>
            <p v-else class="text-[12.5px] text-text-muted">
              Se guarda como un avance de tu {{ documentoEtapaLabel[etapa].toLowerCase() }}.
            </p>

            <UiFileDrop v-model="archivos" label="Archivo (PDF o DOCX)" accept=".pdf,.docx" required />
            <UiTextarea v-model="comentario" label="Comentario para tu tutor" hint="Opcional." :rows="3" />
            <UiButton icon="send" block :disabled="!archivos.length || !etapaAbierta" :loading="enviando" @click="entregar">
              {{ tarea.estado === 'observado' ? 'Entregar corrección' : 'Entregar' }}
            </UiButton>
          </div>
        </UiCard>

        <UiCard v-if="historial.length" title="Avances entregados" icon="clock">
          <ul class="flex flex-col gap-3">
            <li v-for="(e, i) in historial" :key="e.id" class="flex gap-3">
              <span
                :class="
                  cn(
                    'grid size-8 shrink-0 place-items-center rounded-lg',
                    i === 0 ? 'bg-accent-soft text-accent' : 'bg-surface-3 text-text-subtle',
                  )
                "
              >
                <UiIcon name="file-text" :size="15" />
              </span>
              <div class="min-w-0">
                <p class="truncate text-[13px] font-medium text-text">{{ e.archivo }}</p>
                <p class="text-[11.5px] text-text-subtle">{{ formatDateTime(e.at) }}</p>
                <p v-if="e.comentario" class="mt-1 text-[12.5px] text-text-muted">«{{ e.comentario }}»</p>
              </div>
            </li>
          </ul>
        </UiCard>
      </aside>
    </div>
  </div>

  <div v-else-if="!cargada" class="grid min-h-64 place-items-center text-text-muted">
    <UiSpinner />
  </div>

  <UiEmptyState
    v-else
    bordered
    icon="clipboard-list"
    title="No encontramos esta tarea"
    description="Puede que ya no exista o que no sea tuya."
  >
    <router-link to="/tareas">
      <UiButton variant="outline" icon="arrow-left">Volver a mis tareas</UiButton>
    </router-link>
  </UiEmptyState>
</template>
