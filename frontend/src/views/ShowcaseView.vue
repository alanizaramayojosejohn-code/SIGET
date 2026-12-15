<script setup lang="ts">
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiBarChart,
  UiButton,
  UiCard,
  UiCheckbox,
  UiDescriptionList,
  UiDonutChart,
  UiDrawer,
  UiDropdown,
  UiEmptyState,
  UiFileDrop,
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiPagination,
  UiProgress,
  UiRadioGroup,
  UiSelect,
  UiSkeleton,
  UiStatCard,
  UiStatusBadge,
  UiStepper,
  UiSwitch,
  UiTable,
  UiTabs,
  UiTextarea,
  UiTimeline,
  UiTooltip,
  formatDate,
} from '@/ui'
import { useShowcase } from '@/composables/useShowcase'

const {
  toast,
  tab,
  page,
  sort,
  selected,
  modalAbierto,
  confirmacionAbierta,
  cajonAbierto,
  cargandoTabla,
  form,
  archivos,
  tabs,
  lineas,
  modalidades,
  menuFila,
  columns,
  steps,
  historial,
  detalle,
  shades,
  palette,
  surfaces,
  elevations,
  clavesEstado,
  paged,
  cargandoDemo,
  notify,
  chartFunnel,
  chartStates,
  chartScores,
} = useShowcase()
</script>


<template>
  <div class="flex flex-col gap-7">
    <UiPageHeader
      title="Sistema de diseño"
      description="Componentes base de SIGET. Paleta derivada de los logos institucionales, con modo claro y oscuro."
      icon="sparkles"
      :breadcrumbs="[
        { label: 'Inicio', to: '/', icon: 'layout-dashboard' },
        { label: 'Sistema de diseño' },
      ]"
    >
      <template #meta>
        <UiBadge tone="accent" dot>Vue 3 · Tailwind 4</UiBadge>
        <UiBadge tone="neutral" icon="shield-check">Accesible</UiBadge>
      </template>

      <template #actions>
        <UiButton variant="secondary" icon="download">Exportar</UiButton>
        <UiButton icon="plus" @click="modalAbierto = true">Nueva tesis</UiButton>
      </template>
    </UiPageHeader>

    <!-- ── Indicadores ─────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <UiStatCard
        label="Tesis activas"
        :value="128"
        icon="book-open"
        tone="primary"
        :delta="12"
        delta-label="vs. periodo anterior"
      />
      <UiStatCard
        label="En revisión"
        :value="34"
        icon="eye"
        tone="warning"
        :delta="-8"
        inverse
        delta-label="vs. periodo anterior"
      />
      <UiStatCard
        label="Defensas del mes"
        :value="17"
        icon="calendar-check"
        tone="accent"
        hint="3 programadas esta semana"
      />
      <UiStatCard
        label="Pendientes por atender"
        :value="6"
        icon="inbox"
        tone="danger"
        hint="2 vencen hoy"
      />
    </section>

    <UiTabs v-model="tab" :items="tabs" />

    <!-- ══════════════ COMPONENTES ══════════════ -->
    <template v-if="tab === 'componentes'">
      <section class="grid gap-5 lg:grid-cols-2">
        <UiCard title="Botones" description="Jerarquía de acciones" icon="zap">
          <div class="flex flex-col gap-4">
            <div class="flex flex-wrap items-center gap-2">
              <UiButton>Primario</UiButton>
              <UiButton variant="secondary">Secundario</UiButton>
              <UiButton variant="outline">Contorno</UiButton>
              <UiButton variant="soft">Suave</UiButton>
              <UiButton variant="ghost">Fantasma</UiButton>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <UiButton variant="danger" icon="trash">Eliminar</UiButton>
              <UiButton variant="danger-soft" icon="x-circle">Rechazar</UiButton>
              <UiButton variant="success" icon="check">Aprobar</UiButton>
              <UiButton variant="link" icon-right="arrow-up-right">Ver detalle</UiButton>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <UiButton size="xs">XS</UiButton>
              <UiButton size="sm" icon="send">Enviar</UiButton>
              <UiButton size="md" loading>Guardando</UiButton>
              <UiButton size="lg" icon="upload">Subir informe</UiButton>
              <UiButton disabled>Deshabilitado</UiButton>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <UiIconButton icon="pencil" label="Editar" variant="secondary" />
              <UiIconButton icon="eye" label="Ver" />
              <UiIconButton icon="trash" label="Eliminar" variant="danger" />
              <UiIconButton icon="check" label="Aprobar" variant="primary" rounded />
              <UiTooltip content="Las descripciones aparecen al pasar el cursor">
                <UiIconButton icon="help-circle" label="Ayuda" variant="soft" />
              </UiTooltip>
            </div>
          </div>
        </UiCard>

        <UiCard title="Estados de tesis" description="Insignias del flujo" icon="workflow">
          <div class="flex flex-col gap-4">
            <div class="flex flex-wrap gap-2">
              <UiStatusBadge v-for="key in clavesEstado" :key="key" :status="key" with-icon />
            </div>

            <div class="h-px bg-border-subtle" />

            <div class="flex flex-wrap items-center gap-2">
              <UiBadge tone="primary">Primario</UiBadge>
              <UiBadge tone="accent" dot>Acento</UiBadge>
              <UiBadge tone="success" icon="check">Éxito</UiBadge>
              <UiBadge tone="warning" dot>Alerta</UiBadge>
              <UiBadge tone="danger" icon="x">Error</UiBadge>
              <UiBadge tone="violet">Jurado</UiBadge>
              <UiBadge tone="outline">Archivada</UiBadge>
            </div>

            <div class="flex items-center gap-3">
              <UiAvatar name="María Fernanda Quispe" size="lg" status="online" />
              <UiAvatar name="Carlos Mamani" status="busy" />
              <UiAvatar name="Rosa Huamán" size="sm" />
              <UiAvatar name="Diego Ticona" size="xs" />
              <div class="flex -space-x-2">
                <UiAvatar name="Luis Ramírez" size="sm" ring />
                <UiAvatar name="Elena Chávez" size="sm" ring />
                <UiAvatar name="Pedro Quispe" size="sm" ring />
              </div>
            </div>
          </div>
        </UiCard>
      </section>

      <section class="grid gap-5 lg:grid-cols-3">
        <UiCard title="Avisos" icon="bell" class="lg:col-span-2">
          <div class="flex flex-col gap-3">
            <UiAlert tone="success" title="Tema aprobado">
              La resolución 0142-2026 fue generada y notificada al estudiante.
            </UiAlert>
            <UiAlert tone="warning" title="Plazo próximo a vencer" dismissible>
              El informe parcial del expediente EXP-2026-0131 vence el 30 de octubre.
            </UiAlert>
            <UiAlert tone="danger" title="Observaciones pendientes">
              Debes levantar 3 observaciones antes de solicitar la designación de jurado.
              <template #actions>
                <UiButton size="xs" variant="danger">Ver observaciones</UiButton>
                <UiButton size="xs" variant="ghost">Posponer</UiButton>
              </template>
            </UiAlert>
          </div>
        </UiCard>

        <UiCard title="Notificaciones" icon="send">
          <div class="flex flex-col gap-2">
            <UiButton variant="secondary" block icon="check-circle" @click="notify('success')">
              Éxito
            </UiButton>
            <UiButton variant="secondary" block icon="alert-circle" @click="notify('error')">
              Error con acción
            </UiButton>
            <UiButton variant="secondary" block icon="alert-triangle" @click="notify('warning')">
              Advertencia
            </UiButton>
            <UiButton variant="secondary" block icon="info" @click="notify('info')">
              Informativa
            </UiButton>
          </div>

          <template #footer>
            <UiButton variant="ghost" size="sm" icon="panel-left" @click="cajonAbierto = true">
              Abrir panel lateral
            </UiButton>
            <UiButton variant="ghost" size="sm" icon="trash" @click="confirmacionAbierta = true">
              Confirmación
            </UiButton>
          </template>
        </UiCard>
      </section>

      <section class="grid gap-5 lg:grid-cols-3">
        <UiCard title="Carga" icon="refresh-cw">
          <div class="flex flex-col gap-4">
            <UiProgress label="Avance general" :value="68" show-value tone="accent" />
            <UiProgress label="Documentación" :value="40" show-value tone="warning" size="md" />
            <UiProgress label="Observaciones levantadas" :value="100" show-value tone="success" />
            <div class="flex flex-col gap-2 pt-1">
              <UiSkeleton variant="text" :lines="3" />
              <div class="flex items-center gap-3">
                <UiSkeleton variant="circle" width="38px" height="38px" />
                <UiSkeleton height="38px" />
              </div>
            </div>
          </div>
        </UiCard>

        <UiCard title="Sin resultados" icon="inbox" padding="none">
          <UiEmptyState
            icon="search"
            title="No encontramos tesis"
            description="Prueba con otro código de expediente, nombre de tesista o cambia los filtros."
          >
            <UiButton size="sm" variant="secondary" icon="refresh-cw">Limpiar filtros</UiButton>
          </UiEmptyState>
        </UiCard>

        <UiCard title="Menú contextual" icon="more-horizontal">
          <div class="flex flex-col items-start gap-3">
            <UiDropdown :items="menuFila" align="start" @select="(i) => toast.info(i.label ?? '')">
              <template #trigger>
                <UiButton variant="secondary" icon-right="chevron-down">Acciones</UiButton>
              </template>
            </UiDropdown>

            <UiDropdown
              :items="[
                { header: 'Filtrar por estado' },
                { label: 'Todas', active: true },
                { label: 'En desarrollo' },
                { label: 'Con jurado' },
                { label: 'Defendidas' },
              ]"
              align="start"
            >
              <template #trigger>
                <UiButton variant="outline" icon="filter" icon-right="chevron-down">
                  Estado
                </UiButton>
              </template>
            </UiDropdown>
          </div>
        </UiCard>
      </section>
    </template>

    <!-- ══════════════ FORMULARIOS ══════════════ -->
    <template v-else-if="tab === 'formularios'">
      <section class="grid gap-5 lg:grid-cols-2">
        <UiCard title="Registro de tesis" description="Datos generales de la propuesta" icon="file-text">
          <div class="flex flex-col gap-4">
            <UiInput
              v-model="form.titulo"
              label="Título de la tesis"
              placeholder="Escribe el título completo"
              :maxlength="180"
              counter
              required
              hint="Debe reflejar variable, población y contexto."
            />

            <UiSelect
              v-model="form.linea"
              label="Línea de investigación"
              :options="lineas"
              icon="book-open"
              required
            />

            <UiTextarea
              v-model="form.resumen"
              label="Resumen"
              placeholder="Describe brevemente el problema, el objetivo y la metodología…"
              :maxlength="500"
              :rows="4"
              hint="Máximo 500 caracteres."
            />

            <UiInput
              label="Palabras clave"
              placeholder="microservicios, gestión académica, escalabilidad"
              icon="tag"
              model-value=""
            />

            <div class="grid gap-4 sm:grid-cols-2">
              <UiInput label="Fecha de inicio" type="date" model-value="2026-08-02" />
              <UiInput
                label="Fecha estimada de término"
                type="date"
                model-value="2026-12-20"
                error="Debe ser posterior al cierre del periodo académico."
              />
            </div>
          </div>

          <template #footer>
            <UiButton variant="ghost">Cancelar</UiButton>
            <UiButton class="ml-auto" variant="secondary" icon="save">Guardar borrador</UiButton>
            <UiButton icon="send">Enviar propuesta</UiButton>
          </template>
        </UiCard>

        <div class="flex flex-col gap-5">
          <UiCard title="Modalidad de titulación" icon="award">
            <UiRadioGroup v-model="form.modalidad" :options="modalidades" variant="cards" />
          </UiCard>

          <UiCard title="Opciones" icon="settings">
            <div class="flex flex-col gap-3.5">
              <UiCheckbox
                v-model="form.coautor"
                label="Registrar coautor"
                hint="Habilita el formulario de un segundo tesista."
              />
              <UiCheckbox label="Acepto el reglamento de investigación" />
              <UiCheckbox label="Opción deshabilitada" disabled />
              <div class="h-px bg-border-subtle" />
              <UiSwitch
                v-model="form.notificar"
                label="Notificaciones por correo"
                hint="Recibe avisos de cambios de estado y vencimientos."
              />
              <UiSwitch label="Recordatorios semanales" size="sm" />
            </div>
          </UiCard>

          <UiCard title="Informe final" icon="upload">
            <UiFileDrop
              v-model="archivos"
              accept=".pdf,.docx"
              multiple
              :max-size-mb="25"
              hint="Adjunta el informe y los anexos en un solo envío."
              @reject="(reason) => toast.error(reason)"
            />
          </UiCard>
        </div>
      </section>
    </template>

    <!-- ══════════════ FLUJO Y SEGUIMIENTO ══════════════ -->
    <template v-else-if="tab === 'flujo'">
      <section class="grid gap-5 lg:grid-cols-2">
        <UiCard title="Gráfica de columnas" description="Expedientes por etapa (en móvil se dibuja en horizontal)" icon="bar-chart">
          <UiBarChart :items="chartFunnel" label="Expedientes por etapa" orientation="vertical" value-label="Expedientes" />
        </UiCard>
        <UiCard title="Gráfica de dona" description="Partes de un todo, con leyenda que hace de tabla" icon="bar-chart">
          <UiDonutChart :items="chartStates" label="Tareas por estado" center-label="Tareas" />
        </UiCard>
        <UiCard class="lg:col-span-2" title="Barras horizontales con referencia" description="Nota final por tesis frente al mínimo para aprobar" icon="bar-chart">
          <UiBarChart :items="chartScores" label="Nota final por tesis" value-label="Nota" :max="100" :reference="{ value: 51, label: 'Mínimo para aprobar' }" />
        </UiCard>
      </section>

      <UiCard title="Flujo de la tesis" description="EXP-2026-0188 · estado actual: Defensa" icon="workflow">
        <div class="overflow-x-auto pb-2">
          <div class="min-w-[44rem]">
            <UiStepper :steps="steps" :current="5" />
          </div>
        </div>
      </UiCard>

      <section class="flex flex-col gap-5">
        <UiCard
          title="Listado de tesis"
          description="Filtra por estado, asesor, carrera o periodo"
          icon="book-open"
          padding="none"
        >
          <template #actions>
            <UiIconButton icon="refresh-cw" label="Recargar" size="sm" @click="cargandoDemo" />
            <UiIconButton icon="download" label="Exportar" size="sm" />
          </template>

          <div class="px-5 pt-4 pb-1">
            <div class="flex flex-wrap items-center gap-2">
              <UiBadge tone="accent" dot>Periodo 2026-II</UiBadge>
              <UiBadge tone="neutral" icon="user-check">Dr. Luis Ramírez</UiBadge>
              <UiButton size="xs" variant="ghost" icon="x">Limpiar</UiButton>
            </div>
          </div>

          <div class="p-5">
            <UiTable
              v-model:sort="sort"
              v-model:selected="selected"
              :columns="columns"
              :rows="paged"
              :loading="cargandoTabla"
              empty-title="Sin tesis registradas"
              selectable
              fixed
              min-width="62rem"
            >
              <template #cell-codigo="{ value }">
                <span class="font-mono text-[12px] font-medium whitespace-nowrap text-text-muted">
                  {{ value }}
                </span>
              </template>

              <template #cell-titulo="{ row }">
                <div class="min-w-0">
                  <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">
                    {{ row.titulo }}
                  </p>
                  <p class="mt-0.5 truncate text-[11.5px] text-text-subtle md:hidden">
                    {{ row.estudiante }}
                  </p>
                </div>
              </template>

              <template #cell-estudiante="{ row }">
                <div class="flex items-center gap-2">
                  <UiAvatar :name="row.estudiante" size="xs" />
                  <span class="truncate text-[12.5px]">{{ row.estudiante }}</span>
                </div>
              </template>

              <template #cell-estado="{ row }">
                <UiStatusBadge :status="row.estado" size="sm" />
              </template>

              <template #cell-avance="{ row }">
                <div class="flex items-center justify-end gap-2">
                  <div class="w-16">
                    <UiProgress :value="row.avance" size="xs" />
                  </div>
                  <span class="w-9 text-right text-[12px] font-semibold tabular-nums">
                    {{ row.avance }}%
                  </span>
                </div>
              </template>

              <template #cell-actualizado="{ value }">
                <span class="text-[12px] text-text-muted">{{ formatDate(value) }}</span>
              </template>

              <template #actions>
                <UiDropdown :items="menuFila" @select="(i) => toast.info(i.label ?? '')">
                  <template #trigger>
                    <UiIconButton icon="more-horizontal" label="Más acciones" size="sm" />
                  </template>
                </UiDropdown>
              </template>

              <template #footer>
                <UiPagination v-model="page" :total="128" :per-page="5" />
              </template>
            </UiTable>
          </div>
        </UiCard>

        <div class="grid gap-5 lg:grid-cols-2">
          <UiCard title="Historial del expediente" description="Cambios de estado y observaciones" icon="history">
            <UiTimeline :items="historial" relative />
          </UiCard>

          <UiCard title="Datos del expediente" icon="clipboard-list">
            <UiDescriptionList :items="detalle" :columns="2">
              <template #palabras>
                <div class="flex flex-wrap gap-1.5">
                  <UiBadge tone="neutral" size="sm">microservicios</UiBadge>
                  <UiBadge tone="neutral" size="sm">gestión académica</UiBadge>
                  <UiBadge tone="neutral" size="sm">escalabilidad</UiBadge>
                </div>
              </template>
            </UiDescriptionList>
          </UiCard>
        </div>
      </section>
    </template>

    <!-- ══════════════ TOKENS ══════════════ -->
    <template v-else>
      <section class="grid gap-5 lg:grid-cols-2">
        <UiCard title="Paleta institucional" description="Extraída de los logos de la escuela" icon="sparkles">
          <div class="flex flex-col gap-5">
            <div v-for="color in palette" :key="color.name">
              <div class="mb-2 flex items-baseline justify-between">
                <p class="text-[13px] font-semibold text-text">{{ color.label }}</p>
                <code class="font-mono text-[11.5px] text-text-subtle">{{ color.hex }}</code>
              </div>
              <div class="grid grid-cols-11 gap-1">
                <div
                  v-for="shade in shades"
                  :key="shade"
                  class="h-9 rounded-md ring-1 ring-black/5 ring-inset first:rounded-l-lg last:rounded-r-lg"
                  :style="{ backgroundColor: `var(--color-${color.name}-${shade})` }"
                  :title="`${color.name}-${shade}`"
                />
              </div>
            </div>
          </div>
        </UiCard>

        <div class="flex flex-col gap-5">
          <UiCard title="Superficies" description="Se adaptan al modo claro y oscuro" icon="layout-dashboard">
            <div class="grid grid-cols-2 gap-3">
              <div
                v-for="s in surfaces"
                :key="s.token"
                class="flex h-20 flex-col justify-end rounded-xl border border-border p-3"
                :style="{ backgroundColor: `var(--${s.token})` }"
              >
                <p class="text-[12.5px] font-semibold text-text">{{ s.label }}</p>
                <code class="font-mono text-[10.5px] text-text-subtle">--{{ s.token }}</code>
              </div>
            </div>
          </UiCard>

          <UiCard title="Tipografía" icon="file-text">
            <div class="flex flex-col gap-3">
              <p class="font-display text-3xl font-extrabold tracking-tight text-text">
                Plus Jakarta Sans
              </p>
              <p class="text-[15px] leading-relaxed text-text-muted">
                Inter para texto corrido: resúmenes, observaciones del asesor y actas de
                defensa mantienen una lectura cómoda en ambos temas.
              </p>
              <code class="rounded-lg bg-surface-inset px-3 py-2 font-mono text-[12px] text-text-muted">
                EXP-2026-0188 · 14/11/2026 · 10:00
              </code>
            </div>
          </UiCard>

          <UiCard title="Elevación" icon="copy">
            <div class="grid grid-cols-4 gap-3">
              <div
                v-for="s in elevations"
                :key="s.label"
                class="grid h-16 place-items-center rounded-xl border border-border bg-surface text-[10.5px] text-text-subtle"
                :class="s.class"
              >
                {{ s.label }}
              </div>
            </div>
          </UiCard>
        </div>
      </section>
    </template>

    <!-- ── Superposiciones ─────────────────────────────── -->
    <UiModal
      v-model:open="modalAbierto"
      title="Registrar nueva tesis"
      description="Completa los datos mínimos para generar el expediente."
      icon="plus"
      size="md"
    >
      <div class="flex flex-col gap-4">
        <UiInput label="Título" placeholder="Título de la investigación" required model-value="" />
        <UiSelect label="Línea de investigación" :options="lineas" required />
        <UiInput label="Tesista" placeholder="Apellidos y nombres" icon="user" model-value="" />
        <UiAlert tone="info">
          Al registrar la tesis se notificará a coordinación para la asignación del asesor.
        </UiAlert>
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="modalAbierto = false">Cancelar</UiButton>
        <UiButton
          icon="check"
          @click="
            modalAbierto = false;
            toast.success('Expediente creado', { description: 'EXP-2026-0192 generado.' })
          "
        >
          Registrar
        </UiButton>
      </template>
    </UiModal>

    <UiModal
      v-model:open="confirmacionAbierta"
      title="¿Archivar el expediente?"
      description="El expediente EXP-2026-0131 dejará de aparecer en las bandejas activas. Esta acción queda registrada en la bitácora de auditoría."
      icon="archive"
      tone="danger"
      size="sm"
      centered
    >
      <template #footer>
        <UiButton variant="secondary" block @click="confirmacionAbierta = false">Cancelar</UiButton>
        <UiButton
          variant="danger"
          block
          icon="archive"
          @click="
            confirmacionAbierta = false;
            toast.warning('Expediente archivado')
          "
        >
          Archivar
        </UiButton>
      </template>
    </UiModal>

    <UiDrawer
      v-model:open="cajonAbierto"
      title="Observaciones del asesor"
      description="EXP-2026-0131 · Lucía Pamela Condori"
      icon="message-square"
      size="md"
    >
      <div class="flex flex-col gap-4">
        <UiAlert tone="warning" title="3 observaciones abiertas">
          Levántalas antes del 30 de octubre para continuar con el flujo.
        </UiAlert>

        <UiTimeline
          :items="historial.slice(2, 5)"
          with-avatars
          relative
          compact
        />

        <UiTextarea
          label="Nueva respuesta"
          placeholder="Describe cómo levantaste la observación…"
          :rows="3"
          model-value=""
        />
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="cajonAbierto = false">Cerrar</UiButton>
        <UiButton class="ml-auto" icon="send">Responder</UiButton>
      </template>
    </UiDrawer>
  </div>
</template>
