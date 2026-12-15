<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DocumentoObservaciones from '@/components/avances/DocumentoObservaciones.vue'
import DocumentoViewer from '@/components/DocumentoViewer.vue'
import ChecklistPerfilModal from '@/components/proyecto/ChecklistPerfilModal.vue'
import ChecklistPerfilResumen from '@/components/proyecto/ChecklistPerfilResumen.vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { itemsConObservacion, type ItemChecklistApi } from '@/models/checklist-perfil'
import {
  metaEstadoDocumento,
  documentoEtapaLabel,
  type AvanceApi,
  type ObservacionDocumentoApi,
  type TipoDocumento,
} from '@/models/documento.model'
import { usePanelRedimensionable } from '@/composables/usePanelRedimensionable'
import { useTesisExpediente } from '@/composables/useTesisExpediente'
import { useAuthStore } from '@/stores/auth'
import { useDocumentosStore } from '@/stores/documentos'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiFileDrop,
  UiIcon,
  UiIconButton,
  UiSpinner,
  UiTextarea,
  formatBytes,
  formatDateTime,
  formatRelative,
  useToast,
} from '@/ui'

const props = defineProps<{
  tesisId: string
  /** Avance que se abre al entrar (llegando desde la bandeja, la línea de tiempo o el historial). */
  avanceInicial?: string
}>()
const emit = defineEmits<{ cambio: [] }>()
const auth = useAuthStore()
const store = useDocumentosStore()
const toast = useToast()

/** Espacio de revisión: ancho del panel de observaciones y modo enfocado (pantalla completa, Esc para salir). */
const panel = usePanelRedimensionable({ clave: 'revision:ancho-observaciones', inicial: 420, min: 300, max: 720 })
const enfocado = ref(false)

/** Observación enfocada: se resalta en el documento y en la lista (cada activación lleva un contador para re-enfocar). */
const foco = ref<{ id: string; n: number } | null>(null)
let activaciones = 0
function activarObservacion(id: string) {
  foco.value = { id, n: ++activaciones }
}

function salirConEscape(e: KeyboardEvent) {
  if (e.key === 'Escape') enfocado.value = false
}

watch(enfocado, (activo) => {
  document.body.style.overflow = activo ? 'hidden' : ''
  if (activo) window.addEventListener('keydown', salirConEscape)
  else window.removeEventListener('keydown', salirConEscape)
})

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', salirConEscape)
})

const tesisId = computed(() => props.tesisId)
const { tesis, cargandoTesis, cargarTesis, refrescarTesis: refrescarTesisBase } = useTesisExpediente(tesisId)

/** Refresca la tesis y avisa al contenedor para que actualice lo suyo. */
async function refrescarTesis() {
  await refrescarTesisBase()
  emit('cambio')
}
const tipoActivo = ref<TipoDocumento>('perfil')
const avanceSeleccionadoId = ref<string | null>(null)

const documento = computed(() =>
  tipoActivo.value === 'perfil' ? store.perfil : store.proyecto,
)

const avances = computed(() => [...(documento.value?.avances ?? [])].reverse())

const avanceSeleccionado = computed<AvanceApi | null>(() => {
  const lista = documento.value?.avances ?? []
  return lista.find((a) => a.id === avanceSeleccionadoId.value) ?? documento.value?.ultimoAvance ?? null
})

watch(
  () => documento.value?.id,
  () => {
    avanceSeleccionadoId.value = documento.value?.ultimoAvance?.id ?? null
  },
  { immediate: true },
)

// ── Rol del usuario en esta tesis ─────────────────────────────

const usuarioId = computed(() => auth.user?.id ?? '')
const esAdmin = computed(() => auth.user?.rol === 'administrador')
const esEstudiante = computed(() => !!tesis.value && tesis.value.estudiante.id === usuarioId.value)
const esTutor = computed(() => !!tesis.value && tesis.value.tutores.some((t) => t.id === usuarioId.value))
const esJurado = computed(() => !!tesis.value && tesis.value.jurado.some((j) => j.id === usuarioId.value))

const puedeObservar = computed(
  () =>
    (esTutor.value || esJurado.value || esAdmin.value) &&
    !!documento.value &&
    documento.value.estado !== 'aprobado_jurado',
)

/** Los borradores se suben en cualquier momento, salvo cuando la etapa ya quedó aprobada. */
const puedeSubir = computed(
  () => esEstudiante.value && !!documento.value && documento.value.estado !== 'aprobado_jurado',
)

/** El estudiante puede enviar formalmente la versión que tiene seleccionada. */
const puedeEnviarSeleccionado = computed(() => esEstudiante.value && !!avanceSeleccionado.value?.enviable)

const bloqueantesAbiertas = computed(
  () => (documento.value?.ultimoAvance?.observaciones ?? []).filter(
    (o) => o.bloqueante && ['abierta', 'atendida'].includes(o.estado),
  ),
)

/** Sin asesor el estudiante envía directo: no hay paso de tutor. */
const tieneAsesor = computed(() => !!tesis.value?.tutores.some((t) => t.rol === 'asesor'))
const tribunalCompleto = computed(() => (tesis.value?.jurado.length ?? 0) >= 3)

/** Texto del botón de envío y a quién llega. */
const etiquetaEnvio = computed(() => `Enviar ${documentoEtapaLabel[tipoActivo.value].toLowerCase()}`)
const destinoEnvio = computed(() =>
  tribunalCompleto.value ? 'Va directo a los tribunales.' : 'Coordinación designa a los tribunales y se lo envía.',
)

/** Por qué el estudiante todavía no puede enviar (solo cuando tiene asesor). */
const motivoSinEnvio = computed(() => {
  const doc = documento.value
  if (!esEstudiante.value || !doc || !tieneAsesor.value || doc.puedeEnviar) return ''
  if (!['en_desarrollo', 'observado_jurado'].includes(doc.estado)) return ''
  return doc.avances.length
    ? 'Tu asesor debe aprobar una versión (sin observaciones pendientes) para que puedas enviarla.'
    : 'Sube un avance para empezar: tu asesor lo revisa y, al aprobarlo, podrás enviarlo.'
})

const yaVote = computed(() => !!documento.value?.jurado.dictamenes.some((d) => d.actor.id === usuarioId.value))
const puedeVotar = computed(
  () => esJurado.value && documento.value?.estado === 'en_revision_jurado' && !yaVote.value,
)

// ── Carga ─────────────────────────────────────────────────

const cargando = computed(() => cargandoTesis.value || store.cargando)

async function cargar() {
  await cargarTesis(store.cargar(tesisId.value))
}

/** Abre la versión que pidió quien llegó con un enlace: cambia a su documento y la deja seleccionada. */
async function abrirAvanceInicial() {
  const id = props.avanceInicial
  if (!id) return
  const tipo = (['perfil', 'proyecto'] as const).find((t) => store[t]?.avances.some((a) => a.id === id))
  if (!tipo) return
  tipoActivo.value = tipo
  // Al cambiar de documento, el watch de arriba vuelve a seleccionar el último avance: la elección va después.
  await nextTick()
  avanceSeleccionadoId.value = id
}

onMounted(async () => {
  await cargar()
  if (store.proyecto && !store.perfil) tipoActivo.value = 'proyecto'
  else if (store.documentos?.fase === 'proyecto' && store.proyecto) tipoActivo.value = 'proyecto'
  await abrirAvanceInicial()
})

watch(() => props.avanceInicial, () => void abrirAvanceInicial())

// ── Subida ────────────────────────────────────────────────────

const archivos = ref<File[]>([])
const comentario = ref('')
const subiendo = ref(false)

async function subir() {
  if (!archivos.value.length || subiendo.value || !documento.value) return
  subiendo.value = true
  try {
    const avance = await store.subir(tesisId.value, tipoActivo.value, archivos.value[0], comentario.value.trim())
    toast.success('Avance subido', {
      description: `Versión ${avance.version} registrada.`,
      icon: 'check-circle',
    })
    archivos.value = []
    comentario.value = ''
    avanceSeleccionadoId.value = avance.id
  } catch (error) {
    toast.error('No se pudo subir el avance', { description: mensajeErrorApi(error) })
  } finally {
    subiendo.value = false
  }
}

const enviando = ref(false)

/** Envía formalmente la versión seleccionada (ya aprobada por el tutor) a los tribunales. */
async function enviarAvance() {
  const avance = avanceSeleccionado.value
  if (!avance || enviando.value) return
  enviando.value = true
  try {
    await store.enviarEtapa(tesisId.value, tipoActivo.value, avance.id)
    await refrescarTesis()
    toast.success(`${documentoEtapaLabel[tipoActivo.value]} enviado`, { description: destinoEnvio.value, icon: 'send' })
  } catch (error) {
    toast.error('No se pudo enviar', { description: mensajeErrorApi(error) })
  } finally {
    enviando.value = false
  }
}

const comentarioDictamen = ref('')

// ── Envío al jurado y voto ────────────────────────────────────

const enviandoJurado = ref(false)

async function enviarAlJurado() {
  if (enviandoJurado.value) return
  enviandoJurado.value = true
  try {
    await store.enviarAlJurado(tesisId.value, tipoActivo.value)
    await refrescarTesis()
    toast.success('Enviado al tribunal', { description: 'Los tribunales recibieron la versión.' })
  } catch (error) {
    toast.error('No se pudo enviar al tribunal', { description: mensajeErrorApi(error) })
  } finally {
    enviandoJurado.value = false
  }
}

const votando = ref(false)

async function votar(decision: 'aprobado' | 'observado') {
  if (votando.value) return
  if (decision === 'observado' && comentarioDictamen.value.trim().length < 3) {
    toast.error('Indica qué debe corregirse para observar')
    return
  }
  votando.value = true
  try {
    const resultado = await store.dictaminarJurado(
      tesisId.value,
      tipoActivo.value,
      decision,
      comentarioDictamen.value.trim(),
    )
    comentarioDictamen.value = ''
    await refrescarTesis()
    toast.success(
      resultado === 'aprobado'
        ? 'El tribunal aprobó la etapa'
        : resultado === 'observado'
          ? 'El tribunal devolvió la etapa con observaciones'
          : 'Voto registrado',
      { description: resultado === 'pendiente' ? 'Faltan votos de otros miembros del tribunal.' : undefined },
    )
  } catch (error) {
    toast.error('No se pudo registrar el voto', { description: mensajeErrorApi(error) })
  } finally {
    votando.value = false
  }
}

// ── Evaluación del perfil con el formulario ───────────────────

const evaluandoPerfil = ref(false)

/** Mi voto en la ronda anterior, si el perfil se devolvió: precarga el formulario. */
const miVotoPrevio = computed(
  () => documento.value?.jurado.dictamenesPrevios?.find((d) => d.actor.id === usuarioId.value) ?? null,
)

/** Votos del perfil con formulario, para mostrarlos a todos los que ven el expediente. */
const evaluacionesPerfil = computed(() => (store.perfil?.jurado.dictamenes ?? []).filter((d) => d.checklist?.length))

/** Con el perfil aprobado, las sugerencias pendientes de cada miembro (los que dejaron algo por corregir). */
const sugerenciasPerfil = computed(() =>
  store.perfil?.estado === 'aprobado_jurado'
    ? evaluacionesPerfil.value.filter((d) => itemsConObservacion(d.checklist).length)
    : [],
)

async function evaluarPerfil(datos: { decision: 'aprobado' | 'observado'; comment: string; checklist: ItemChecklistApi[] }) {
  if (votando.value) return
  votando.value = true
  try {
    const resultado = await store.dictaminarJurado(tesisId.value, 'perfil', datos.decision, datos.comment, datos.checklist)
    evaluandoPerfil.value = false
    await refrescarTesis()
    toast.success(
      resultado === 'aprobado'
        ? 'El tribunal aprobó el perfil'
        : resultado === 'observado'
          ? 'El perfil se devolvió con observaciones'
          : 'Evaluación registrada',
      { description: resultado === 'pendiente' ? 'Faltan las evaluaciones de otros miembros del tribunal.' : undefined },
    )
  } catch (error) {
    toast.error('No se pudo registrar la evaluación', { description: mensajeErrorApi(error) })
  } finally {
    votando.value = false
  }
}

// ── Revisión del avance (tutor) ───────────────────────────────

const revisando = ref(false)

async function revisarAvance(decision: 'revisado' | 'observado') {
  const avance = avanceSeleccionado.value
  if (!avance || revisando.value) return
  if (decision === 'observado' && !avance.observacionesAbiertas && comentarioDictamen.value.trim().length < 3) {
    toast.error('Agrega una observación o un comentario general')
    return
  }
  revisando.value = true
  try {
    await store.revisarAvance(tesisId.value, avance.id, decision, comentarioDictamen.value.trim())
    comentarioDictamen.value = ''
    toast.success(decision === 'revisado' ? 'Avance aprobado: el estudiante ya puede enviarlo' : 'Avance devuelto con observaciones', { icon: 'check-circle' })
  } catch (error) {
    toast.error('No se pudo cerrar la revisión', { description: mensajeErrorApi(error) })
  } finally {
    revisando.value = false
  }
}

// ── Observaciones ─────────────────────────────────────────────

const respondiendo = ref<string | null>(null)
const respuesta = ref('')
const procesando = ref<string | null>(null)

async function observar(payload: {
  detalle: string
  pagina?: number
  cita?: string
  bloqueante: boolean
  x?: number
  y?: number
  width?: number
  height?: number
}) {
  const avance = avanceSeleccionado.value
  if (!avance) return
  try {
    await store.observar(tesisId.value, avance.id, {
      detalle: payload.detalle,
      pagina: payload.pagina,
      cita: payload.cita,
      x: payload.x,
      y: payload.y,
      ancho: payload.width,
      alto: payload.height,
      bloqueante: payload.bloqueante,
    })
    toast.success('Observación registrada')
  } catch (error) {
    toast.error('No se pudo registrar la observación', { description: mensajeErrorApi(error) })
  }
}

async function responder(observacion: ObservacionDocumentoApi) {
  if (!respuesta.value.trim()) return
  procesando.value = observacion.id
  try {
    await store.actualizarObservacion(tesisId.value, observacion.id, 'responder', respuesta.value.trim())
    respuesta.value = ''
    respondiendo.value = null
    toast.success('Respuesta enviada')
  } catch (error) {
    toast.error('No se pudo responder', { description: mensajeErrorApi(error) })
  } finally {
    procesando.value = null
  }
}

async function cerrarObservacion(observacion: ObservacionDocumentoApi, accion: 'resolver' | 'descartar') {
  procesando.value = observacion.id
  try {
    await store.actualizarObservacion(tesisId.value, observacion.id, accion)
    toast.success(accion === 'resolver' ? 'Observación resuelta' : 'Observación descartada')
  } catch (error) {
    toast.error('No se pudo actualizar la observación', { description: mensajeErrorApi(error) })
  } finally {
    procesando.value = null
  }
}

async function marcarAtendida(observacion: ObservacionDocumentoApi) {
  procesando.value = observacion.id
  try {
    await store.actualizarObservacion(tesisId.value, observacion.id, 'atender')
    respondiendo.value = null
    toast.success('Observación atendida')
  } catch (error) {
    toast.error('No se pudo actualizar la observación', { description: mensajeErrorApi(error) })
  } finally {
    procesando.value = null
  }
}

const etapaBloqueada = computed(() => !store.perfil || !store.proyecto)
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <div v-if="cargando && !store.documentos" class="grid place-items-center py-20">
      <UiSpinner />
    </div>

    <UiAlert v-else-if="store.error" tone="danger" icon="alert-triangle" title="No se pudieron cargar los documentos">
      {{ store.error }}
      <button type="button" class="ml-1 font-medium underline" @click="cargar">Reintentar</button>
    </UiAlert>

    <template v-else>
      <UiAlert v-if="store.documentos?.fase === 'tema'" tone="info" icon="lock" title="La etapa aún no está habilitada">
        Cuando se apruebe el tema se abre el documento de perfil.
      </UiAlert>

      <div v-else class="flex flex-wrap items-center gap-2">
        <button
          v-for="tipo in (['perfil', 'proyecto'] as TipoDocumento[])"
          :key="tipo"
          type="button"
          class="rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors"
          :class="
            tipoActivo === tipo
              ? 'bg-primary text-primary-fg'
              : 'bg-surface-3 text-text-muted hover:text-text'
          "
          :disabled="tipo === 'proyecto' && !store.proyecto"
          @click="tipoActivo = tipo"
        >
          {{ documentoEtapaLabel[tipo] }}
          <span v-if="tipo === 'proyecto' && !store.proyecto" class="ml-1 text-[11px] opacity-70">(bloqueado)</span>
        </button>
      </div>

      <UiAlert
        v-if="tipoActivo === 'proyecto' && !store.proyecto"
        tone="info"
        icon="lock"
        title="El proyecto se abre al aprobar el perfil"
      >
        Los tribunales deben aprobar el perfil antes de habilitar el proyecto.
      </UiAlert>

      <template v-else-if="documento">
        <!-- ── Estado de la etapa ────────────────────────────── -->
        <UiCard>
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-[15px] font-semibold text-text">{{ documentoEtapaLabel[tipoActivo] }}</h2>
                <UiBadge :tone="metaEstadoDocumento(documento.estado).tono" dot>
                  {{ metaEstadoDocumento(documento.estado).label }}
                </UiBadge>
                <UiBadge v-if="documento.observacionesAbiertas" tone="danger" icon="message-square" size="sm">
                  {{ documento.observacionesAbiertas }} abierta{{ documento.observacionesAbiertas === 1 ? '' : 's' }}
                </UiBadge>
              </div>
              <p class="mt-1 text-[12.5px] text-text-muted">{{ metaEstadoDocumento(documento.estado).pista }}</p>
            </div>
            <div class="text-right text-[12px] text-text-subtle">
              <p>{{ documento.versionActual }} versión{{ documento.versionActual === 1 ? '' : 'es' }}</p>
              <p :title="formatDateTime(documento.actualizadoEn)">Último cambio {{ formatRelative(documento.actualizadoEn) }}</p>
            </div>
          </div>

          <!-- Resultado del tribunal -->
          <div
            v-if="documento.jurado.total"
            class="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-surface-2 px-3 py-2 text-[12.5px]"
          >
            <UiIcon name="scale" :size="15" class="text-text-muted" />
            <span class="font-medium text-text">Tribunal</span>
            <span class="text-text-muted">
              {{ documento.jurado.aprobaciones }} aprueban · {{ documento.jurado.observados }} observan ·
              {{ documento.jurado.votos }}/{{ documento.jurado.total }} votos
            </span>
            <UiBadge
              size="sm"
              :tone="
                documento.jurado.resultado === 'aprobado'
                  ? 'success'
                  : documento.jurado.resultado === 'observado'
                    ? 'warning'
                    : 'info'
              "
            >
              {{ documento.jurado.resultado }}
            </UiBadge>
          </div>

          <!-- Acciones según rol y estado -->
          <div class="mt-4 flex flex-wrap gap-2">
            <UiButton v-if="puedeEnviarSeleccionado" icon="send" :loading="enviando" @click="enviarAvance">
              {{ etiquetaEnvio }} (v{{ avanceSeleccionado?.version }})
            </UiButton>
            <UiBadge v-else-if="motivoSinEnvio" tone="warning" icon="alert-triangle">{{ motivoSinEnvio }}</UiBadge>

            <template v-if="esAdmin && documento.estado === 'en_designacion'">
              <UiButton variant="secondary" icon="scale" :to="{ name: 'designaciones' }">Designar tribunal</UiButton>
              <UiButton v-if="tribunalCompleto" icon="send" :loading="enviandoJurado" @click="enviarAlJurado">
                Enviar al tribunal
              </UiButton>
            </template>

            <template v-if="puedeVotar">
              <UiButton v-if="tipoActivo === 'perfil'" icon="clipboard-list" @click="evaluandoPerfil = true">
                {{ miVotoPrevio ? 'Volver a evaluar el perfil' : 'Evaluar perfil' }}
              </UiButton>
              <template v-else>
                <UiButton icon="check" :loading="votando" @click="votar('aprobado')">Aprobar</UiButton>
                <UiButton variant="secondary" icon="message-square" :loading="votando" @click="votar('observado')">
                  Observar
                </UiButton>
              </template>
            </template>
            <UiBadge v-else-if="esJurado && yaVote && documento.estado === 'en_revision_jurado'" tone="success" icon="check">
              Ya emitiste tu voto
            </UiBadge>
          </div>

          <UiAlert v-if="bloqueantesAbiertas.length" tone="warning" icon="alert-triangle" class="mt-3">
            Hay {{ bloqueantesAbiertas.length }} observación(es) bloqueante(s) abiertas en la última versión. No se puede aprobar
            hasta resolverlas.
          </UiAlert>

          <UiTextarea
            v-if="puedeVotar && tipoActivo === 'proyecto'"
            v-model="comentarioDictamen"
            class="mt-3"
            label="Comentario del dictamen"
            hint="Obligatorio al observar."
            :rows="2"
            :maxlength="1000"
          />
        </UiCard>

        <!-- Evaluaciones del tribunal sobre el perfil (formulario de cada miembro) -->
        <UiCard
          v-if="tipoActivo === 'perfil' && evaluacionesPerfil.length"
          title="Evaluaciones del tribunal"
          description="Formulario de evaluación de cada miembro sobre la versión enviada."
          icon="clipboard-list"
        >
          <ul class="divide-y divide-border-subtle">
            <li v-for="v in evaluacionesPerfil" :key="v.id" class="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[13.5px] font-medium text-text">{{ v.actor.nombre }}</span>
                <UiBadge :tone="v.decision === 'aprobado' ? 'success' : 'warning'" size="sm">
                  {{ v.decision === 'aprobado' ? 'Tema aprobado' : 'Rechazado' }}
                </UiBadge>
              </div>
              <p v-if="v.comentario" class="text-[12.5px] text-text-muted">{{ v.comentario }}</p>
              <ChecklistPerfilResumen :checklist="v.checklist" />
            </li>
          </ul>
        </UiCard>

        <!-- Sugerencias del perfil ya aprobado: orientan el proyecto, corregirlas es opcional -->
        <UiCard
          v-if="tipoActivo === 'proyecto' && sugerenciasPerfil.length"
          title="Sugerencias del perfil"
          description="El perfil se aprobó con estas sugerencias. Conviene atenderlas en el proyecto."
          icon="message-square"
        >
          <ul class="divide-y divide-border-subtle">
            <li v-for="v in sugerenciasPerfil" :key="v.id" class="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <span class="text-[13px] font-medium text-text">{{ v.actor.nombre }}</span>
              <ChecklistPerfilResumen :checklist="v.checklist" />
            </li>
          </ul>
        </UiCard>

        <ChecklistPerfilModal
          v-if="esJurado && tipoActivo === 'perfil' && tesis"
          v-model:open="evaluandoPerfil"
          :tema="tesis.titulo"
          :postulante="tesis.estudiante.nombre"
          :previo="miVotoPrevio"
          :enviando="votando"
          @enviar="evaluarPerfil"
        />

        <div class="flex flex-col gap-5">
          <!-- ── Versiones, subida y revisión ──────────────── -->
          <div class="flex min-w-0 flex-col gap-4">
            <UiCard title="Versiones" :description="'La más reciente primero.'" icon="history">
              <ul v-if="avances.length" class="divide-y divide-border-subtle">
                <li v-for="avance in avances" :key="avance.id">
                  <button
                    type="button"
                    class="flex w-full items-start gap-3 py-3 text-left first:pt-0 last:pb-0"
                    @click="avanceSeleccionadoId = avance.id"
                  >
                    <span
                      class="grid size-9 shrink-0 place-items-center rounded-lg"
                      :class="avanceSeleccionado?.id === avance.id ? 'bg-primary-soft text-primary-soft-fg' : 'bg-surface-3 text-text-muted'"
                    >
                      <UiIcon name="file-text" :size="16" />
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-text">
                        <span class="truncate">{{ avance.nombreOriginal }}</span>
                        <UiBadge size="sm" tone="neutral">v{{ avance.version }}</UiBadge>
                        <UiBadge v-if="avance.versionEnviada" size="sm" tone="info" icon="send">Enviado (envío {{ avance.versionEnviada }})</UiBadge>
                        <UiBadge v-else-if="avance.estadoRevision === 'revisado'" size="sm" tone="success">Aprobada por el tutor</UiBadge>
                        <UiBadge v-else-if="avance.estadoRevision === 'observado'" size="sm" tone="warning">Con observaciones</UiBadge>
                        <UiBadge v-if="avance.observacionesAbiertas" size="sm" tone="danger">
                          {{ avance.observacionesAbiertas }}
                        </UiBadge>
                      </span>
                      <span class="mt-0.5 block text-[12px] text-text-subtle" :title="formatDateTime(avance.subidoEn)">
                        {{ formatRelative(avance.subidoEn) }} · {{ formatBytes(avance.tamanoBytes) }}
                        <template v-if="avance.origen === 'programada'"> · Entrega programada</template>
                      </span>
                    </span>
                  </button>
                </li>
              </ul>
              <UiEmptyState
                v-else
                icon="inbox"
                title="Aún no hay versiones"
                description="El estudiante todavía no subió un avance para esta etapa."
              />
            </UiCard>

            <!-- Subida -->
            <UiCard
              v-if="esEstudiante && puedeSubir"
              title="Subir un avance"
              description="Son borradores: tu tutor los revisa y, cuando uno esté aprobado, lo envías como perfil o proyecto."
              icon="upload"
            >
              <div class="flex flex-col gap-4">
                <UiFileDrop
                  v-model="archivos"
                  label="Documento (PDF o DOCX)"
                  accept=".pdf,.docx"
                  required
                  @reject="(motivo: string) => toast.error('Archivo no válido', { description: motivo })"
                />
                <UiTextarea
                  v-model="comentario"
                  label="Comentario"
                  hint="Opcional: qué cambió respecto a la versión anterior."
                  :rows="2"
                  :maxlength="1000"
                />
                <UiButton icon="send" :disabled="!archivos.length" :loading="subiendo" @click="subir">
                  Subir avance
                </UiButton>
              </div>
            </UiCard>

            <!-- Revisión del tutor sobre la versión seleccionada -->
            <UiCard
              v-if="(esTutor || esAdmin) && avanceSeleccionado"
              :title="`Revisión de la versión ${avanceSeleccionado.version}`"
              description="Al aprobarla, el estudiante podrá enviarla como perfil o proyecto. Recibe un solo aviso."
              icon="check-circle"
            >
              <div class="flex flex-col gap-3">
                <UiBadge
                  :tone="avanceSeleccionado.estadoRevision === 'revisado' ? 'success' : avanceSeleccionado.estadoRevision === 'observado' ? 'warning' : 'neutral'"
                  class="self-start"
                >
                  {{ avanceSeleccionado.estadoRevision === 'revisado' ? 'Revisado' : avanceSeleccionado.estadoRevision === 'observado' ? 'Devuelto con observaciones' : 'Pendiente de revisión' }}
                </UiBadge>
                <UiTextarea
                  v-model="comentarioDictamen"
                  label="Comentario general"
                  hint="Opcional si ya dejaste observaciones sobre el documento."
                  :rows="2"
                  :maxlength="1000"
                />
                <div class="flex flex-wrap gap-2">
                  <UiButton icon="check" :loading="revisando" :disabled="bloqueantesAbiertas.length > 0" @click="revisarAvance('revisado')">
                    Aprobar versión
                  </UiButton>
                  <UiButton variant="secondary" icon="message-square" :loading="revisando" @click="revisarAvance('observado')">
                    Devolver con observaciones
                  </UiButton>
                </div>
              </div>
            </UiCard>
          </div>

          <!-- ── Espacio de revisión: visor + observaciones lado a lado ─────────────── -->
          <section
            aria-label="Espacio de revisión"
            :class="
              enfocado
                ? 'fixed inset-0 z-50 flex flex-col overflow-y-auto bg-bg p-4 lg:overflow-hidden'
                : 'flex flex-col rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs'
            "
          >
            <header class="mb-3 flex items-center gap-2">
              <UiIcon name="file-text" :size="16" class="text-text-muted" />
              <h3 class="text-[14px] font-semibold text-text">Revisión del documento</h3>
              <span v-if="avanceSeleccionado" class="text-[12px] text-text-subtle">Versión {{ avanceSeleccionado.version }}</span>
              <UiIconButton
                class="ml-auto"
                size="sm"
                :icon="enfocado ? 'minimize' : 'maximize'"
                :label="enfocado ? 'Salir del modo enfocado (Esc)' : 'Modo enfocado'"
                @click="enfocado = !enfocado"
              />
            </header>

            <div
              class="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_auto_var(--panel)]"
              :class="!enfocado && 'lg:h-[calc(100vh-11rem)] lg:min-h-[34rem]'"
              :style="{ '--panel': `${panel.ancho.value}px` }"
            >
              <!-- Visor -->
              <div class="h-[70vh] min-h-0 lg:h-auto" :class="panel.arrastrando.value && 'pointer-events-none select-none'">
                <DocumentoViewer
                  :archivo="avanceSeleccionado"
                  :puede-observar="puedeObservar"
                  :foco="foco"
                  @observar="observar"
                  @activar="activarObservacion"
                />
              </div>

              <!-- Divisor arrastrable -->
              <div
                class="group hidden w-2 cursor-col-resize items-stretch justify-center focus-visible:outline-none lg:flex"
                role="separator"
                aria-orientation="vertical"
                aria-label="Ajustar ancho del panel de observaciones"
                :aria-valuenow="panel.ancho.value"
                :aria-valuemin="panel.min"
                :aria-valuemax="panel.max"
                tabindex="0"
                @pointerdown="panel.empezar"
                @keydown="panel.teclado"
                @dblclick="panel.ancho.value = 420"
              >
                <span
                  class="w-px rounded-full bg-border transition-colors group-hover:w-0.5 group-hover:bg-primary group-focus-visible:w-0.5 group-focus-visible:bg-primary"
                  :class="panel.arrastrando.value && 'w-0.5 bg-primary'"
                />
              </div>

              <!-- Observaciones -->
              <aside class="flex max-h-[70vh] min-h-0 min-w-0 flex-col rounded-xl border border-border-subtle lg:max-h-none">
                <div class="flex items-center gap-2 border-b border-border-subtle px-4 py-3">
                  <UiIcon name="message-square" :size="15" class="text-text-muted" />
                  <h4 class="text-[13.5px] font-semibold text-text">Observaciones</h4>
                  <UiBadge v-if="avanceSeleccionado?.observaciones.length" size="sm" tone="neutral">
                    {{ avanceSeleccionado.observaciones.length }}
                  </UiBadge>
                  <span v-if="!avanceSeleccionado" class="text-[12px] text-text-subtle">Selecciona una versión.</span>
                </div>

                <div class="min-h-0 flex-1 overflow-y-auto p-4">
                  <DocumentoObservaciones
                    :observaciones="avanceSeleccionado?.observaciones ?? []"
                    :activa="foco?.id"
                    vacio="Esta versión no tiene observaciones del tutor ni del tribunal."
                    @activar="activarObservacion"
                  >
                    <template #acciones="{ observacion }">
                      <div
                        v-if="['abierta', 'atendida'].includes(observacion.estado) && (esEstudiante || esTutor || esJurado || esAdmin)"
                        class="mt-3 flex flex-wrap gap-2 border-t border-border-subtle pt-3"
                      >
                        <template v-if="esEstudiante">
                          <UiButton
                            v-if="respondiendo !== observacion.id"
                            size="sm"
                            variant="secondary"
                            icon="message-square"
                            @click="respondiendo = observacion.id"
                          >
                            Responder
                          </UiButton>
                          <UiButton
                            v-else
                            size="sm"
                            variant="secondary"
                            icon="check"
                            :loading="procesando === observacion.id"
                            @click="marcarAtendida(observacion)"
                          >
                            Marcar atendida
                          </UiButton>
                        </template>
                        <template v-if="esTutor || esJurado || esAdmin">
                          <UiButton size="sm" icon="check" :loading="procesando === observacion.id" @click="cerrarObservacion(observacion, 'resolver')">
                            Resolver
                          </UiButton>
                          <UiButton size="sm" variant="ghost" icon="x" :loading="procesando === observacion.id" @click="cerrarObservacion(observacion, 'descartar')">
                            Descartar
                          </UiButton>
                        </template>
                      </div>

                      <div v-if="respondiendo === observacion.id" class="mt-2 flex flex-col gap-2">
                        <UiTextarea v-model="respuesta" label="Respuesta" :rows="2" :maxlength="1000" />
                        <UiButton
                          size="sm"
                          icon="send"
                          :disabled="!respuesta.trim()"
                          :loading="procesando === observacion.id"
                          @click="responder(observacion)"
                        >
                          Enviar respuesta
                        </UiButton>
                      </div>
                    </template>
                  </DocumentoObservaciones>
                </div>
              </aside>
            </div>
          </section>
        </div>

        <!-- Votos del tribunal -->
        <UiCard v-if="documento.jurado.dictamenes.length" title="Votos del tribunal" icon="scale">
          <ul class="divide-y divide-border-subtle">
            <li
              v-for="voto in documento.jurado.dictamenes"
              :key="voto.id"
              class="flex flex-wrap items-start gap-2 py-3 first:pt-0 last:pb-0"
            >
              <UiBadge :tone="voto.decision === 'aprobado' ? 'success' : 'warning'" size="sm">
                Tribunal · {{ voto.decision }}
              </UiBadge>
              <span class="min-w-0 flex-1 text-[13px] text-text">{{ voto.comentario || 'Sin comentario' }}</span>
              <span class="text-[11px] text-text-subtle">{{ voto.actor.nombre }}</span>
            </li>
          </ul>
        </UiCard>
      </template>

      <UiEmptyState
        v-else
        icon="file-text"
        title="No hay documento para esta etapa"
        :description="etapaBloqueada ? 'La etapa se habilita cuando avanza el flujo.' : 'Selecciona otra etapa.'"
      />
    </template>
  </div>
</template>
