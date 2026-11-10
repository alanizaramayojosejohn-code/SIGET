<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { agendaTipoMeta, rangoAgenda, type AgendaItemApi, type AgendaTipo } from '@/lib/agenda'
import type { TesisApiCompleta } from '@/lib/tesis-api'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiSelect,
  UiSkeleton,
  UiTabs,
  UiTextarea,
  formatRelative,
  useToast,
  type SelectOption,
  type TabItem,
} from '@/ui'

const auth = useAuthStore()
const toast = useToast()

const rol = computed(() => auth.user?.role ?? 'universitario')
const esAdmin = computed(() => rol.value === 'administrador')
const puedeCitar = computed(() => rol.value === 'docente' || rol.value === 'administrador')

// ── Datos ────────────────────────────────────────────────────

function enDias(dias: number, hora = 10, minuto = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  d.setHours(hora, minuto, 0, 0)
  return d.toISOString()
}

const yoDemo = { id: 'yo', name: auth.user?.name ?? 'Yo' }
const demo: AgendaItemApi[] = [
  { id: 'e1', kind: 'reunion', title: 'Reunión de seguimiento', detail: 'Revisar avance del capítulo III', startsAt: enDias(1, 10), location: 'Oficina de asesoría', thesis: { id: 't1', code: 'EXP-2026-0042', studentName: 'Diego Mamani Peralta' }, ref: { type: 'event', id: 'e1' }, createdBy: yoDemo },
  { id: 'k1', kind: 'entrega', title: 'Entrega: Comparativa de modelos', detail: 'Dr. Hernán Cáceres Loayza', startsAt: enDias(3, 23, 59), location: null, thesis: null, ref: { type: 'task', id: 'k1' } },
  { id: 'd1', kind: 'sustentacion', title: 'Sustentación EXP-2026-0188', detail: 'Mariana Huanca Torres', startsAt: enDias(4, 10), location: 'Auditorio A', thesis: { id: 't2', code: 'EXP-2026-0188', studentName: 'Mariana Huanca Torres' }, ref: { type: 'defense', id: 'd1' } },
  { id: 'h1', kind: 'hito', title: 'Cierre de informes finales', detail: 'Periodo 2026-II', startsAt: enDias(14, 23, 59), location: null, thesis: null, ref: { type: 'event', id: 'h1' }, createdBy: { id: 'coord', name: 'Coordinación' } },
  { id: 'e0', kind: 'reunion', title: 'Revisión del marco teórico', detail: '', startsAt: enDias(-5, 16), location: 'Aula virtual', thesis: { id: 't1', code: 'EXP-2026-0042', studentName: 'Diego Mamani Peralta' }, ref: { type: 'event', id: 'e0' }, createdBy: yoDemo },
]

const items = ref<AgendaItemApi[]>(backendEnabled ? [] : demo)
const cargando = ref(backendEnabled)
const errorCarga = ref('')

/** Tesis a las que puedo citar (docente: las que tutoro; administrador: todas). */
const tesisOpciones = ref<SelectOption[]>(
  backendEnabled
    ? []
    : [
        { value: 't1', label: 'EXP-2026-0042 · Diego Mamani Peralta' },
        { value: 't3', label: 'EXP-2026-0057 · Mariana Huanca Torres' },
      ],
)

async function cargar() {
  if (!backendEnabled) return
  cargando.value = true
  errorCarga.value = ''
  try {
    const [agenda, tesis] = await Promise.all([
      api.get<{ data: AgendaItemApi[] }>('/schedule', { params: rangoAgenda() }).then((r) => r.data.data),
      puedeCitar.value ? listarTodo<TesisApiCompleta>('/theses') : Promise.resolve([] as TesisApiCompleta[]),
    ])
    items.value = agenda
    tesisOpciones.value = tesis
      .filter((t) => esAdmin.value || t.tutors.some((x) => x.id === auth.user?.id))
      .map((t) => ({ value: t.id, label: `${t.code} · ${t.student.name}` }))
  } catch (error) {
    errorCarga.value = apiErrorMessage(error, 'No pudimos cargar tu agenda.')
  } finally {
    cargando.value = false
  }
}

onMounted(cargar)

// ── Filtros y agrupación por día ─────────────────────────────

const filtro = ref('proximos')
const tipo = ref<string | number | null>('')

const tabs = computed<TabItem[]>(() => [
  { value: 'proximos', label: 'Próximos', icon: 'calendar', count: items.value.filter((i) => !pasado(i)).length },
  { value: 'pasados', label: 'Pasados', icon: 'history' },
])

const tipoOpciones: SelectOption[] = [
  { value: '', label: 'Todos los tipos' },
  ...(Object.keys(agendaTipoMeta) as AgendaTipo[]).map((k) => ({ value: k, label: agendaTipoMeta[k].label })),
]

const pasado = (i: AgendaItemApi) => new Date(i.startsAt).getTime() < Date.now()

const visibles = computed(() => {
  const lista = items.value
    .filter((i) => (filtro.value === 'pasados' ? pasado(i) : !pasado(i)))
    .filter((i) => !tipo.value || i.kind === tipo.value)
  const orden = (a: AgendaItemApi, b: AgendaItemApi) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
  return filtro.value === 'pasados' ? lista.sort((a, b) => orden(b, a)) : lista.sort(orden)
})

const claveDia = (iso: string) => new Date(iso).toDateString()
const fmtDia = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
const fmtHora = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' })

const grupos = computed(() => {
  const mapa = new Map<string, { dia: string; at: string; items: AgendaItemApi[] }>()
  for (const i of visibles.value) {
    const k = claveDia(i.startsAt)
    const dia = fmtDia.format(new Date(i.startsAt))
    if (!mapa.has(k)) mapa.set(k, { dia: dia.charAt(0).toUpperCase() + dia.slice(1), at: i.startsAt, items: [] })
    mapa.get(k)!.items.push(i)
  }
  return [...mapa.values()]
})

/** Solo los eventos guardados se editan, y solo los propios (el administrador, todos). */
const editable = (i: AgendaItemApi) =>
  i.ref.type === 'event' && (esAdmin.value || i.createdBy?.id === (backendEnabled ? auth.user?.id : yoDemo.id))

// ── Alta y edición ───────────────────────────────────────────

const modalAbierto = ref(false)
const editando = ref<AgendaItemApi | null>(null)
const nuevoTipo = ref<string | number | null>('reunion')
const titulo = ref<string | number | null>('')
const detalle = ref('')
const fecha = ref<string | number | null>('')
const hora = ref<string | number | null>('')
const lugar = ref<string | number | null>('')
const tesisId = ref<string | number | null>(null)
const guardando = ref(false)

const dos = (n: number) => String(n).padStart(2, '0')
const fechaLocal = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`

function abrirNuevo(kind: 'reunion' | 'hito') {
  editando.value = null
  nuevoTipo.value = kind
  titulo.value = kind === 'reunion' ? 'Reunión de seguimiento' : ''
  detalle.value = ''
  const manana = new Date(Date.now() + 86_400_000)
  fecha.value = fechaLocal(manana)
  hora.value = kind === 'reunion' ? '10:00' : '23:59'
  lugar.value = ''
  tesisId.value = null
  modalAbierto.value = true
}

function abrirEdicion(i: AgendaItemApi) {
  editando.value = i
  nuevoTipo.value = i.kind
  titulo.value = i.title
  detalle.value = i.detail
  const at = new Date(i.startsAt)
  fecha.value = fechaLocal(at)
  hora.value = `${dos(at.getHours())}:${dos(at.getMinutes())}`
  lugar.value = i.location ?? ''
  tesisId.value = i.thesis?.id ?? null
  modalAbierto.value = true
}

const esReunion = computed(() => nuevoTipo.value === 'reunion')
const valido = computed(
  () =>
    String(titulo.value ?? '').trim().length >= 3 &&
    !!fecha.value &&
    !!hora.value &&
    (!esReunion.value || !!editando.value || !!tesisId.value),
)

async function guardar() {
  if (!valido.value || guardando.value) return
  const startsAt = new Date(`${fecha.value}T${hora.value}`).toISOString()
  const base = {
    title: String(titulo.value).trim(),
    detail: detalle.value.trim(),
    startsAt,
    ...(String(lugar.value ?? '').trim() ? { location: String(lugar.value).trim() } : {}),
  }
  guardando.value = true
  try {
    if (editando.value) {
      if (backendEnabled) await api.patch(`/events/${editando.value.id}`, base)
      else Object.assign(editando.value, { ...base, location: base.location ?? null })
      toast.success('Evento actualizado', { description: base.title, icon: 'check-circle' })
    } else {
      const body = { kind: nuevoTipo.value, ...base, ...(esReunion.value ? { thesisId: tesisId.value } : {}) }
      if (backendEnabled) {
        await api.post('/events', body)
      } else {
        const t = tesisOpciones.value.find((o) => o.value === tesisId.value)
        items.value.push({
          id: `n-${Date.now()}`,
          kind: nuevoTipo.value as AgendaTipo,
          title: base.title,
          detail: base.detail,
          startsAt,
          location: base.location ?? null,
          thesis: t ? { id: String(t.value), code: t.label.split(' · ')[0], studentName: t.label.split(' · ')[1] } : null,
          ref: { type: 'event', id: `n-${Date.now()}` },
          createdBy: yoDemo,
        })
      }
      toast.success(esReunion.value ? 'Reunión agendada' : 'Hito creado', { description: base.title, icon: 'calendar-check' })
    }
    modalAbierto.value = false
    await cargar()
  } catch (error) {
    toast.error('No se pudo guardar', { description: apiErrorMessage(error) })
  } finally {
    guardando.value = false
  }
}

// ── Baja ─────────────────────────────────────────────────────

const borrando = ref<AgendaItemApi | null>(null)
const borrarAbierto = computed({
  get: () => borrando.value !== null,
  set: (v) => {
    if (!v) borrando.value = null
  },
})
const eliminando = ref(false)

async function confirmarBorrado() {
  const i = borrando.value
  if (!i) return
  eliminando.value = true
  try {
    if (backendEnabled) await api.delete(`/events/${i.id}`)
    items.value = items.value.filter((x) => x !== i)
    toast.warning('Evento eliminado', { description: i.title, icon: 'trash' })
    borrando.value = null
  } catch (error) {
    toast.error('No se pudo eliminar', { description: apiErrorMessage(error) })
  } finally {
    eliminando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Agenda"
      description="Tus reuniones, hitos del periodo, vencimientos de entregas y sustentaciones."
      icon="calendar"
    >
      <template v-if="puedeCitar" #actions>
        <UiButton v-if="esAdmin" variant="secondary" icon="flag" @click="abrirNuevo('hito')">Nuevo hito</UiButton>
        <UiButton icon="plus" @click="abrirNuevo('reunion')">Nueva reunión</UiButton>
      </template>
    </UiPageHeader>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <UiTabs v-model="filtro" :items="tabs" variant="pills" size="sm" />
      <UiSelect v-model="tipo" :options="tipoOpciones" size="sm" icon="filter" class="sm:w-56" />
    </div>

    <UiAlert v-if="errorCarga" tone="danger" icon="alert-triangle" title="Error de carga">
      {{ errorCarga }}
      <button type="button" class="ml-1 font-medium underline" @click="cargar">Reintentar</button>
    </UiAlert>

    <div v-if="cargando" class="flex flex-col gap-3">
      <UiSkeleton v-for="n in 4" :key="n" class="h-20 rounded-2xl" />
    </div>

    <div v-else-if="grupos.length" class="flex flex-col gap-5">
      <section v-for="g in grupos" :key="g.dia">
        <h2 class="mb-2 flex items-baseline gap-2 text-[13px] font-semibold text-text">
          {{ g.dia }}
          <span class="text-[12px] font-normal text-text-subtle">{{ formatRelative(g.at) }}</span>
        </h2>
        <UiCard padding="none">
          <ul class="divide-y divide-border-subtle">
            <li v-for="i in g.items" :key="`${i.ref.type}-${i.id}`" class="flex items-start gap-3 px-4 py-3.5">
              <span
                class="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-3 text-text-muted"
              >
                <UiIcon :name="agendaTipoMeta[i.kind].icon" :size="17" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="flex flex-wrap items-center gap-2">
                  <span class="text-[13.5px] font-medium text-text">{{ i.title }}</span>
                  <UiBadge :tone="agendaTipoMeta[i.kind].tone" size="sm">{{ agendaTipoMeta[i.kind].label }}</UiBadge>
                </p>
                <p class="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-text-subtle">
                  <span class="inline-flex items-center gap-1"><UiIcon name="clock" :size="12" />{{ fmtHora.format(new Date(i.startsAt)) }}</span>
                  <span v-if="i.location" class="inline-flex items-center gap-1"><UiIcon name="map-pin" :size="12" />{{ i.location }}</span>
                  <span v-if="i.thesis" class="inline-flex items-center gap-1"><UiIcon name="graduation-cap" :size="12" />{{ i.thesis.studentName }} · {{ i.thesis.code }}</span>
                </p>
                <p v-if="i.detail" class="mt-1 text-[12.5px] text-text-muted">{{ i.detail }}</p>
              </div>
              <div v-if="editable(i)" class="flex shrink-0 gap-1">
                <UiIconButton icon="pencil" label="Editar" size="sm" @click="abrirEdicion(i)" />
                <UiIconButton icon="trash" label="Eliminar" size="sm" @click="borrando = i" />
              </div>
            </li>
          </ul>
        </UiCard>
      </section>
    </div>

    <UiCard v-else>
      <UiEmptyState
        icon="calendar"
        :title="filtro === 'pasados' ? 'Nada en el último mes' : 'No tienes eventos próximos'"
        :description="puedeCitar ? 'Agenda una reunión con tus estudiantes para que aparezca aquí y en su panel.' : undefined"
      />
    </UiCard>

    <!-- ── Alta y edición ──────────────────────────────── -->
    <UiModal
      v-model:open="modalAbierto"
      :title="editando ? 'Editar evento' : esReunion ? 'Nueva reunión' : 'Nuevo hito del periodo'"
      :description="esReunion ? 'El estudiante la verá en su agenda y en su panel.' : 'Los hitos los ven todos los usuarios.'"
      :icon="esReunion ? 'users' : 'flag'"
      size="md"
    >
      <div class="flex flex-col gap-4">
        <UiSelect
          v-if="esReunion && !editando"
          v-model="tesisId"
          :options="tesisOpciones"
          label="Estudiante"
          :placeholder="tesisOpciones.length ? 'Seleccionar…' : 'No tienes estudiantes asignados'"
          :disabled="!tesisOpciones.length"
          required
        />
        <UiInput v-model="titulo" label="Título" required />
        <div class="grid gap-4 sm:grid-cols-2">
          <UiInput v-model="fecha" type="date" label="Fecha" required />
          <UiInput v-model="hora" type="time" label="Hora" required />
        </div>
        <UiInput v-model="lugar" label="Lugar o enlace" icon="map-pin" placeholder="Opcional" />
        <UiTextarea v-model="detalle" label="Detalle" :rows="3" :maxlength="1000" hint="Opcional." />
      </div>
      <template #footer>
        <UiButton variant="ghost" @click="modalAbierto = false">Cancelar</UiButton>
        <UiButton icon="save" :disabled="!valido" :loading="guardando" @click="guardar">Guardar</UiButton>
      </template>
    </UiModal>

    <!-- ── Baja ────────────────────────────────────────── -->
    <UiModal
      v-model:open="borrarAbierto"
      title="¿Eliminar el evento?"
      :description="borrando?.title"
      icon="trash"
      tone="danger"
      size="sm"
      centered
    >
      <p class="text-[13.5px] text-text-muted">Desaparece de la agenda de todos los que lo veían.</p>
      <template #footer>
        <UiButton variant="ghost" @click="borrarAbierto = false">Volver</UiButton>
        <UiButton variant="danger" icon="trash" :loading="eliminando" @click="confirmarBorrado">Eliminar</UiButton>
      </template>
    </UiModal>
  </div>
</template>
