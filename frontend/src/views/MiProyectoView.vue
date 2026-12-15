<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import AvanceDetalleModal from '@/components/avances/AvanceDetalleModal.vue'
import TemaForm from '@/components/proyecto/TemaForm.vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { pasoActual, pasosConEstado } from '@/lib/etapas'
import { modalidadLabel } from '@/models/tesis.mapper'
import {
  documentoEtapaLabel,
  metaEstadoDocumento,
  type AvanceApi,
  type DictamenApi,
  type EnvioApi,
  type EstadoEnvio,
  type TipoDocumento,
} from '@/models/documento.model'
import { useDocumentosStore } from '@/stores/documentos'
import { useEstudianteStore } from '@/stores/estudiante'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiDescriptionList,
  UiEmptyState,
  UiFileDrop,
  UiIcon,
  UiModal,
  UiPageHeader,
  UiSelect,
  UiSkeleton,
  UiStatusBadge,
  UiStepper,
  UiTextarea,
  formatRelative,
  useToast,
} from '@/ui'

const store = useEstudianteStore()
const docs = useDocumentosStore()
const toast = useToast()
const { tesis, cargandoTesis, errorTesis, tutores } = storeToRefs(store)

const temaAprobado = computed(() => !!tesis.value && tesis.value.estado !== 'propuesta' && tesis.value.estado !== 'observada')
const asesor = computed(() => tutores.value.find((t) => t.cargo === 'Asesor principal') ?? null)

const paso = computed(() => pasoActual(tesis.value, docs.documentos))
const pasos = computed(() => pasosConEstado(tesis.value))

onMounted(() => {
  if (!tesis.value) void store.cargarTesis()
})

// Los documentos solo existen cuando el tema está aprobado.
watch(
  () => [tesis.value?.id, temaAprobado.value] as const,
  ([id, aprobado]) => {
    if (id && aprobado) void docs.cargar(id)
  },
  { immediate: true },
)

// ── Tema: información y corrección ────────────────────────────

/** El tema se puede corregir mientras no esté aprobado. */
const temaEditable = computed(() => tesis.value?.estado === 'propuesta' || tesis.value?.estado === 'observada')
const temaAbierto = ref(false)

const datosTema = computed(() =>
  tesis.value
    ? [
        { key: 'codigo', label: 'Expediente', value: tesis.value.codigo },
        { key: 'linea', label: 'Línea', value: tesis.value.linea },
        { key: 'modalidad', label: 'Modalidad', value: modalidadLabel[tesis.value.modalidad] },
        { key: 'periodo', label: 'Periodo', value: tesis.value.periodo },
        { key: 'asesor', label: 'Asesor', value: asesor.value?.nombre ?? 'Sin asesor: entregas directo' },
      ]
    : [],
)

// Con el tema observado se abre directamente la corrección.
watch(
  () => tesis.value?.estado,
  (estado) => {
    if (estado === 'observada') temaAbierto.value = true
  },
  { immediate: true },
)

// ── Etapa vigente y envío ─────────────────────────────────────

const etapa = computed<TipoDocumento | null>(() => docs.etapaActiva)
const documento = computed(() => (etapa.value ? docs.documentoDe(etapa.value) : null))
const etiqueta = computed(() => (etapa.value ? documentoEtapaLabel[etapa.value] : ''))

/** Se puede enviar mientras el documento no esté con los tribunales ni aprobado. */
const enviable = computed(() => !!documento.value && ['en_desarrollo', 'observado_jurado'].includes(documento.value.estado))
const tieneAsesor = computed(() => !!tesis.value?.tutores.some((t) => t.rol === 'asesor'))

/** Versiones que el tutor ya aprobó (o cualquiera, sin asesor) y aún no se enviaron. */
const enviables = computed(() => (documento.value?.avances ?? []).filter((a) => a.enviable).reverse())
const opciones = computed(() =>
  enviables.value.map((a) => ({ value: a.id, label: `v${a.version} · ${a.nombreOriginal}` })),
)

const archivos = ref<File[]>([])
const comentario = ref('')
const avanceId = ref<string | null>('')
const enviando = ref(false)

watch(enviables, (lista) => {
  if (!lista.some((a) => a.id === avanceId.value)) avanceId.value = lista[0]?.id ?? ''
}, { immediate: true })

const puedeEnviar = computed(() => (tieneAsesor.value ? !!avanceId.value : archivos.value.length > 0))

async function enviar() {
  if (!tesis.value || !etapa.value || !puedeEnviar.value || enviando.value) return
  enviando.value = true
  try {
    let id = String(avanceId.value ?? '')
    // Sin asesor no hay revisión previa: se sube el archivo y se envía en un solo paso.
    if (!tieneAsesor.value) {
      id = (await docs.subir(tesis.value.id, etapa.value, archivos.value[0], comentario.value.trim())).id
    }
    await docs.enviarEtapa(tesis.value.id, etapa.value, id)
    await store.cargarTesis()
    archivos.value = []
    comentario.value = ''
    toast.success(`${etiqueta.value} enviado`, {
      description: 'Los tribunales lo revisarán y verás aquí su decisión.',
      icon: 'send',
    })
  } catch (error) {
    toast.error('No se pudo enviar', { description: mensajeErrorApi(error) })
  } finally {
    enviando.value = false
  }
}

// ── Listado de envíos (perfil y proyecto con sus versiones) ──

interface FilaEnvio {
  clave: string
  tipo: TipoDocumento
  envio: EnvioApi
  avance: AvanceApi | null
  /** Solo el último envío de una etapa tiene votos vigentes. */
  votos: DictamenApi[]
}

const envios = computed<FilaEnvio[]>(() =>
  (['perfil', 'proyecto'] as TipoDocumento[])
    .flatMap((tipo) => {
      const doc = docs.documentoDe(tipo)
      if (!doc) return []
      const ultima = Math.max(0, ...doc.envios.map((s) => s.version))
      return doc.envios.map<FilaEnvio>((envio) => ({
        clave: envio.id,
        tipo,
        envio,
        avance: doc.avances.find((a) => a.id === envio.avanceId) ?? null,
        votos: envio.version === ultima ? doc.jurado.dictamenes : [],
      }))
    })
    .sort((a, b) => new Date(b.envio.enviadoEn).getTime() - new Date(a.envio.enviadoEn).getTime()),
)

const estadoEnvio: Record<EstadoEnvio, { label: string; tono: 'info' | 'warning' | 'success'; icono: 'clock' | 'scale' | 'alert-triangle' | 'check-circle' }> = {
  en_designacion: { label: 'Esperando tribunal', tono: 'info', icono: 'clock' },
  en_revision_jurado: { label: 'En revisión del tribunal', tono: 'info', icono: 'scale' },
  observado: { label: 'Observado', tono: 'warning', icono: 'alert-triangle' },
  aprobado: { label: 'Aprobado', tono: 'success', icono: 'check-circle' },
}

const resultadoDe = (e: EstadoEnvio) => (e === 'aprobado' ? 'aprobado' : e === 'observado' ? 'observado' : 'pendiente')

const abierto = ref(false)
const fila = ref<FilaEnvio | null>(null)
function abrir(f: FilaEnvio) {
  fila.value = f
  abierto.value = true
}
const filaActual = computed(() => envios.value.find((f) => f.clave === fila.value?.clave) ?? fila.value)
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Mi proyecto de grado"
      description="Envía tu perfil y, cuando lo aprueben, tu proyecto. Aquí ves la decisión de los tribunales."
      icon="graduation-cap"
    >
      <template v-if="tesis" #meta>
        <UiStatusBadge :status="tesis.estado" with-icon />
      </template>
      <template v-if="tesis" #actions>
        <UiButton variant="secondary" icon="book-open" @click="temaAbierto = true">
          {{ temaEditable ? 'Mi tema / corregir' : 'Mi tema' }}
        </UiButton>
      </template>
    </UiPageHeader>

    <div v-if="cargandoTesis && !tesis" class="grid gap-4">
      <UiSkeleton class="h-24 w-full" />
      <UiSkeleton class="h-64 w-full" />
    </div>

    <UiAlert v-else-if="errorTesis" tone="danger" icon="alert-triangle" title="No pudimos cargar tu proyecto">
      {{ errorTesis }}
      <button type="button" class="ml-1 font-medium underline" @click="store.cargarTesis()">Reintentar</button>
    </UiAlert>

    <!-- El tema aún no existe: sin él no hay proyecto. -->
    <UiCard v-else-if="!tesis" title="Registra tu tema" description="Al registrarlo se crea tu proyecto de grado." icon="book-open">
      <UiAlert v-if="asesor" tone="info" icon="user-check" class="mb-4" title="Tienes un asesor asignado">
        {{ asesor.nombre }} revisará tu tema antes de que pases al perfil.
      </UiAlert>
      <UiAlert v-else tone="info" icon="info" class="mb-4" title="Sin asesor">
        Si no tienes asesor, tu tema queda aprobado al registrarlo y puedes entregar tu perfil directamente.
      </UiAlert>
      <TemaForm @guardado="store.cargarTesis()" />
    </UiCard>

    <template v-else>
      <UiCard>
        <div class="overflow-x-auto">
          <UiStepper :steps="pasos" :current="paso" class="min-w-[36rem]" />
        </div>
      </UiCard>

      <!-- Tema pendiente u observado: bloquea el perfil. -->
      <UiCard v-if="!temaAprobado" title="Tu tema aún no está aprobado" icon="lock">
        <UiAlert v-if="tesis.estado === 'observada'" tone="warning" icon="message-square" class="mb-4" title="Observación de tu asesor">
          {{ tesis.observacionTema }}
        </UiAlert>
        <UiAlert v-else tone="info" icon="clock" title="En revisión">
          {{ asesor ? 'Tu asesor debe aprobar el tema' : 'Tu tema se está procesando' }} para habilitar el perfil.
        </UiAlert>
        <UiButton v-if="temaEditable" class="mt-4" variant="secondary" icon="pencil" @click="temaAbierto = true">
          Corregir tema
        </UiButton>
      </UiCard>

      <div v-else-if="docs.cargando && !docs.documentos" class="grid gap-4">
        <UiSkeleton class="h-64 w-full" />
      </div>

      <UiAlert v-else-if="docs.error" tone="danger" icon="alert-triangle" title="No pudimos cargar tus documentos">
        {{ docs.error }}
        <button type="button" class="ml-1 font-medium underline" @click="docs.cargar(tesis.id)">Reintentar</button>
      </UiAlert>

      <div v-else class="grid items-start gap-5 lg:grid-cols-5">
        <!-- ── Enviar la etapa vigente ─────────────────────── -->
        <UiCard
          class="min-w-0 lg:col-span-2"
          :title="etapa ? `Enviar ${etiqueta.toLowerCase()}` : 'Enviar documento'"
          :description="etapa === 'proyecto' ? 'Tu perfil fue aprobado: ahora va el proyecto.' : 'Lo revisan los tribunales.'"
          icon="upload"
        >
          <UiAlert v-if="!etapa || !documento" tone="info" icon="lock" title="Aún no hay etapa abierta">
            Se habilita cuando tu tema está aprobado.
          </UiAlert>

          <UiAlert v-else-if="documento.estado === 'aprobado_jurado'" tone="success" icon="check-circle" :title="`${etiqueta} aprobado`">
            {{ etapa === 'perfil' ? 'Los tribunales aprobaron tu perfil.' : 'Los tribunales aprobaron tu proyecto.' }}
          </UiAlert>

          <UiAlert v-else-if="!enviable" tone="info" icon="clock" :title="metaEstadoDocumento(documento.estado).label">
            {{ metaEstadoDocumento(documento.estado).pista }}
          </UiAlert>

          <div v-else class="flex flex-col gap-4">
            <UiAlert v-if="documento.estado === 'observado_jurado'" tone="warning" icon="alert-triangle" title="El tribunal pidió correcciones">
              Revisa sus observaciones en la lista y envía una versión corregida.
            </UiAlert>

            <template v-if="tieneAsesor">
              <UiSelect
                v-if="opciones.length"
                v-model="avanceId"
                label="Versión a enviar"
                hint="Solo aparecen las versiones que tu asesor ya aprobó."
                :options="opciones"
              />
              <UiAlert v-else tone="info" icon="info" title="Aún no tienes una versión aprobada">
                Sube un avance desde <router-link to="/tareas" class="font-medium underline">Avances</router-link>:
                cuando tu asesor lo apruebe podrás enviarlo aquí.
              </UiAlert>
            </template>
            <template v-else>
              <UiFileDrop
                v-model="archivos"
                :label="`${etiqueta} (PDF o DOCX)`"
                accept=".pdf,.docx"
                required
                @reject="(motivo: string) => toast.error('Archivo no válido', { description: motivo })"
              />
              <UiTextarea v-model="comentario" label="Comentario" hint="Opcional." :rows="2" :maxlength="1000" />
            </template>

            <UiButton icon="send" block :disabled="!puedeEnviar" :loading="enviando" @click="enviar">
              Enviar {{ etiqueta.toLowerCase() }}
            </UiButton>
          </div>
        </UiCard>

        <!-- ── Perfil y proyecto con sus versiones ───────────── -->
        <UiCard class="min-w-0 lg:col-span-3" title="Mis envíos" description="Perfil y proyecto con sus versiones. Ábrelos para ver la decisión del tribunal." icon="history">
          <ul v-if="envios.length" class="divide-y divide-border-subtle">
            <li v-for="f in envios" :key="f.clave">
              <button
                type="button"
                class="group flex w-full items-center gap-3 py-3 text-left first:pt-0 last:pb-0"
                @click="abrir(f)"
              >
                <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
                  <UiIcon :name="f.tipo === 'perfil' ? 'file-text' : 'file-check'" :size="16" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-text group-hover:text-accent">
                    {{ documentoEtapaLabel[f.tipo] }}
                    <UiBadge size="sm" tone="neutral">Versión {{ f.envio.version }}</UiBadge>
                  </span>
                  <span class="mt-0.5 block truncate text-[12px] text-text-subtle">
                    {{ f.avance?.nombreOriginal ?? 'Documento' }} · enviado {{ formatRelative(f.envio.enviadoEn) }}
                  </span>
                </span>
                <UiBadge :tone="estadoEnvio[f.envio.estado].tono" :icon="estadoEnvio[f.envio.estado].icono" size="sm">
                  {{ estadoEnvio[f.envio.estado].label }}
                </UiBadge>
                <UiIcon name="chevron-right" :size="16" class="shrink-0 text-text-subtle" />
              </button>
            </li>
          </ul>
          <UiEmptyState
            v-else
            icon="inbox"
            title="Aún no envías nada"
            :description="`Cuando envíes tu ${etapa ?? 'perfil'} aparecerá aquí con la decisión de los tribunales.`"
          />
        </UiCard>
      </div>
    </template>

    <UiModal
      v-if="tesis"
      v-model:open="temaAbierto"
      size="lg"
      icon="book-open"
      title="Mi tema"
      :description="temaEditable ? 'Puedes corregirlo mientras no esté aprobado.' : 'Tema aprobado.'"
    >
      <UiAlert v-if="tesis.estado === 'observada'" tone="warning" icon="message-square" class="mb-4" title="Observación de tu asesor">
        {{ tesis.observacionTema }}
      </UiAlert>
      <TemaForm
        v-if="temaEditable"
        :tema="tesis"
        @guardado="store.cargarTesis(); temaAbierto = false"
        @cancelar="temaAbierto = false"
      />
      <template v-else>
        <h2 class="text-[16px] font-semibold text-text">{{ tesis.titulo }}</h2>
        <p class="mt-1.5 whitespace-pre-line text-[13.5px] text-text-muted">{{ tesis.descripcion }}</p>
        <UiDescriptionList class="mt-4" :items="datosTema" />
      </template>
    </UiModal>

    <AvanceDetalleModal
      v-model:open="abierto"
      :avance="filaActual?.avance ?? null"
      :titulo="filaActual ? `${documentoEtapaLabel[filaActual.tipo]} · versión ${filaActual.envio.version}` : undefined"
      :resultado="filaActual ? resultadoDe(filaActual.envio.estado) : undefined"
      :votos="filaActual?.votos"
      observaciones-de="Observaciones"
    />
  </div>
</template>
