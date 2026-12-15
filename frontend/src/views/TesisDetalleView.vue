<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiBreadcrumb,
  UiButton,
  UiCard,
  UiDescriptionList,
  UiEmptyState,
  UiIcon,
  UiInput,
  UiModal,
  UiPageHeader,
  UiSelect,
  UiSpinner,
  UiStatusBadge,
  UiStepper,
  UiTextarea,
  UiTimeline,
  formatDateTime,
  formatRelative,
  metaEstadoTesis,
} from '@/ui'
import { metaEstadoDocumento } from '@/models/documento.model'
import CambiarAsesorModal from '@/components/CambiarAsesorModal.vue'
import { asesorDe } from '@/models/tesis.mapper'
import { useTesisDetalle } from '@/composables/useTesisDetalle'

const {
  tesis,
  sustentaciones,
  historial,
  cargando,
  error,
  crumbs,
  origen,
  documentosTo,
  datos,
  pasos,
  pasoActual,
  esAdmin,
  puedeProgramar,
  puedeCambiarEstado,
  estadoAbierto,
  nuevoEstado,
  guardando,
  opcionesEstado,
  abrirEstado,
  dictaminando,
  comentarioTema,
  dictaminarTema,
  confirmarEstado,
  edicionAbierta,
  titulo,
  linea,
  modalidad,
  opcionesModalidad,
  tituloValido,
  lineaValida,
  opcionesLinea,
  abrirEdicion,
  confirmarEdicion,
  cargoLabel,
  cargar,
} = useTesisDetalle()

const cambiarAsesorAbierto = ref(false)
const asesorActual = computed(() => (tesis.value ? asesorDe(tesis.value) : null))
</script>


<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiBreadcrumb :items="crumbs" />

    <div v-if="cargando" class="grid place-items-center py-20">
      <UiSpinner />
    </div>

    <template v-else-if="error || !tesis">
      <UiAlert tone="danger" icon="alert-triangle" title="No se pudo abrir el expediente">
        {{ error || 'Este expediente no existe.' }}
      </UiAlert>
      <div>
        <UiButton variant="secondary" icon="arrow-left" :to="origen.to">{{ origen.volver }}</UiButton>
      </div>
    </template>

    <template v-else>
      <UiPageHeader :title="tesis.titulo" :description="metaEstadoTesis[tesis.estado].pista" icon="book-open">
        <template #meta>
          <UiBadge tone="outline" icon="folder">{{ tesis.codigo }}</UiBadge>
          <UiStatusBadge :status="tesis.estado" with-icon />
          <span class="text-[12px] text-text-subtle" :title="formatDateTime(tesis.actualizadoEn)">
            Último movimiento {{ formatRelative(tesis.actualizadoEn) }}
          </span>
        </template>
        <template #actions>
          <UiButton variant="secondary" icon="file-text" :to="documentosTo">Documentos de etapa</UiButton>
          <UiButton v-if="esAdmin" variant="secondary" icon="pencil" @click="abrirEdicion">Editar datos</UiButton>
          <UiButton v-if="esAdmin" variant="secondary" icon="repeat" @click="cambiarAsesorAbierto = true">
            Cambiar asesor
          </UiButton>
          <UiButton
            v-if="esAdmin && puedeProgramar"
            variant="secondary"
            icon="calendar-check"
            :to="{ path: '/gestion/sustentaciones', query: { tesis: tesis.id } }"
          >
            Programar defensa
          </UiButton>
          <UiButton v-if="puedeCambiarEstado" icon="workflow" @click="abrirEstado">Cambiar estado</UiButton>
        </template>
      </UiPageHeader>

      <UiAlert
        v-if="esAdmin && tesis.estado === 'propuesta'"
        tone="info"
        icon="file-check"
        title="Tema por dictaminar"
      >
        <p>Revisa el tema y decide si se aprueba o se devuelve con observaciones.</p>
        <UiTextarea v-model="comentarioTema" class="mt-3" label="Comentario" hint="Obligatorio al observar." :rows="2" :maxlength="1000" />
        <div class="mt-3 flex flex-wrap gap-2">
          <UiButton
            size="sm"
            icon="check-circle"
            :loading="dictaminando === 'aprobado'"
            :disabled="guardando"
            @click="dictaminarTema('aprobado')"
          >
            Aprobar tema
          </UiButton>
          <UiButton
            size="sm"
            variant="secondary"
            icon="alert-triangle"
            :loading="dictaminando === 'observado'"
            :disabled="guardando"
            @click="dictaminarTema('observado')"
          >
            Observar
          </UiButton>
        </div>
      </UiAlert>

      <UiCard padding="lg">
        <div class="overflow-x-auto">
          <UiStepper :steps="pasos" :current="pasoActual" size="sm" class="min-w-[44rem]" />
        </div>
      </UiCard>

      <div class="grid items-start gap-5 lg:grid-cols-3">
        <div class="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <UiCard title="Datos del expediente" icon="folder">
            <UiDescriptionList :items="datos" :columns="2" />
          </UiCard>

          <!-- ── Tema y etapas ────────────────────────── -->
          <UiCard title="Tema" icon="book-open">
            <p class="whitespace-pre-line text-[13.5px] leading-relaxed text-text-muted">{{ tesis.descripcion || 'Sin descripción.' }}</p>
            <UiAlert v-if="tesis.observacionTema" tone="warning" icon="message-square" class="mt-3" title="Observación al tema">
              {{ tesis.observacionTema }}
            </UiAlert>
          </UiCard>

          <UiCard title="Etapas documentales" description="Cada etapa se habilita al aprobar la anterior." icon="file-text">
            <ul v-if="tesis.documentos.length" class="divide-y divide-border-subtle">
              <li v-for="d in tesis.documentos" :key="d.tipo" class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span class="min-w-0 flex-1 text-[13.5px] font-medium capitalize text-text">{{ d.tipo }}</span>
                <UiBadge :tone="metaEstadoDocumento(d.estado).tono" dot>{{ metaEstadoDocumento(d.estado).label }}</UiBadge>
              </li>
            </ul>
            <UiEmptyState v-else icon="lock" title="Sin etapas abiertas" description="El perfil se abre al aprobar el tema." />
            <template #footer>
              <UiButton variant="secondary" size="sm" icon="file-text" :to="documentosTo">Ver documentos</UiButton>
            </template>
          </UiCard>

          <!-- ── Historial ─────────────────────────────── -->
          <UiCard title="Historial" description="Qué cambió, quién y cuándo." icon="history">
            <UiTimeline v-if="historial.length" :items="historial" relative compact />
            <UiEmptyState v-else icon="history" title="Sin movimientos registrados" />
          </UiCard>
        </div>

        <div class="flex min-w-0 flex-col gap-5">
          <UiCard title="Tutores" icon="user-check">
            <ul v-if="tesis.tutores.length" class="flex flex-col gap-3">
              <li v-for="t in tesis.tutores" :key="t.id" class="flex items-center gap-3">
                <UiAvatar :name="t.nombre" size="md" />
                <div class="min-w-0">
                  <p class="truncate text-[13.5px] font-medium text-text">{{ t.nombre }}</p>
                  <p class="truncate text-[12px] text-text-subtle">{{ cargoLabel[t.rol] ?? t.rol }}</p>
                </div>
              </li>
            </ul>
            <UiEmptyState v-else icon="user-plus" title="Sin tutores asignados" />
          </UiCard>

          <UiCard title="Jurado" icon="scale">
            <ul v-if="tesis.jurado.length" class="flex flex-col gap-3">
              <li v-for="j in tesis.jurado" :key="j.id" class="flex items-center gap-3">
                <UiAvatar :name="j.nombre" size="md" />
                <div class="min-w-0">
                  <p class="truncate text-[13.5px] font-medium text-text">{{ j.nombre }}</p>
                  <p class="truncate text-[12px] text-text-subtle">{{ j.area || 'Tribunal' }}</p>
                </div>
              </li>
            </ul>
            <UiEmptyState v-else icon="scale" title="Jurado sin designar" />
          </UiCard>

          <UiCard title="Defensa" icon="calendar-check">
            <div v-if="sustentaciones.length" class="flex flex-col gap-4">
              <div v-for="s in sustentaciones" :key="s.id" class="flex flex-col gap-2 text-[13px]">
                <p class="flex items-center gap-2 font-medium text-text">
                  <UiIcon name="calendar" :size="14" />{{ formatDateTime(s.iniciaEn) }}
                </p>
                <p class="flex items-center gap-2 text-text-muted">
                  <UiIcon :name="s.modalidad === 'virtual' ? 'video' : 'map-pin'" :size="14" />{{ s.lugar }}
                </p>
                <div class="flex flex-wrap gap-2">
                  <UiBadge size="sm" :tone="s.estado === 'realizada' ? 'success' : 'info'">
                    {{ s.estado === 'realizada' ? 'Realizada' : 'Programada' }}
                  </UiBadge>
                  <UiBadge v-if="s.acta.cerrada && s.acta.resultado" size="sm" :tone="s.acta.resultado === 'aprobado' ? 'success' : 'danger'">
                    Acta: {{ s.acta.resultado }} · {{ s.acta.notaFinal ?? '—' }} / 100
                  </UiBadge>
                </div>
              </div>
            </div>
            <UiEmptyState v-else icon="calendar" title="Sin defensa programada" />
          </UiCard>
        </div>
      </div>
    </template>

    <!-- ── Cambiar estado ─────────────────────────────────── -->
    <UiModal
      v-model:open="estadoAbierto"
      title="Cambiar estado"
      :description="tesis ? `${tesis.codigo} · ahora «${metaEstadoTesis[tesis.estado].etiqueta}»` : ''"
      icon="workflow"
      size="sm"
    >
      <UiSelect v-model="nuevoEstado" :options="opcionesEstado" label="Nuevo estado" required />
      <p v-if="!esAdmin" class="mt-3 text-[12.5px] text-text-muted">
        Como asesor solo puedes marcarla como observada, en desarrollo o en revisión. Las demás etapas las decide coordinación.
      </p>
      <template #footer>
        <UiButton variant="ghost" @click="estadoAbierto = false">Cancelar</UiButton>
        <UiButton icon="check" :disabled="!nuevoEstado" :loading="guardando" @click="confirmarEstado">Guardar</UiButton>
      </template>
    </UiModal>

    <!-- ── Editar datos ───────────────────────────────────── -->
    <UiModal v-model:open="edicionAbierta" title="Editar datos de la tesis" :description="tesis?.codigo" icon="pencil" size="md">
      <div class="flex flex-col gap-4">
        <UiInput
          v-model="titulo"
          label="Título"
          required
          :error="tituloValido ? undefined : 'Mínimo 5 caracteres'"
        />
        <UiSelect v-if="opcionesLinea.length > 1" v-model="linea" :options="opcionesLinea" label="Línea de investigación" required />
        <UiInput v-else v-model="linea" label="Línea de investigación" required :error="lineaValida ? undefined : 'Mínimo 2 caracteres'" />
        <UiSelect v-model="modalidad" :options="opcionesModalidad" label="Modalidad" required />
      </div>
      <template #footer>
        <UiButton variant="ghost" @click="edicionAbierta = false">Cancelar</UiButton>
        <UiButton icon="save" :disabled="!tituloValido || !lineaValida" :loading="guardando" @click="confirmarEdicion">
          Guardar
        </UiButton>
      </template>
    </UiModal>

    <CambiarAsesorModal
      v-if="esAdmin && tesis"
      v-model:open="cambiarAsesorAbierto"
      :tesis-id="tesis.id"
      :codigo="tesis.codigo"
      :asesor-id="asesorActual?.id"
      :asesor-nombre="asesorActual?.nombre"
      @done="cargar"
    />
  </div>
</template>
