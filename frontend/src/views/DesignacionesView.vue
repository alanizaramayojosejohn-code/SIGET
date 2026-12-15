<script setup lang="ts">
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiCheckbox,
  UiDescriptionList,
  UiEmptyState,
  UiInput,
  UiModal,
  UiPageHeader,
  UiSelect,
  UiStatCard,
  UiTable,
  UiTabs,
  UiTimeline,
  formatDateTime,
  formatRelative,
} from '@/ui'
import { useDesignaciones } from '@/composables/admin/useDesignaciones'

const {
  asesoresPendientes,
  juradosPendientes,
  loading,
  errorDeCarga,
  scope,
  tabs,
  stats,
  history,
  modalAsesorAbierto,
  objetivoAsesor,
  asesorSeleccionado,
  opcionesAsesor,
  detallesObjetivoAsesor,
  abrirModalAsesor,
  saving,
  confirmarAsesor,
  modalTutorMasivoAbierto,
  tutorMasivoId,
  estudianteIdsMasivo,
  busquedaMasiva,
  estudiantesMasivosFiltrados,
  estudiantesMasivosSeleccionables,
  guardandoMasivo,
  opcionesTutorMasivo,
  todosMasivosSeleccionados,
  algunosMasivosSeleccionados,
  estudiantesTutorSeleccionados,
  tutorMasivo,
  bulkRemainingQuota,
  bulkNeedsMoreQuota,
  alternarTodosMasivos,
  abrirModalTutorMasivo,
  confirmarTutorMasivo,
  modalJuradoAbierto,
  objetivoJurado,
  first,
  second,
  third,
  primerasOpciones,
  segundasOpciones,
  tercerasOpciones,
  detallesObjetivoJurado,
  hayJuradoDuplicado,
  juradoCompleto,
  abrirModalJurado,
  confirmarJurado,
  columnasAsesor,
  columnasJurado,
  crumbs,
} = useDesignaciones()
</script>


<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Designaciones"
      description="Asigna asesores a propuestas nuevas y designa jurados para los expedientes listos."
      icon="scale"
      :breadcrumbs="crumbs"
    >
    </UiPageHeader>

    <UiAlert v-if="errorDeCarga" tone="danger" title="No se pudo cargar">
      {{ errorDeCarga }}
    </UiAlert>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <UiStatCard
        v-for="stat in stats"
        :key="stat.label"
        :label="stat.label"
        :value="stat.value"
        :icon="stat.icon"
        :tone="stat.tone"
        :hint="stat.hint"
      />
    </section>

    <!-- ── Alcance ──────────────────────────────────────── -->
    <UiTabs v-model="scope" :items="tabs" variant="pills" size="sm" />

    <!-- ── Bandeja: asesores ────────────────────────────── -->
    <UiCard
      v-if="scope === 'asesores'"
      title="Propuestas sin asesor"
      description="Asigna un docente responsable antes del dictamen del tema."
      icon="user-plus"
      padding="none"
      flush-header
    >
      <template #actions>
        <UiButton size="xs" variant="secondary" icon="user-plus" @click="abrirModalTutorMasivo">
          Asignar tutor
        </UiButton>
      </template>

      <UiTable
        :columns="columnasAsesor"
        :rows="asesoresPendientes"
        :loading="loading"
        fixed
        min-width="54rem"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        empty-title="No hay propuestas pendientes"
        empty-description="Todas las propuestas del periodo tienen un asesor asignado."
        empty-icon="check-circle"
      >
        <template #cell-code="{ row }">
          <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.code }}</span>
        </template>

        <template #cell-title="{ row }">
          <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">{{ row.title }}</p>
          <p class="mt-1 text-[11.5px] text-text-subtle">{{ row.line }}</p>
        </template>

        <template #cell-student="{ row }">
          <span class="text-[12.5px] text-text-muted">{{ row.student }}</span>
        </template>

        <template #cell-registradoEn="{ row }">
          <span class="text-[12px] text-text-muted" :title="formatDateTime(row.registradoEn)">
            {{ formatRelative(row.registradoEn) }}
          </span>
        </template>

        <template #cell-actions="{ row }">
          <div class="flex justify-end">
            <UiButton size="xs" variant="secondary" icon="user-check" @click="abrirModalAsesor(row)">
              Asignar
            </UiButton>
          </div>
        </template>
      </UiTable>
    </UiCard>

    <!-- ── Bandeja: jurados ─────────────────────────────── -->
    <UiCard
      v-else
      title="Documentos por enviar a tribunales"
      description="Perfiles listos: designa los tres tribunales del área y envíalos."
      icon="scale"
      padding="none"
      flush-header
    >
      <UiTable
        :columns="columnasJurado"
        :rows="juradosPendientes"
        :loading="loading"
        fixed
        min-width="60rem"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        empty-title="No hay documentos pendientes"
        empty-description="Todos los perfiles aprobados por el asesor ya tienen tribunales."
        empty-icon="check-circle"
      >
        <template #cell-code="{ row }">
          <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.code }}</span>
        </template>

        <template #cell-title="{ row }">
          <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">{{ row.title }}</p>
          <p class="mt-1 text-[11.5px] text-text-subtle">{{ row.student }}</p>
        </template>

        <template #cell-advisor="{ row }">
          <span class="text-[12.5px] text-text-muted">{{ row.advisor }}</span>
        </template>

        <template #cell-stage="{ row }">
          <UiBadge :tone="row.stage === 'perfil' ? 'info' : 'primary'" size="sm">
            {{ row.stage === 'perfil' ? 'Perfil' : 'Proyecto' }}
          </UiBadge>
        </template>

        <template #cell-actions="{ row }">
          <div class="flex justify-end">
            <UiButton size="xs" variant="secondary" icon="scale" @click="abrirModalJurado(row)">
              Designar
            </UiButton>
          </div>
        </template>
      </UiTable>
    </UiCard>

    <!-- ── Historial ────────────────────────────────────── -->
    <UiCard title="Designaciones recientes" icon="history">
      <UiTimeline v-if="history.length" :items="history" relative compact />
      <UiEmptyState
        v-else
        icon="history"
        title="Sin movimientos todavía"
        description="Las asignaciones que realices aparecerán aquí."
      />
    </UiCard>

    <!-- ── Modal: asignar asesor ────────────────────────── -->
    <UiModal
      v-model:open="modalAsesorAbierto"
      title="Asignar asesor"
      description="El docente quedará como responsable del seguimiento de esta propuesta."
      icon="user-plus"
      size="md"
    >
      <div v-if="objetivoAsesor" class="flex flex-col gap-5">
        <UiDescriptionList :items="detallesObjetivoAsesor" :columns="2" />

        <UiSelect
          v-model="asesorSeleccionado"
          label="Asesor"
          required
          :options="opcionesAsesor"
          placeholder="Selecciona un docente"
        />
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="modalAsesorAbierto = false">Cancelar</UiButton>
        <UiButton icon="check" :loading="saving" :disabled="!asesorSeleccionado" @click="confirmarAsesor">
          Confirmar asignación
        </UiButton>
      </template>
    </UiModal>

    <!-- ── Modal: asignar tutor a varios estudiantes ────── -->
    <UiModal
      v-model:open="modalTutorMasivoAbierto"
      title="Asignar tutor"
      description="Elige un docente y los estudiantes que quedarán bajo su tutoría, tengan o no tesis registrada."
      icon="user-plus"
      size="lg"
    >
      <div class="flex flex-col gap-5">
        <div class="grid gap-4 sm:grid-cols-2">
          <UiSelect
            v-model="tutorMasivoId"
            label="Tutor"
            required
            :options="opcionesTutorMasivo"
            placeholder="Selecciona un docente"
          />
          <div class="flex flex-col justify-end">
            <p class="text-[13px] text-text-muted">
              <span class="font-semibold tabular-nums text-text">{{ estudiantesTutorSeleccionados.length }}</span>
              estudiante{{ estudiantesTutorSeleccionados.length === 1 ? '' : 's' }} seleccionado{{
                estudiantesTutorSeleccionados.length === 1 ? '' : 's'
              }}
            </p>
          </div>
        </div>

        <div class="flex flex-col gap-3">
          <div class="flex items-center justify-between gap-3">
            <p class="text-[13px] font-medium text-text">Estudiantes</p>
            <UiCheckbox
              v-if="estudiantesMasivosSeleccionables.length"
              :model-value="todosMasivosSeleccionados"
              :indeterminate="algunosMasivosSeleccionados"
              @update:model-value="alternarTodosMasivos"
            >
              Seleccionar sin asesor
            </UiCheckbox>
          </div>

          <UiInput
            v-model="busquedaMasiva"
            icon="search"
            size="sm"
            clearable
            placeholder="Buscar por nombre o código"
          />

          <div
            v-if="estudiantesMasivosFiltrados.length"
            class="max-h-64 divide-y divide-border-subtle overflow-y-auto rounded-xl border border-border bg-surface"
          >
            <div
              v-for="student in estudiantesMasivosFiltrados"
              :key="student.id"
              class="px-4 py-3 transition-colors hover:bg-surface-2"
              :class="student.tieneAsesor ? 'opacity-65' : ''"
            >
              <UiCheckbox v-model="estudianteIdsMasivo" :value="student.id" :disabled="student.tieneAsesor" class="w-full">
                <span class="flex flex-wrap items-center gap-1.5">
                  <span class="truncate text-[13px] font-medium text-text">{{ student.name }}</span>
                  <UiBadge v-if="student.tieneAsesor" size="sm" tone="success">Con asesor</UiBadge>
                  <UiBadge v-else-if="!student.tesisId" size="sm" tone="neutral">Sin tesis</UiBadge>
                  <UiBadge v-else size="sm" tone="info">{{ student.codigoTesis }}</UiBadge>
                </span>
                <span class="mt-0.5 block truncate text-[12px] text-text-muted">
                  {{ student.code }}<template v-if="student.tituloTesis"> · {{ student.tituloTesis }}</template>
                </span>
              </UiCheckbox>
            </div>
          </div>

          <UiEmptyState
            v-else
            bordered
            icon="graduation-cap"
            :title="busquedaMasiva ? 'Sin coincidencias' : 'No hay estudiantes'"
            :description="
              busquedaMasiva
                ? 'Ningún estudiante coincide con la búsqueda.'
                : 'Aún no hay estudiantes registrados en el sistema.'
            "
          />
        </div>

        <UiAlert v-if="bulkNeedsMoreQuota" tone="warning" icon="alert-triangle" title="No alcanza el cupo">
          {{ tutorMasivo?.name }} tiene {{ bulkRemainingQuota }} lugar{{ bulkRemainingQuota === 1 ? '' : 'es' }}
          libre{{ bulkRemainingQuota === 1 ? '' : 's' }}: las demás asignaciones serán rechazadas.
        </UiAlert>
      </div>

      <template #footer>
        <UiButton variant="ghost" :disabled="guardandoMasivo" @click="modalTutorMasivoAbierto = false">
          Cancelar
        </UiButton>
        <UiButton
          icon="check"
          :loading="guardandoMasivo"
          :disabled="!tutorMasivoId || !estudiantesTutorSeleccionados.length"
          @click="confirmarTutorMasivo"
        >
          Asignar a {{ estudiantesTutorSeleccionados.length }} estudiante{{ estudiantesTutorSeleccionados.length === 1 ? '' : 's' }}
        </UiButton>
      </template>
    </UiModal>

    <!-- ── Modal: designar jurado ───────────────────────── -->
    <UiModal
      v-model:open="modalJuradoAbierto"
      title="Designar tribunales"
      description="Elige tres docentes distintos del asesor, de preferencia del área del tema (★). Al confirmar, el documento les llega."
      icon="scale"
      size="lg"
    >
      <div v-if="objetivoJurado" class="flex flex-col gap-5">
        <UiDescriptionList :items="detallesObjetivoJurado" :columns="2" />

        <div class="grid gap-4 sm:grid-cols-3">
          <UiSelect v-model="first" label="Tribunal 1" required :options="primerasOpciones" placeholder="Selecciona" />
          <UiSelect v-model="second" label="Tribunal 2" required :options="segundasOpciones" placeholder="Selecciona" />
          <UiSelect v-model="third" label="Tribunal 3" required :options="tercerasOpciones" placeholder="Selecciona" />
        </div>

        <UiAlert v-if="hayJuradoDuplicado" tone="danger" icon="alert-triangle" title="Hay un docente repetido">
          Cada miembro del tribunal debe ser distinto.
        </UiAlert>
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="modalJuradoAbierto = false">Cancelar</UiButton>
        <UiButton
          icon="check"
          :loading="saving"
          :disabled="!juradoCompleto || hayJuradoDuplicado"
          @click="confirmarJurado"
        >
          Designar y enviar
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
