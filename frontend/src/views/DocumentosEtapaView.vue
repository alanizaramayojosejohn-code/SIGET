<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import DocumentoViewer from '@/components/DocumentoViewer.vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import {
  estadoDocumentoMeta,
  estadoObservacionMeta,
  documentoEtapaLabel,
  type AvanceApi,
  type ObservacionDocumentoApi,
  type TipoDocumento,
} from '@/models/documento.model'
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
  UiPageHeader,
  UiSpinner,
  UiTextarea,
  formatBytes,
  formatDateTime,
  formatRelative,
  useToast,
} from '@/ui'

const route = useRoute()
const auth = useAuthStore()
const store = useDocumentosStore()
const toast = useToast()

const tesisId = computed(() => String(route.params.id))
const { tesis, cargandoTesis, cargarTesis, refrescarTesis } = useTesisExpediente(tesisId)
const tipoActivo = ref<TipoDocumento>('perfil')
const avanceSeleccionadoId = ref<string | null>(null)

const documento = computed(() =>
  tipoActivo.value === 'perfil' ? store.perfil : store.proyecto,
)

const avances = computed(() => [...(documento.value?.avances ?? [])].reverse())

const avanceSeleccionado = computed<AvanceApi | null>(() => {
  const lista = documento.value?.avances ?? []
  return lista.find((a) => a.id === avanceSeleccionadoId.value) ?? documento.value?.latestAdvance ?? null
})

watch(
  () => documento.value?.id,
  () => {
    avanceSeleccionadoId.value = documento.value?.latestAdvance?.id ?? null
  },
  { immediate: true },
)

// ── Rol del usuario en esta tesis ─────────────────────────────

const usuarioId = computed(() => auth.user?.id ?? '')
const esAdmin = computed(() => auth.user?.role === 'administrador')
const esEstudiante = computed(() => !!tesis.value && tesis.value.estudiante.id === usuarioId.value)
const esTutor = computed(() => !!tesis.value && tesis.value.tutores.some((t) => t.id === usuarioId.value))
const esAsesor = computed(
  () => !!tesis.value && tesis.value.tutores.some((t) => t.id === usuarioId.value && t.rol === 'asesor'),
)
const esJurado = computed(() => !!tesis.value && tesis.value.jurado.some((j) => j.id === usuarioId.value))

const puedeObservar = computed(
  () =>
    (esTutor.value || esJurado.value || esAdmin.value) &&
    !!documento.value &&
    ['observado_tutor', 'en_revision_tutor', 'en_revision_jurado'].includes(documento.value.estado),
)

const puedeSubir = computed(
  () =>
    esEstudiante.value &&
    !!documento.value &&
    ['en_desarrollo', 'observado_tutor', 'rechazado_jurado'].includes(documento.value.estado),
)

const puedeSolicitarRevision = computed(
  () =>
    puedeSubir.value &&
    !!documento.value?.latestAdvance &&
    !documento.value.latestAdvance.observations.some((o) => o.blocking && ['abierta', 'atendida'].includes(o.status)),
)

const bloqueantesAbiertas = computed(
  () => (documento.value?.latestAdvance?.observations ?? []).filter(
    (o) => o.blocking && ['abierta', 'atendida'].includes(o.status),
  ),
)

// ── Carga ─────────────────────────────────────────────────────

const cargando = computed(() => cargandoTesis.value || store.cargando)

async function cargar() {
  await cargarTesis(store.cargar(tesisId.value))
}

onMounted(async () => {
  await cargar()
  if (store.proyecto && !store.perfil) tipoActivo.value = 'proyecto'
  else if (store.documentos?.fase === 'proyecto' && store.proyecto) tipoActivo.value = 'proyecto'
})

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
    toast.error('No se pudo subir el avance', { description: apiErrorMessage(error) })
  } finally {
    subiendo.value = false
  }
}

const solicitando = ref(false)

async function solicitarRevision() {
  if (solicitando.value) return
  solicitando.value = true
  try {
    await store.solicitarRevision(tesisId.value, tipoActivo.value)
    await refrescarTesis()
    toast.success('Enviado al tutor', { description: 'Tu tutor revisará la última versión.', icon: 'send' })
  } catch (error) {
    toast.error('No se pudo enviar al tutor', { description: apiErrorMessage(error) })
  } finally {
    solicitando.value = false
  }
}

// ── Dictamen del tutor ────────────────────────────────────────

const comentarioDictamen = ref('')
const dictaminando = ref(false)

async function dictaminarTutor(decision: 'aprobado' | 'observado') {
  if (dictaminando.value) return
  if (decision === 'observado' && comentarioDictamen.value.trim().length < 3) {
    toast.error('Escribe qué debe corregirse')
    return
  }
  dictaminando.value = true
  try {
    await store.dictaminarTutor(tesisId.value, tipoActivo.value, decision, comentarioDictamen.value.trim())
    comentarioDictamen.value = ''
    await refrescarTesis()
    toast.success(decision === 'aprobado' ? 'Etapa aprobada' : 'Etapa observada', { icon: 'check-circle' })
  } catch (error) {
    toast.error('No se pudo registrar el dictamen', { description: apiErrorMessage(error) })
  } finally {
    dictaminando.value = false
  }
}

// ── Envío al jurado y voto ────────────────────────────────────

const enviandoJurado = ref(false)

async function enviarAlJurado() {
  if (enviandoJurado.value) return
  enviandoJurado.value = true
  try {
    await store.enviarAlJurado(tesisId.value, tipoActivo.value)
    await refrescarTesis()
    toast.success('Enviado al jurado', { description: 'El jurado recibió la versión aprobada por el tutor.' })
  } catch (error) {
    toast.error('No se pudo enviar al jurado', { description: apiErrorMessage(error) })
  } finally {
    enviandoJurado.value = false
  }
}

const votando = ref(false)

async function votar(decision: 'aprobado' | 'rechazado') {
  if (votando.value) return
  if (decision === 'rechazado' && comentarioDictamen.value.trim().length < 3) {
    toast.error('Indica qué debe corregirse para rechazar')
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
        ? 'El jurado aprobó la etapa'
        : resultado === 'rechazado'
          ? 'El jurado rechazó la etapa'
          : 'Voto registrado',
      { description: resultado === 'pendiente' ? 'Faltan votos de otros miembros del jurado.' : undefined },
    )
  } catch (error) {
    toast.error('No se pudo registrar el voto', { description: apiErrorMessage(error) })
  } finally {
    votando.value = false
  }
}

// ── Observaciones ─────────────────────────────────────────────

const respondiendo = ref<string | null>(null)
const respuesta = ref('')
const procesando = ref<string | null>(null)

async function observar(payload: { detalle: string; pagina?: number; cita?: string; bloqueante: boolean }) {
  const avance = avanceSeleccionado.value
  if (!avance) return
  try {
    await store.observar(tesisId.value, avance.id, {
      detail: payload.detalle,
      page: payload.pagina,
      quote: payload.cita,
      blocking: payload.bloqueante,
    })
    toast.success('Observación registrada')
  } catch (error) {
    toast.error('No se pudo registrar la observación', { description: apiErrorMessage(error) })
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
    toast.error('No se pudo responder', { description: apiErrorMessage(error) })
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
    toast.error('No se pudo actualizar la observación', { description: apiErrorMessage(error) })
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
    toast.error('No se pudo actualizar la observación', { description: apiErrorMessage(error) })
  } finally {
    procesando.value = null
  }
}

const etapaBloqueada = computed(() => !store.perfil || !store.proyecto)
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Documentos de etapa"
      description="Perfil y proyecto: versiones, observaciones y dictámenes del tutor y del jurado."
      icon="file-text"
    >
      <template v-if="tesis" #meta>
        <UiBadge tone="outline" icon="folder">{{ tesis.codigo }}</UiBadge>
        <span class="truncate text-[12.5px] text-text-muted">{{ tesis.titulo }}</span>
      </template>
      <template #actions>
        <UiButton variant="secondary" icon="arrow-left" :to="{ name: 'tesis-detalle', params: { id: tesisId } }">
          Expediente
        </UiButton>
      </template>
    </UiPageHeader>

    <div v-if="cargando && !store.documentos" class="grid place-items-center py-20">
      <UiSpinner />
    </div>

    <UiAlert v-else-if="store.error" tone="danger" icon="alert-triangle" title="No se pudieron cargar los documentos">
      {{ store.error }}
      <button type="button" class="ml-1 font-medium underline" @click="cargar">Reintentar</button>
    </UiAlert>

    <template v-else>
      <UiAlert v-if="store.documentos?.fase === 'tema'" tone="info" icon="lock" title="La etapa aún no está habilitada">
        El tutor debe aprobar el tema de la tesis para abrir el documento de perfil.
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
        El jurado debe aprobar el perfil por mayoría antes de habilitar el proyecto.
      </UiAlert>

      <template v-else-if="documento">
        <!-- ── Estado de la etapa ────────────────────────────── -->
        <UiCard>
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-[15px] font-semibold text-text">{{ documentoEtapaLabel[tipoActivo] }}</h2>
                <UiBadge :tone="estadoDocumentoMeta[documento.estado].tono" dot>
                  {{ estadoDocumentoMeta[documento.estado].label }}
                </UiBadge>
                <UiBadge v-if="documento.openObservations" tone="danger" icon="message-square" size="sm">
                  {{ documento.openObservations }} abierta{{ documento.openObservations === 1 ? '' : 's' }}
                </UiBadge>
              </div>
              <p class="mt-1 text-[12.5px] text-text-muted">{{ estadoDocumentoMeta[documento.estado].pista }}</p>
            </div>
            <div class="text-right text-[12px] text-text-subtle">
              <p>{{ documento.currentVersion }} versión{{ documento.currentVersion === 1 ? '' : 'es' }}</p>
              <p :title="formatDateTime(documento.updatedAt)">Último cambio {{ formatRelative(documento.updatedAt) }}</p>
            </div>
          </div>

          <!-- Resultado del jurado -->
          <div
            v-if="documento.jury.total"
            class="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-surface-2 px-3 py-2 text-[12.5px]"
          >
            <UiIcon name="scale" :size="15" class="text-text-muted" />
            <span class="font-medium text-text">Jurado</span>
            <span class="text-text-muted">
              {{ documento.jury.approvals }} a favor · {{ documento.jury.rejections }} en contra ·
              {{ documento.jury.votes }}/{{ documento.jury.total }} votos
            </span>
            <UiBadge
              size="sm"
              :tone="
                documento.jury.result === 'aprobado'
                  ? 'success'
                  : documento.jury.result === 'rechazado'
                    ? 'danger'
                    : 'warning'
              "
            >
              {{ documento.jury.result }}
            </UiBadge>
          </div>

          <!-- Acciones según rol y estado -->
          <div class="mt-4 flex flex-wrap gap-2">
            <template v-if="esEstudiante && puedeSubir">
              <UiButton
                v-if="documento.latestAdvance && puedeSolicitarRevision"
                icon="send"
                :loading="solicitando"
                @click="solicitarRevision"
              >
                Enviar al tutor
              </UiButton>
              <UiBadge v-else-if="documento.latestAdvance" tone="warning" icon="alert-triangle">
                Atiende las observaciones bloqueantes para enviar al tutor
              </UiBadge>
            </template>

            <template v-if="esAsesor && documento.estado === 'en_revision_tutor'">
              <UiButton
                icon="check"
                :loading="dictaminando"
                :disabled="bloqueantesAbiertas.length > 0"
                @click="dictaminarTutor('aprobado')"
              >
                Aprobar etapa
              </UiButton>
              <UiButton variant="secondary" icon="message-square" :loading="dictaminando" @click="dictaminarTutor('observado')">
                Observar
              </UiButton>
            </template>

            <UiButton
              v-if="esAdmin && documento.estado === 'aprobado_tutor'"
              icon="send"
              :loading="enviandoJurado"
              @click="enviarAlJurado"
            >
              Enviar al jurado
            </UiButton>

            <template v-if="esJurado && documento.estado === 'en_revision_jurado'">
              <UiButton icon="check" :loading="votando" @click="votar('aprobado')">Aprobar</UiButton>
              <UiButton variant="secondary" icon="x" :loading="votando" @click="votar('rechazado')">Rechazar</UiButton>
            </template>
          </div>

          <UiAlert v-if="bloqueantesAbiertas.length" tone="warning" icon="alert-triangle" class="mt-3">
            Hay {{ bloqueantesAbiertas.length }} observación(es) bloqueante(s) abiertas. No se puede aprobar la etapa hasta
            resolverlas.
          </UiAlert>

          <UiTextarea
            v-if="(esAsesor && documento.estado === 'en_revision_tutor') || (esJurado && documento.estado === 'en_revision_jurado') || (esAdmin && documento.estado === 'aprobado_tutor')"
            v-model="comentarioDictamen"
            class="mt-3"
            label="Comentario del dictamen"
            hint="Obligatorio al observar o rechazar."
            :rows="2"
            :maxlength="1000"
          />
        </UiCard>

        <div class="grid items-start gap-5 lg:grid-cols-5">
          <!-- ── Versiones y visor ────────────────────────────── -->
          <div class="flex min-w-0 flex-col gap-4 lg:col-span-3">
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
                        <span class="truncate">{{ avance.originalName }}</span>
                        <UiBadge size="sm" tone="neutral">v{{ avance.version }}</UiBadge>
                        <UiBadge v-if="avance.openObservations" size="sm" tone="danger">
                          {{ avance.openObservations }}
                        </UiBadge>
                      </span>
                      <span class="mt-0.5 block text-[12px] text-text-subtle" :title="formatDateTime(avance.uploadedAt)">
                        {{ formatRelative(avance.uploadedAt) }} · {{ formatBytes(avance.sizeBytes) }}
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
            <UiCard v-if="esEstudiante && puedeSubir" title="Subir nueva versión" icon="upload">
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
                  Subir versión
                </UiButton>
              </div>
            </UiCard>

            <UiCard title="Visor" :description="avanceSeleccionado ? `Versión ${avanceSeleccionado.version}` : 'Selecciona una versión'">
              <DocumentoViewer :archivo="avanceSeleccionado" :puede-observar="puedeObservar" @observar="observar" />
            </UiCard>
          </div>

          <!-- ── Observaciones ───────────────────────────────── -->
          <UiCard
            class="min-w-0 lg:col-span-2"
            title="Observaciones"
            :description="avanceSeleccionado ? `Sobre la versión ${avanceSeleccionado.version}.` : 'Selecciona una versión.'"
            icon="message-square"
          >
            <ul v-if="avanceSeleccionado?.observations.length" class="flex flex-col gap-3">
              <li
                v-for="observacion in avanceSeleccionado.observations"
                :key="observacion.id"
                class="rounded-lg border border-border-subtle bg-surface-2 p-3"
              >
                <div class="flex flex-wrap items-center gap-2">
                  <UiBadge size="sm" :tone="estadoObservacionMeta[observacion.status].tono">
                    {{ estadoObservacionMeta[observacion.status].label }}
                  </UiBadge>
                  <UiBadge v-if="observacion.blocking" size="sm" tone="danger">Bloqueante</UiBadge>
                  <UiBadge v-if="observacion.kind === 'anclada'" size="sm" tone="info" icon="map-pin">
                    {{ observacion.page ? `Página ${observacion.page}` : 'Anclada' }}
                  </UiBadge>
                  <span class="ml-auto text-[11px] text-text-subtle" :title="formatDateTime(observacion.createdAt)">
                    {{ formatRelative(observacion.createdAt) }}
                  </span>
                </div>
                <p class="mt-2 text-[13px] text-text">{{ observacion.detail }}</p>
                <p v-if="observacion.anchor?.quote" class="mt-1.5 border-l-2 border-border-strong pl-2 text-[12px] italic text-text-muted">
                  “{{ observacion.anchor.quote }}”
                </p>
                <p v-if="observacion.reply" class="mt-2 rounded-md bg-surface-3 px-2 py-1.5 text-[12.5px] text-text-muted">
                  <span class="font-medium text-text">{{ observacion.status === 'resuelta' || observacion.status === 'descartada' ? 'Cierre' : 'Respuesta' }}:</span>
                  {{ observacion.reply }}
                </p>
                <p class="mt-1.5 text-[11px] text-text-subtle">
                  {{ observacion.author.name }}
                  <template v-if="observacion.resolver"> · cerrada por {{ observacion.resolver.name }}</template>
                </p>

                <div class="mt-2 flex flex-wrap gap-2">
                  <template v-if="esEstudiante && ['abierta', 'atendida'].includes(observacion.status)">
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
                  <template v-if="(esTutor || esJurado || esAdmin) && ['abierta', 'atendida'].includes(observacion.status)">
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
              </li>
            </ul>
            <UiEmptyState
              v-else
              icon="check-circle"
              title="Sin observaciones"
              description="Esta versión no tiene observaciones del tutor ni del jurado."
            />
          </UiCard>
        </div>

        <!-- Dictámenes -->
        <UiCard v-if="documento.tutorDecision || documento.jury.decisions.length" title="Dictámenes" icon="scale">
          <ul class="divide-y divide-border-subtle">
            <li v-if="documento.tutorDecision" class="flex flex-wrap items-start gap-2 py-3 first:pt-0">
              <UiBadge :tone="documento.tutorDecision.decision === 'aprobado' ? 'success' : 'warning'" size="sm">
                Tutor · {{ documento.tutorDecision.decision }}
              </UiBadge>
              <span class="min-w-0 flex-1 text-[13px] text-text">{{ documento.tutorDecision.comment || 'Sin comentario' }}</span>
              <span class="text-[11px] text-text-subtle">{{ documento.tutorDecision.actor.name }}</span>
            </li>
            <li
              v-for="voto in documento.jury.decisions"
              :key="voto.id"
              class="flex flex-wrap items-start gap-2 py-3 last:pb-0"
            >
              <UiBadge :tone="voto.decision === 'aprobado' ? 'success' : 'danger'" size="sm">
                Jurado · {{ voto.decision }}
              </UiBadge>
              <span class="min-w-0 flex-1 text-[13px] text-text">{{ voto.comment || 'Sin comentario' }}</span>
              <span class="text-[11px] text-text-subtle">{{ voto.actor.name }}</span>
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
