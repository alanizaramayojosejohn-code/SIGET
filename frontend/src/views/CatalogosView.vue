<script setup lang="ts">
import { computed, ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { useCatalogos } from '@/composables/useCatalogos'
import type { LineaApi, PeriodoApi } from '@/models/catalogo.model'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCheckbox,
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiTable,
  UiSwitch,
  UiTooltip,
  formatDate,
  useToast,
  type TableColumn,
} from '@/ui'

const toast = useToast()

const colLineas: TableColumn[] = [
  { key: 'nombre', label: 'Línea' },
  { key: 'tesis', label: 'Tesis', width: '7rem' },
  { key: 'activo', label: 'Estado', width: '10rem' },
  { key: 'actions', label: '', width: '6.5rem', align: 'right' },
]
const colPeriodos: TableColumn[] = [
  { key: 'codigo', label: 'Periodo', width: '10rem' },
  { key: 'fechas', label: 'Fechas' },
  { key: 'vigente', label: 'Vigencia', width: '9rem' },
  { key: 'actions', label: '', width: '6.5rem', align: 'right' },
]

const {
  lineas,
  periodos,
  cargando,
  errorCarga,
  cargar,
  crearLinea,
  actualizarLinea,
  eliminarLinea,
  crearPeriodo,
  actualizarPeriodo,
} = useCatalogos()

// ── Líneas ───────────────────────────────────────────────────

const lineaModal = ref(false)
const lineaEditando = ref<LineaApi | null>(null)
const lineaNombre = ref<string | number | null>('')
const guardandoLinea = ref(false)
const nombreValido = computed(() => String(lineaNombre.value ?? '').trim().length >= 2)

function nuevaLinea() {
  lineaEditando.value = null
  lineaNombre.value = ''
  lineaModal.value = true
}

function editarLinea(l: LineaApi) {
  lineaEditando.value = l
  lineaNombre.value = l.nombre
  lineaModal.value = true
}

async function guardarLinea() {
  if (!nombreValido.value || guardandoLinea.value) return
  const nombre = String(lineaNombre.value).trim().replace(/\s+/g, ' ')
  guardandoLinea.value = true
  try {
    if (lineaEditando.value) {
      const actual = lineaEditando.value
      const data = await actualizarLinea(actual.id, { nombre })
      Object.assign(actual, data)
      lineas.value = [...lineas.value].sort((a, b) => a.nombre.localeCompare(b.nombre))
      toast.success('Línea actualizada', {
        description: actual.tesis ? `También se renombró en ${actual.tesis} tesis.` : nombre,
        icon: 'check-circle',
      })
    } else {
      const data = await crearLinea(nombre)
      lineas.value = [...lineas.value, data].sort((a, b) => a.nombre.localeCompare(b.nombre))
      toast.success('Línea creada', { description: nombre, icon: 'check-circle' })
    }
    lineaModal.value = false
  } catch (error) {
    toast.error('No se pudo guardar', { description: apiErrorMessage(error) })
  } finally {
    guardandoLinea.value = false
  }
}

async function alternarLinea(l: LineaApi, activo: boolean) {
  const antes = l.activo
  l.activo = activo
  try {
    await actualizarLinea(l.id, { activo })
  } catch (error) {
    l.activo = antes
    toast.error('No se pudo actualizar', { description: apiErrorMessage(error) })
  }
}

async function borrarLinea(l: LineaApi) {
  try {
    await eliminarLinea(l.id)
    lineas.value = lineas.value.filter((x) => x.id !== l.id)
    toast.warning('Línea eliminada', { description: l.nombre, icon: 'trash' })
  } catch (error) {
    toast.error('No se pudo eliminar', { description: apiErrorMessage(error) })
  }
}

// ── Periodos ─────────────────────────────────────────────────

const periodoModal = ref(false)
const periodoEditando = ref<PeriodoApi | null>(null)
const codigo = ref<string | number | null>('')
const inicio = ref<string | number | null>('')
const fin = ref<string | number | null>('')
const vigente = ref(false)
const guardandoPeriodo = ref(false)

const errorCodigo = computed(() =>
  periodoEditando.value || !codigo.value || /^\d{4}-(I|II)$/.test(String(codigo.value).trim()) ? '' : 'Formato AAAA-I o AAAA-II',
)
const errorFechas = computed(() => (inicio.value && fin.value && String(fin.value) <= String(inicio.value) ? 'Debe ser posterior al inicio' : ''))
const periodoValido = computed(
  () => (!!periodoEditando.value || (!!codigo.value && !errorCodigo.value)) && !!inicio.value && !!fin.value && !errorFechas.value,
)

function nuevoPeriodo() {
  periodoEditando.value = null
  const ahora = new Date()
  const segundo = ahora.getMonth() >= 6
  codigo.value = `${ahora.getFullYear() + (segundo ? 1 : 0)}-${segundo ? 'I' : 'II'}`
  inicio.value = ''
  fin.value = ''
  vigente.value = false
  periodoModal.value = true
}

function editarPeriodo(p: PeriodoApi) {
  periodoEditando.value = p
  codigo.value = p.codigo
  inicio.value = p.iniciaEn
  fin.value = p.terminaEn
  vigente.value = p.vigente
  periodoModal.value = true
}

function marcarVigenteLocal(id: string) {
  for (const p of periodos.value) p.vigente = p.id === id
}

async function guardarPeriodo() {
  if (!periodoValido.value || guardandoPeriodo.value) return
  guardandoPeriodo.value = true
  const body = { iniciaEn: String(inicio.value), terminaEn: String(fin.value), vigente: vigente.value }
  try {
    if (periodoEditando.value) {
      const p = periodoEditando.value
      const data = await actualizarPeriodo(p.id, body)
      Object.assign(p, data)
      periodos.value = [...periodos.value].sort((a, b) => b.iniciaEn.localeCompare(a.iniciaEn))
      if (data.vigente) marcarVigenteLocal(p.id)
      toast.success('Periodo actualizado', { description: p.codigo, icon: 'check-circle' })
    } else {
      const codigoNuevo = String(codigo.value).trim()
      const data = await crearPeriodo({ codigo: codigoNuevo, ...body })
      periodos.value = [data, ...periodos.value].sort((a, b) => b.iniciaEn.localeCompare(a.iniciaEn))
      if (data.vigente) marcarVigenteLocal(data.id)
      toast.success('Periodo creado', { description: codigoNuevo, icon: 'check-circle' })
    }
    periodoModal.value = false
  } catch (error) {
    toast.error('No se pudo guardar', { description: apiErrorMessage(error) })
  } finally {
    guardandoPeriodo.value = false
  }
}

async function hacerVigente(p: PeriodoApi) {
  try {
    await actualizarPeriodo(p.id, { vigente: true })
    marcarVigenteLocal(p.id)
    toast.success('Periodo vigente', { description: p.codigo, icon: 'calendar-check' })
  } catch (error) {
    toast.error('No se pudo actualizar', { description: apiErrorMessage(error) })
  }
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Catálogos"
      description="Líneas de investigación y periodos académicos que se ofrecen al registrar tesis."
      icon="tag"
    />

    <UiAlert v-if="errorCarga" tone="danger" icon="alert-triangle" title="Error de carga">
      {{ errorCarga }}
      <button type="button" class="ml-1 font-medium underline" @click="cargar">Reintentar</button>
    </UiAlert>

    <!-- ── Líneas ─────────────────────────────────────── -->
    <section class="flex flex-col gap-3">
      <div class="flex items-end justify-between gap-3">
        <div>
          <h2 class="text-[15px] font-semibold text-text">Líneas de investigación</h2>
          <p class="text-[12.5px] text-text-muted">Una línea con tesis no se borra: se desactiva.</p>
        </div>
        <UiButton size="sm" icon="plus" @click="nuevaLinea">Nueva</UiButton>
      </div>
      <UiTable
        :columns="colLineas"
        :rows="lineas"
        :loading="cargando"
        fixed
        min-width="38rem"
        empty-icon="tag"
        empty-title="Sin líneas registradas"
        empty-description="Crea la primera para ofrecerla al registrar tesis."
      >
        <template #cell-nombre="{ row }">
          <p :class="['truncate text-[13px] font-medium', row.activo ? 'text-text' : 'text-text-subtle line-through']">
            {{ row.nombre }}
          </p>
        </template>
        <template #cell-tesis="{ row }">
          <span class="text-[12.5px] tabular-nums text-text-muted">{{ row.tesis }}</span>
        </template>
        <template #cell-activo="{ row }">
          <div class="flex items-center gap-2">
            <UiSwitch :model-value="row.activo" size="sm" @update:model-value="(v: boolean) => alternarLinea(row, v)" />
            <span class="text-[12px] text-text-muted">{{ row.activo ? 'Activa' : 'Inactiva' }}</span>
          </div>
        </template>
        <template #cell-actions="{ row }">
          <div class="flex items-center justify-end gap-1">
            <UiTooltip content="Renombrar">
              <UiIconButton icon="pencil" label="Renombrar" size="sm" @click="editarLinea(row)" />
            </UiTooltip>
            <UiTooltip :content="row.tesis > 0 ? 'Tiene tesis: desactívala' : 'Eliminar'">
              <UiIconButton icon="trash" label="Eliminar" size="sm" :disabled="row.tesis > 0" @click="borrarLinea(row)" />
            </UiTooltip>
          </div>
        </template>
      </UiTable>
    </section>

    <!-- ── Periodos ───────────────────────────────────── -->
    <section class="flex flex-col gap-3">
      <div class="flex items-end justify-between gap-3">
        <div>
          <h2 class="text-[15px] font-semibold text-text">Periodos académicos</h2>
          <p class="text-[12.5px] text-text-muted">El vigente se propone por defecto en las tesis nuevas.</p>
        </div>
        <UiButton size="sm" icon="plus" @click="nuevoPeriodo">Nuevo</UiButton>
      </div>
      <UiTable
        :columns="colPeriodos"
        :rows="periodos"
        :loading="cargando"
        fixed
        min-width="38rem"
        empty-icon="calendar"
        empty-title="Sin periodos registrados"
        empty-description="Crea el primer periodo académico."
      >
        <template #cell-codigo="{ row }">
          <span class="text-[13px] font-medium text-text">{{ row.codigo }}</span>
        </template>
        <template #cell-fechas="{ row }">
          <span class="text-[12.5px] text-text-muted">
            {{ formatDate(`${row.iniciaEn}T12:00:00`) }} — {{ formatDate(`${row.terminaEn}T12:00:00`) }}
          </span>
        </template>
        <template #cell-vigente="{ row }">
          <UiBadge v-if="row.vigente" tone="success" size="sm" icon="check-circle">Vigente</UiBadge>
          <span v-else class="text-[12px] text-text-subtle">—</span>
        </template>
        <template #cell-actions="{ row }">
          <div class="flex items-center justify-end gap-1">
            <UiTooltip v-if="!row.vigente" content="Hacer vigente">
              <UiIconButton icon="check-circle" label="Hacer vigente" size="sm" @click="hacerVigente(row)" />
            </UiTooltip>
            <UiTooltip content="Editar fechas">
              <UiIconButton icon="pencil" label="Editar fechas" size="sm" @click="editarPeriodo(row)" />
            </UiTooltip>
          </div>
        </template>
      </UiTable>
    </section>

    <UiModal
      v-model:open="lineaModal"
      :title="lineaEditando ? 'Renombrar línea' : 'Nueva línea de investigación'"
      :description="lineaEditando?.tesis ? `Se renombrará también en sus ${lineaEditando.tesis} tesis.` : undefined"
      icon="tag"
      size="sm"
    >
      <UiInput v-model="lineaNombre" label="Nombre" required :error="lineaNombre && !nombreValido ? 'Mínimo 2 caracteres' : undefined" />
      <template #footer>
        <UiButton variant="ghost" @click="lineaModal = false">Cancelar</UiButton>
        <UiButton icon="save" :disabled="!nombreValido" :loading="guardandoLinea" @click="guardarLinea">Guardar</UiButton>
      </template>
    </UiModal>

    <UiModal
      v-model:open="periodoModal"
      :title="periodoEditando ? `Periodo ${periodoEditando.codigo}` : 'Nuevo periodo académico'"
      icon="calendar"
      size="sm"
    >
      <div class="flex flex-col gap-4">
        <UiInput v-if="!periodoEditando" v-model="codigo" label="Código" placeholder="2027-I" :error="errorCodigo || undefined" required />
        <div class="grid gap-4 sm:grid-cols-2">
          <UiInput v-model="inicio" type="date" label="Inicio" required />
          <UiInput v-model="fin" type="date" label="Fin" :error="errorFechas || undefined" required />
        </div>
        <UiCheckbox v-model="vigente" label="Es el periodo vigente" />
      </div>
      <template #footer>
        <UiButton variant="ghost" @click="periodoModal = false">Cancelar</UiButton>
        <UiButton icon="save" :disabled="!periodoValido" :loading="guardandoPeriodo" @click="guardarPeriodo">Guardar</UiButton>
      </template>
    </UiModal>
  </div>
</template>
