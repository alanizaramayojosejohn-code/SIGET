<script setup lang="ts">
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
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiSelect,
  UiSpinner,
  UiStatusBadge,
  UiStepper,
  UiTimeline,
  formatBytes,
  formatDateTime,
  formatRelative,
  thesisStatusMeta,
} from '@/ui'
import { useTesisDetalle } from '@/composables/useTesisDetalle'

const {
  tesis,
  informes,
  rondas,
  sustentaciones,
  historial,
  cargando,
  error,
  crumbs,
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
  descargando,
  descargar,
  ver,
  nota,
  dictamenMeta,
  cargoLabel,
} = useTesisDetalle()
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
        <UiButton variant="secondary" icon="arrow-left" to="/tesis">Volver a Tesis</UiButton>
      </div>
    </template>

    <template v-else>
      <UiPageHeader :title="tesis.titulo" :description="thesisStatusMeta[tesis.estado].pista" icon="book-open">
        <template #meta>
          <UiBadge tone="outline" icon="folder">{{ tesis.codigo }}</UiBadge>
          <UiStatusBadge :status="tesis.estado" with-icon />
          <span class="text-[12px] text-text-subtle" :title="formatDateTime(tesis.actualizadoEn)">
            Último movimiento {{ formatRelative(tesis.actualizadoEn) }}
          </span>
        </template>
        <template #actions>
          <UiButton
            variant="secondary"
            icon="file-text"
            :to="{ name: 'documentos-etapa', params: { id: tesis.id } }"
          >
            Documentos de etapa
          </UiButton>
          <UiButton v-if="esAdmin" variant="secondary" icon="pencil" @click="abrirEdicion">Editar datos</UiButton>
          <UiButton
            v-if="esAdmin && puedeProgramar"
            variant="secondary"
            icon="calendar-check"
            :to="{ path: '/cronograma', query: { tesis: tesis.id } }"
          >
            Programar defensa
          </UiButton>
          <UiButton v-if="puedeCambiarEstado" icon="workflow" @click="abrirEstado">Cambiar estado</UiButton>
        </template>
      </UiPageHeader>

      <UiAlert
        v-if="esAdmin && (tesis.estado === 'propuesta' || (tesis.estado === 'observada' && !informes.length && !tesis.jurado.length))"
        tone="info"
        icon="file-check"
        :title="tesis.estado === 'propuesta' ? 'Propuesta por dictaminar' : 'Propuesta observada'"
      >
        <p>
          {{
            tesis.estado === 'propuesta'
              ? 'Revisa el tema y decide si se aprueba o se devuelve con observaciones.'
              : 'Cuando el estudiante corrija el tema, apruébalo para que pase a desarrollo.'
          }}
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <UiButton
            size="sm"
            icon="check-circle"
            :loading="dictaminando === 'tema_aprobado'"
            :disabled="guardando"
            @click="dictaminarTema('tema_aprobado')"
          >
            Aprobar tema
          </UiButton>
          <UiButton
            v-if="tesis.estado === 'propuesta'"
            size="sm"
            variant="secondary"
            icon="alert-triangle"
            :loading="dictaminando === 'observada'"
            :disabled="guardando"
            @click="dictaminarTema('observada')"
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

          <!-- ── Informe final ─────────────────────────── -->
          <UiCard title="Informe final" description="Versiones que subió el estudiante, la más reciente primero." icon="file-text">
            <ul v-if="informes.length" class="divide-y divide-border-subtle">
              <li v-for="(inf, i) in informes" :key="inf.id" class="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
                  <UiIcon name="file-text" :size="17" />
                </span>
                <div class="min-w-0 flex-1">
                  <p class="flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-text">
                    <span class="truncate">{{ inf.nombreOriginal }}</span>
                    <UiBadge size="sm" :tone="i === 0 ? 'primary' : 'neutral'">v{{ inf.version }}</UiBadge>
                  </p>
                  <p class="mt-0.5 text-[12px] text-text-subtle" :title="formatDateTime(inf.enviadoEn)">
                    {{ formatRelative(inf.enviadoEn) }} · {{ formatBytes(inf.tamanoBytes) }}
                  </p>
                  <p v-if="inf.comentario" class="mt-1.5 text-[12.5px] text-text-muted">{{ inf.comentario }}</p>
                </div>
                <UiIconButton
                  icon="eye"
                  label="Ver en el navegador"
                  size="sm"
                  :loading="descargando === inf.id"
                  @click="ver(inf)"
                />
                <UiIconButton
                  icon="download"
                  label="Descargar"
                  size="sm"
                  :loading="descargando === inf.id"
                  @click="descargar(inf)"
                />
              </li>
            </ul>
            <UiEmptyState v-else icon="inbox" title="Sin informe final" description="El estudiante aún no sube ninguna versión." />
          </UiCard>

          <!-- ── Evaluaciones del jurado ───────────────── -->
          <UiCard v-if="rondas" title="Evaluaciones del jurado" description="Por versión del informe." icon="scale">
            <div v-if="rondas.length" class="flex flex-col gap-5">
              <section v-for="ronda in rondas" :key="ronda.reportVersion">
                <p class="mb-2 text-[11px] font-semibold tracking-[0.06em] text-text-subtle uppercase">
                  Informe v{{ ronda.reportVersion }}
                </p>
                <ul class="flex flex-col gap-2.5">
                  <li v-for="ev in ronda.evaluations" :key="ev.id" class="rounded-xl border border-border bg-surface-2 p-3.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <p class="flex items-center gap-2 text-[13.5px] font-medium text-text">
                        <UiAvatar :name="ev.juror.name" size="sm" />{{ ev.juror.name }}
                      </p>
                      <div class="flex items-center gap-2">
                        <span v-if="ev.finalScore !== undefined" class="text-[12.5px] font-semibold tabular-nums text-text">
                          {{ nota(ev.finalScore ?? ev.partialScore) }}
                        </span>
                        <UiBadge v-if="ev.verdict" size="sm" :tone="dictamenMeta[ev.verdict].tone">
                          {{ dictamenMeta[ev.verdict].label }}
                        </UiBadge>
                        <UiBadge v-else size="sm" tone="neutral">En evaluación</UiBadge>
                      </div>
                    </div>
                    <ul v-if="ev.observations.length" class="mt-2.5 flex flex-col gap-1.5">
                      <li
                        v-for="o in ev.observations"
                        :key="o.id"
                        class="flex gap-2 text-[12.5px] text-text-muted"
                      >
                        <UiIcon name="message-square" :size="13" class="mt-0.5 shrink-0" />{{ o.detail }}
                      </li>
                    </ul>
                  </li>
                </ul>
              </section>
            </div>
            <UiEmptyState v-else icon="scale" title="Sin evaluaciones todavía" />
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
                  <p class="truncate text-[12px] text-text-subtle">{{ cargoLabel[j.rol] ?? j.rol }}</p>
                </div>
              </li>
            </ul>
            <UiEmptyState v-else icon="scale" title="Jurado sin designar" />
          </UiCard>

          <UiCard title="Defensa" icon="calendar-check">
            <div v-if="sustentaciones.length" class="flex flex-col gap-4">
              <div v-for="s in sustentaciones" :key="s.id" class="flex flex-col gap-2 text-[13px]">
                <p class="flex items-center gap-2 font-medium text-text">
                  <UiIcon name="calendar" :size="14" />{{ formatDateTime(s.startsAt) }}
                </p>
                <p class="flex items-center gap-2 text-text-muted">
                  <UiIcon :name="s.mode === 'virtual' ? 'video' : 'map-pin'" :size="14" />{{ s.place }}
                </p>
                <div class="flex flex-wrap gap-2">
                  <UiBadge size="sm" :tone="s.status === 'realizada' ? 'success' : 'info'">
                    {{ s.status === 'realizada' ? 'Realizada' : 'Programada' }}
                  </UiBadge>
                  <UiBadge v-if="s.acta.closed && s.acta.result" size="sm" :tone="s.acta.result === 'aprobado' ? 'success' : 'danger'">
                    Acta: {{ s.acta.result }} · {{ nota(s.acta.finalScore) }}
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
      :description="tesis ? `${tesis.codigo} · ahora «${thesisStatusMeta[tesis.estado].etiqueta}»` : ''"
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
  </div>
</template>
