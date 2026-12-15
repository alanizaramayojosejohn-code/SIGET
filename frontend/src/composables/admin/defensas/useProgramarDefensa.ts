import { computed, ref, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { asesorDe } from '@/models/tesis.mapper'
import { programarDefensa } from '@/services/defensas.service'
import { listarTesis } from '@/services/tesis.service'
import { formatDateTime, useToast, type DescriptionItem, type IconName, type SelectOption } from '@/ui'
import type { ModalidadDefensa, DefensaGestionApi, ListoParaProgramar } from '@/models/vistas.model'

const dos = (n: number) => String(n).padStart(2, '0')
const hoyISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

/**
 * Programación de defensas desde la vista Defensas: expedientes listos (estado «sustentación» y
 * sin defensa), modal de alta y apertura directa con `?tesis=<id>`.
 */
export function useProgramarDefensa(defensas: Ref<DefensaGestionApi[]>, alProgramar: () => void | Promise<void>) {
  const toast = useToast()
  const route = useRoute()
  const router = useRouter()

  const listosParaProgramar = ref<ListoParaProgramar[]>([])
  const enJurado = ref(0)
  const cargandoListos = ref(false)

  const opcionesListas = computed<SelectOption[]>(() =>
    listosParaProgramar.value.map((r) => ({ value: r.id, label: `${r.code} · ${r.student}` })),
  )

  /** Expedientes listos para programar: estado «sustentacion» y sin defensa vigente. */
  async function cargarListos() {
    cargandoListos.value = true
    try {
      const theses = await listarTesis()
      const programadas = new Set(defensas.value.map((d) => d.tesis.id))
      listosParaProgramar.value = theses
        .filter((t) => t.estado === 'sustentacion' && !programadas.has(t.id))
        .map((t) => ({
          id: t.id,
          code: t.codigo,
          title: t.titulo,
          student: t.estudiante.nombre,
          advisor: asesorDe(t)?.nombre ?? '—',
        }))
      enJurado.value = theses.filter((t) => t.estado === 'jurado').length
    } catch (error) {
      toast.error('No se pudieron cargar los expedientes por programar', { description: mensajeErrorApi(error) })
    } finally {
      cargandoListos.value = false
    }
  }

  // ── Modal ──────────────────────────────────────────────────
  const modalAbierto = ref(false)
  const listaSeleccionada = ref<string | number | null>(null)
  const date = ref<string | number | null>('')
  const time = ref<string | number | null>('')
  const mode = ref<string | number | null>('presencial')
  const place = ref<string | number | null>('')
  const note = ref('')
  const saving = ref(false)

  const opcionesModalidad = [
    { value: 'presencial', label: 'Presencial', icon: 'map-pin' as IconName },
    { value: 'virtual', label: 'Virtual', icon: 'video' as IconName },
  ]

  const fechaMinima = hoyISO()

  const detallesListaSeleccionada = computed<DescriptionItem[]>(() => {
    const target = listosParaProgramar.value.find((r) => r.id === listaSeleccionada.value)
    if (!target) return []
    return [
      { key: 'code', label: 'Expediente', value: target.code, icon: 'book-open' },
      { key: 'advisor', label: 'Asesor', value: target.advisor, icon: 'user-check' },
      { key: 'student', label: 'Estudiante', value: target.student, icon: 'graduation-cap' },
      { key: 'title', label: 'Tema', value: target.title, icon: 'file-text', full: true },
    ]
  })

  /** Mensaje de error si la fecha y hora elegidas ya pasaron; vacío si son válidas o faltan. */
  const errorDeFecha = computed(() => {
    if (!date.value || !time.value) return ''
    const at = new Date(`${date.value}T${time.value}`).getTime()
    return Number.isNaN(at) || at <= Date.now() ? 'La fecha y hora deben ser futuras.' : ''
  })

  const canConfirm = computed(
    () =>
      Boolean(listaSeleccionada.value && date.value && time.value && String(place.value ?? '').trim()) && !errorDeFecha.value,
  )

  function abrir(id?: string) {
    listaSeleccionada.value = id ?? null
    date.value = ''
    time.value = ''
    mode.value = 'presencial'
    place.value = ''
    note.value = ''
    modalAbierto.value = true
  }

  async function confirmar() {
    if (!canConfirm.value || saving.value) return
    const target = listosParaProgramar.value.find((r) => r.id === listaSeleccionada.value)
    if (!target) return
    const at = new Date(`${date.value}T${time.value}`).toISOString()

    saving.value = true
    try {
      await programarDefensa({
        tesisId: target.id,
        iniciaEn: at,
        modalidad: mode.value as ModalidadDefensa,
        lugar: String(place.value).trim(),
        ...(note.value.trim() ? { note: note.value.trim() } : {}),
      })
    } catch (error) {
      toast.error('No se pudo programar', { description: mensajeErrorApi(error), icon: 'x-circle' })
      return
    } finally {
      saving.value = false
    }
    modalAbierto.value = false
    toast.success('Defensa programada', { description: `${target.code} · ${formatDateTime(at)}`, icon: 'calendar-check' })
    await alProgramar()
    await cargarListos()
  }

  /** Si se llega con `?tesis=<id>` (Panel, Tesis, expediente) abre el modal con ese expediente. */
  function abrirDesdeRuta() {
    const id = typeof route.query.tesis === 'string' ? route.query.tesis : ''
    if (!id) return
    if (listosParaProgramar.value.some((r) => r.id === id)) {
      abrir(id)
    } else {
      toast.warning('Esa tesis aún no se puede programar', {
        description: 'Debe estar en estado «Defensa», con el jurado completo y sin defensa vigente.',
      })
    }
    router.replace({ query: { ...route.query, tesis: undefined } })
  }

  return {
    listosParaProgramar,
    enJurado,
    opcionesListas,
    cargandoListos,
    cargarListos,
    modalAbierto,
    listaSeleccionada,
    date,
    time,
    mode,
    place,
    note,
    opcionesModalidad,
    fechaMinima,
    errorDeFecha,
    detallesListaSeleccionada,
    canConfirm,
    saving,
    abrir,
    confirmar,
    abrirDesdeRuta,
  }
}
