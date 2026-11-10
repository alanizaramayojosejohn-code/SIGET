<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api, apiErrorMessage } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { lineasDemo, periodosDemo, type LineaApi, type PeriodoApi } from '@/lib/catalogos'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiCheckbox,
  UiEmptyState,
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiSkeleton,
  UiSwitch,
  UiTooltip,
  formatDate,
  useToast,
} from '@/ui'

const toast = useToast()

const lineas = ref<LineaApi[]>([])
const periodos = ref<PeriodoApi[]>([])
const cargando = ref(true)
const errorCarga = ref('')

async function cargar() {
  cargando.value = true
  errorCarga.value = ''
  try {
    if (backendEnabled) {
      const [l, p] = await Promise.all([
        api.get<LineaApi[]>('/catalogs/lines').then((r) => r.data),
        api.get<PeriodoApi[]>('/catalogs/periods').then((r) => r.data),
      ])
      lineas.value = l
      periodos.value = p
    } else {
      lineas.value = lineasDemo.map((l) => ({ ...l }))
      periodos.value = periodosDemo.map((p) => ({ ...p }))
    }
  } catch (error) {
    errorCarga.value = apiErrorMessage(error, 'No pudimos cargar los catálogos.')
  } finally {
    cargando.value = false
  }
}

onMounted(cargar)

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
  lineaNombre.value = l.name
  lineaModal.value = true
}

async function guardarLinea() {
  if (!nombreValido.value || guardandoLinea.value) return
  const name = String(lineaNombre.value).trim().replace(/\s+/g, ' ')
  guardandoLinea.value = true
  try {
    if (lineaEditando.value) {
      const actual = lineaEditando.value
      const data = backendEnabled ? (await api.patch<LineaApi>(`/catalogs/lines/${actual.id}`, { name })).data : { ...actual, name }
      Object.assign(actual, data)
      toast.success('Línea actualizada', {
        description: actual.theses ? `También se renombró en ${actual.theses} tesis.` : name,
        icon: 'check-circle',
      })
    } else {
      const data = backendEnabled
        ? (await api.post<LineaApi>('/catalogs/lines', { name })).data
        : { id: `l-${Date.now()}`, name, active: true, theses: 0 }
      lineas.value = [...lineas.value, data].sort((a, b) => a.name.localeCompare(b.name))
      toast.success('Línea creada', { description: name, icon: 'check-circle' })
    }
    lineaModal.value = false
  } catch (error) {
    toast.error('No se pudo guardar', { description: apiErrorMessage(error) })
  } finally {
    guardandoLinea.value = false
  }
}

async function alternarLinea(l: LineaApi, active: boolean) {
  const antes = l.active
  l.active = active
  try {
    if (backendEnabled) await api.patch(`/catalogs/lines/${l.id}`, { active })
  } catch (error) {
    l.active = antes
    toast.error('No se pudo actualizar', { description: apiErrorMessage(error) })
  }
}

async function borrarLinea(l: LineaApi) {
  try {
    if (backendEnabled) await api.delete(`/catalogs/lines/${l.id}`)
    lineas.value = lineas.value.filter((x) => x.id !== l.id)
    toast.warning('Línea eliminada', { description: l.name, icon: 'trash' })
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
  codigo.value = p.code
  inicio.value = p.startsOn
  fin.value = p.endsOn
  vigente.value = p.current
  periodoModal.value = true
}

function marcarVigenteLocal(id: string) {
  for (const p of periodos.value) p.current = p.id === id
}

async function guardarPeriodo() {
  if (!periodoValido.value || guardandoPeriodo.value) return
  guardandoPeriodo.value = true
  const body = { startsOn: String(inicio.value), endsOn: String(fin.value), current: vigente.value }
  try {
    if (periodoEditando.value) {
      const p = periodoEditando.value
      const data = backendEnabled ? (await api.patch<PeriodoApi>(`/catalogs/periods/${p.id}`, body)).data : { ...p, ...body }
      Object.assign(p, data)
      if (data.current) marcarVigenteLocal(p.id)
      toast.success('Periodo actualizado', { description: p.code, icon: 'check-circle' })
    } else {
      const code = String(codigo.value).trim()
      const data = backendEnabled
        ? (await api.post<PeriodoApi>('/catalogs/periods', { code, ...body })).data
        : { id: `p-${Date.now()}`, code, ...body }
      periodos.value = [data, ...periodos.value].sort((a, b) => b.startsOn.localeCompare(a.startsOn))
      if (data.current) marcarVigenteLocal(data.id)
      toast.success('Periodo creado', { description: code, icon: 'check-circle' })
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
    if (backendEnabled) await api.patch(`/catalogs/periods/${p.id}`, { current: true })
    marcarVigenteLocal(p.id)
    toast.success('Periodo vigente', { description: p.code, icon: 'calendar-check' })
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

    <div class="grid items-start gap-5 lg:grid-cols-2">
      <!-- ── Líneas ─────────────────────────────────────── -->
      <UiCard title="Líneas de investigación" description="Una línea con tesis no se borra: se desactiva." icon="tag">
        <template #actions>
          <UiButton size="sm" icon="plus" @click="nuevaLinea">Nueva</UiButton>
        </template>
        <div v-if="cargando" class="flex flex-col gap-2">
          <UiSkeleton v-for="n in 4" :key="n" class="h-12 rounded-xl" />
        </div>
        <ul v-else-if="lineas.length" class="divide-y divide-border-subtle">
          <li v-for="l in lineas" :key="l.id" class="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
            <div class="min-w-0 flex-1">
              <p :class="['truncate text-[13.5px] font-medium', l.active ? 'text-text' : 'text-text-subtle line-through']">
                {{ l.name }}
              </p>
              <p class="text-[12px] text-text-subtle">{{ l.theses }} tesis</p>
            </div>
            <UiTooltip :content="l.active ? 'Activa' : 'Inactiva'">
              <UiSwitch :model-value="l.active" size="sm" @update:model-value="(v: boolean) => alternarLinea(l, v)" />
            </UiTooltip>
            <UiIconButton icon="pencil" label="Renombrar" size="sm" @click="editarLinea(l)" />
            <UiIconButton
              icon="trash"
              label="Eliminar"
              size="sm"
              :disabled="l.theses > 0"
              :title="l.theses > 0 ? 'Tiene tesis: desactívala' : undefined"
              @click="borrarLinea(l)"
            />
          </li>
        </ul>
        <UiEmptyState v-else icon="tag" title="Sin líneas registradas" description="Crea la primera para ofrecerla al registrar tesis." />
      </UiCard>

      <!-- ── Periodos ───────────────────────────────────── -->
      <UiCard title="Periodos académicos" description="El vigente se propone por defecto en las tesis nuevas." icon="calendar">
        <template #actions>
          <UiButton size="sm" icon="plus" @click="nuevoPeriodo">Nuevo</UiButton>
        </template>
        <div v-if="cargando" class="flex flex-col gap-2">
          <UiSkeleton v-for="n in 3" :key="n" class="h-12 rounded-xl" />
        </div>
        <ul v-else-if="periodos.length" class="divide-y divide-border-subtle">
          <li v-for="p in periodos" :key="p.id" class="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
            <div class="min-w-0 flex-1">
              <p class="flex items-center gap-2 text-[13.5px] font-medium text-text">
                {{ p.code }}
                <UiBadge v-if="p.current" tone="success" size="sm" icon="check-circle">Vigente</UiBadge>
              </p>
              <p class="text-[12px] text-text-subtle">
                {{ formatDate(`${p.startsOn}T12:00:00`) }} — {{ formatDate(`${p.endsOn}T12:00:00`) }}
              </p>
            </div>
            <UiButton v-if="!p.current" size="xs" variant="secondary" @click="hacerVigente(p)">Hacer vigente</UiButton>
            <UiIconButton icon="pencil" label="Editar fechas" size="sm" @click="editarPeriodo(p)" />
          </li>
        </ul>
        <UiEmptyState v-else icon="calendar" title="Sin periodos registrados" />
      </UiCard>
    </div>

    <UiModal
      v-model:open="lineaModal"
      :title="lineaEditando ? 'Renombrar línea' : 'Nueva línea de investigación'"
      :description="lineaEditando?.theses ? `Se renombrará también en sus ${lineaEditando.theses} tesis.` : undefined"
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
      :title="periodoEditando ? `Periodo ${periodoEditando.code}` : 'Nuevo periodo académico'"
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
