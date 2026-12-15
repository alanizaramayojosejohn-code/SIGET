import { computed, ref, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { asesorDe } from '@/models/tesis.mapper'
import { programarDefensa } from '@/services/defensas.service'
import { listarTesis } from '@/services/tesis.service'
import { formatDateTime, useToast, type DescriptionItem, type IconName, type SelectOption } from '@/ui'
import type { DefenseMode, DefensaGestionApi, ReadyToSchedule } from '@/models/vistas.model'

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

  const readyToSchedule = ref<ReadyToSchedule[]>([])
  const enJurado = ref(0)
  const cargandoListos = ref(false)

  const readyOptions = computed<SelectOption[]>(() =>
    readyToSchedule.value.map((r) => ({ value: r.id, label: `${r.code} · ${r.student}` })),
  )

  /** Expedientes listos para programar: estado «sustentacion» y sin defensa vigente. */
  async function cargarListos() {
    cargandoListos.value = true
    try {
      const theses = await listarTesis()
      const programadas = new Set(defensas.value.map((d) => d.thesis.id))
      readyToSchedule.value = theses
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
      toast.error('No se pudieron cargar los expedientes por programar', { description: apiErrorMessage(error) })
    } finally {
      cargandoListos.value = false
    }
  }

  // ── Modal ──────────────────────────────────────────────────
  const modalOpen = ref(false)
  const selectedReady = ref<string | number | null>(null)
  const date = ref<string | number | null>('')
  const time = ref<string | number | null>('')
  const mode = ref<string | number | null>('presencial')
  const place = ref<string | number | null>('')
  const note = ref('')
  const saving = ref(false)

  const modeOptions = [
    { value: 'presencial', label: 'Presencial', icon: 'map-pin' as IconName },
    { value: 'virtual', label: 'Virtual', icon: 'video' as IconName },
  ]

  const minDate = hoyISO()

  const selectedReadyDetails = computed<DescriptionItem[]>(() => {
    const target = readyToSchedule.value.find((r) => r.id === selectedReady.value)
    if (!target) return []
    return [
      { key: 'code', label: 'Expediente', value: target.code, icon: 'book-open' },
      { key: 'advisor', label: 'Asesor', value: target.advisor, icon: 'user-check' },
      { key: 'student', label: 'Estudiante', value: target.student, icon: 'graduation-cap' },
      { key: 'title', label: 'Tema', value: target.title, icon: 'file-text', full: true },
    ]
  })

  /** Mensaje de error si la fecha y hora elegidas ya pasaron; vacío si son válidas o faltan. */
  const dateError = computed(() => {
    if (!date.value || !time.value) return ''
    const at = new Date(`${date.value}T${time.value}`).getTime()
    return Number.isNaN(at) || at <= Date.now() ? 'La fecha y hora deben ser futuras.' : ''
  })

  const canConfirm = computed(
    () =>
      Boolean(selectedReady.value && date.value && time.value && String(place.value ?? '').trim()) && !dateError.value,
  )

  function abrir(id?: string) {
    selectedReady.value = id ?? null
    date.value = ''
    time.value = ''
    mode.value = 'presencial'
    place.value = ''
    note.value = ''
    modalOpen.value = true
  }

  async function confirmar() {
    if (!canConfirm.value || saving.value) return
    const target = readyToSchedule.value.find((r) => r.id === selectedReady.value)
    if (!target) return
    const at = new Date(`${date.value}T${time.value}`).toISOString()

    saving.value = true
    try {
      await programarDefensa({
        thesisId: target.id,
        startsAt: at,
        mode: mode.value as DefenseMode,
        place: String(place.value).trim(),
        ...(note.value.trim() ? { note: note.value.trim() } : {}),
      })
    } catch (error) {
      toast.error('No se pudo programar', { description: apiErrorMessage(error), icon: 'x-circle' })
      return
    } finally {
      saving.value = false
    }
    modalOpen.value = false
    toast.success('Defensa programada', { description: `${target.code} · ${formatDateTime(at)}`, icon: 'calendar-check' })
    await alProgramar()
    await cargarListos()
  }

  /** Si se llega con `?tesis=<id>` (Panel, Tesis, expediente) abre el modal con ese expediente. */
  function abrirDesdeRuta() {
    const id = typeof route.query.tesis === 'string' ? route.query.tesis : ''
    if (!id) return
    if (readyToSchedule.value.some((r) => r.id === id)) {
      abrir(id)
    } else {
      toast.warning('Esa tesis aún no se puede programar', {
        description: 'Debe estar en estado «Defensa», con el jurado completo y sin defensa vigente.',
      })
    }
    router.replace({ query: { ...route.query, tesis: undefined } })
  }

  return {
    readyToSchedule,
    enJurado,
    readyOptions,
    cargandoListos,
    cargarListos,
    modalOpen,
    selectedReady,
    date,
    time,
    mode,
    place,
    note,
    modeOptions,
    minDate,
    dateError,
    selectedReadyDetails,
    canConfirm,
    saving,
    abrir,
    confirmar,
    abrirDesdeRuta,
  }
}
