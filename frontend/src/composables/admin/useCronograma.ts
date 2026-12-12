import { asesorDe } from '@/models/tesis.mapper'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { useAuthStore } from '@/stores/auth'
import { listarAgenda } from '@/services/agenda.service'
import { listarDefensasGestion, programarDefensa } from '@/services/defensas.service'
import { listarTesis } from '@/services/tesis.service'
import {
  formatDate,
  formatDateTime,
  thesisFlow,
  thesisStatusMeta,
  useToast,
  type BadgeTone,
  type Crumb,
  type DescriptionItem,
  type IconName,
  type SelectOption,
  type Step,
  type TabItem,
  type EstadoTesis,
  type TimelineItem,
} from '@/ui'
import type { Defense, DefenseMode, DefenseStatus, ReadyToSchedule } from '@/models/vistas.model'

const DAY = 86_400_000
/** Sin tildes ni mayúsculas, para comparar el título de un hito con el nombre de una etapa. */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/**
 * Cronograma del periodo: hitos del flujo, defensas programadas y realizadas, historial y
 * programación de una nueva defensa para los expedientes que ya están listos.
 */
export function useCronograma() {
  const toast = useToast()
  const auth = useAuthStore()
  const route = useRoute()
  const router = useRouter()

  /** Fecha límite de cada etapa; salen de los hitos del periodo (ver `loadAll`). */
  const milestoneDates = ref<Partial<Record<EstadoTesis, string>>>({})
  const funnelCounts = ref<Partial<Record<EstadoTesis, number>>>({})

  const now = new Date()

  const currentStageKey = computed<EstadoTesis>(() => {
    const next = thesisFlow.find((status) => {
      const due = milestoneDates.value[status]
      return due !== undefined && new Date(due) >= now
    })
    return next ?? thesisFlow[thesisFlow.length - 1]
  })

  const steps = computed<Step[]>(() =>
    thesisFlow.map((status) => {
      const due = milestoneDates.value[status]
      return {
        key: status,
        label: thesisStatusMeta[status].etiqueta,
        description: due ? formatDate(due) : 'Sin fecha',
        icon: thesisStatusMeta[status].icono,
      }
    }),
  )

  const selectedStage = ref<EstadoTesis>(currentStageKey.value)

  function onStepSelect(step: Step) {
    selectedStage.value = step.key as EstadoTesis
  }

  const selectedStageMeta = computed(() => thesisStatusMeta[selectedStage.value])
  const selectedStageCount = computed(() => funnelCounts.value[selectedStage.value] ?? 0)
  const selectedStageDue = computed(() => milestoneDates.value[selectedStage.value])
  const selectedStageIsPast = computed(() => selectedStageDue.value !== undefined && new Date(selectedStageDue.value) < now)

  // ── Defensas programadas ───────────────────────────────────

  const defenses = ref<Defense[]>([])

  type Scope = 'proximas' | 'realizadas' | 'todas'
  const scope = ref<Scope>('proximas')

  const scopeMatchers: Record<Scope, (d: Defense) => boolean> = {
    proximas: (d) => d.status === 'programada',
    realizadas: (d) => d.status === 'realizada',
    todas: () => true,
  }

  const scopeTabs = computed<TabItem[]>(() => [
    { value: 'proximas', label: 'Próximas', icon: 'calendar-check', count: defenses.value.filter(scopeMatchers.proximas).length },
    { value: 'realizadas', label: 'Realizadas', icon: 'check-circle', count: defenses.value.filter(scopeMatchers.realizadas).length },
    { value: 'todas', label: 'Todas', icon: 'calendar', count: defenses.value.length },
  ])

  const visibleDefenses = computed(() =>
    [...defenses.value]
      .filter(scopeMatchers[scope.value])
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
  )

  const nextDefense = computed(() =>
    [...defenses.value]
      .filter((d) => d.status === 'programada')
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())[0],
  )

  const thisMonthCount = computed(
    () =>
      defenses.value.filter((d) => {
        const date = new Date(d.at)
        return d.status === 'programada' && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
      }).length,
  )

  function modeTone(mode: DefenseMode): BadgeTone {
    return mode === 'virtual' ? 'info' : 'teal'
  }

  function statusMeta(status: DefenseStatus): { label: string; tone: BadgeTone; icon: IconName } {
    return status === 'realizada'
      ? { label: 'Realizada', tone: 'success', icon: 'check-circle' }
      : { label: 'Programada', tone: 'primary', icon: 'calendar-check' }
  }

  function irADefensa(defense: Defense) {
    router.push(defense.status === 'realizada' ? '/gestion/actas' : '/gestion/sustentaciones')
  }

  // ── Listas para programar ──────────────────────────────────

  const readyToSchedule = ref<ReadyToSchedule[]>([])
  /** Tesis en evaluación del jurado: todavía no se pueden programar. */
  const enJurado = ref(0)

  const readyOptions = computed<SelectOption[]>(() =>
    readyToSchedule.value.map((r) => ({ value: r.id, label: `${r.code} · ${r.student}` })),
  )

  // ── Historial ──────────────────────────────────────────────

  const history = ref<TimelineItem[]>([])

  // ── Carga desde la API ─────────────────────────────────────

  const loading = ref(true)
  const loadError = ref('')
  const isAdmin = computed(() => auth.user?.role === 'administrador')

  async function loadAll() {
    loading.value = true
    loadError.value = ''
    try {
      const [defenseList, theses, schedule] = await Promise.all([
        listarDefensasGestion(),
        listarTesis(),
        listarAgenda({
          desde: new Date(Date.now() - 180 * DAY).toISOString(),
          hasta: new Date(Date.now() + 180 * DAY).toISOString(),
        }),
      ])

      const advisorOf = new Map(theses.map((t) => [t.id, asesorDe(t)?.nombre ?? '—']))
      defenses.value = defenseList.map((d) => ({
        id: d.id,
        code: d.thesis.code,
        title: d.thesis.title,
        student: d.student.name,
        advisor: advisorOf.get(d.thesis.id) ?? '—',
        at: d.startsAt,
        place: d.place,
        mode: d.mode,
        jury: d.jury.map((j) => j.name),
        status: d.status,
      }))

      history.value = defenseList
        .filter((d) => d.status === 'realizada')
        .map((d) => ({
          id: `h-${d.id}`,
          title: `Defensa realizada · ${d.thesis.code}`,
          description: `${d.student.name} · ${formatDateTime(d.startsAt)}`,
          date: d.startsAt,
          actor: 'Coordinación',
          actorRole: 'Coordinación',
          icon: 'award' as const,
          tone: 'success' as const,
        }))

      const scheduled = new Set(defenseList.map((d) => d.thesis.id))
      readyToSchedule.value = theses
        .filter((t) => t.estado === 'sustentacion' && !scheduled.has(t.id))
        .map((t) => ({
          id: t.id,
          code: t.codigo,
          title: t.titulo,
          student: t.estudiante.nombre,
          advisor: asesorDe(t)?.nombre ?? '—',
        }))

      const counts: Partial<Record<EstadoTesis, number>> = {}
      for (const t of theses) counts[t.estado] = (counts[t.estado] ?? 0) + 1
      funnelCounts.value = counts
      enJurado.value = counts.jurado ?? 0

      // Un hito del periodo corresponde a una etapa si su título menciona el nombre de la etapa.
      const dates: Partial<Record<EstadoTesis, string>> = {}
      for (const item of schedule.filter((i) => i.kind === 'hito')) {
        const stage = thesisFlow.find((status) => plain(item.title).includes(plain(thesisStatusMeta[status].etiqueta)))
        if (stage && !dates[stage]) dates[stage] = item.startsAt
      }
      milestoneDates.value = dates
      selectedStage.value = currentStageKey.value
    } catch (error) {
      loadError.value = apiErrorMessage(error, 'No se pudo cargar el cronograma.')
    } finally {
      loading.value = false
    }
  }

  // ── Modal: programar defensa ───────────────────────────────

  const modalOpen = ref(false)
  const selectedReady = ref<string | number | null>(null)
  const date = ref('')
  const time = ref('')
  const mode = ref<DefenseMode>('presencial')
  const place = ref('')
  const note = ref('')

  const modeOptions = [
    { value: 'presencial', label: 'Presencial', icon: 'map-pin' as IconName },
    { value: 'virtual', label: 'Virtual', icon: 'video' as IconName },
  ]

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

  const canConfirm = computed(() => Boolean(selectedReady.value && date.value && time.value && place.value.trim()))

  function openModal() {
    selectedReady.value = null
    date.value = ''
    time.value = ''
    mode.value = 'presencial'
    place.value = ''
    note.value = ''
    modalOpen.value = true
  }

  const saving = ref(false)

  async function confirmSchedule() {
    if (!canConfirm.value || saving.value) return
    const target = readyToSchedule.value.find((r) => r.id === selectedReady.value)
    if (!target) return

    const at = new Date(`${date.value}T${time.value}`).toISOString()

    saving.value = true
    try {
      await programarDefensa({
        thesisId: target.id,
        startsAt: at,
        mode: mode.value,
        place: place.value.trim(),
        ...(note.value.trim() ? { note: note.value.trim() } : {}),
      })
    } catch (error) {
      toast.error('No se pudo programar', { description: apiErrorMessage(error), icon: 'x-circle' })
      return
    } finally {
      saving.value = false
    }
    // El jurado, el estado y demás los define el backend: se vuelve a cargar.
    void loadAll()

    modalOpen.value = false
    toast.success('Defensa programada', { description: `${target.code} · ${formatDateTime(at)}`, icon: 'calendar-check' })
  }

  // Si se llega con ?tesis=<id> (desde Tesis, el expediente o el panel) se abre el modal con ese expediente.
  onMounted(async () => {
    await loadAll()
    const id = typeof route.query.tesis === 'string' ? route.query.tesis : ''
    if (!id) return
    if (isAdmin.value && readyToSchedule.value.some((r) => r.id === id)) {
      openModal()
      selectedReady.value = id
    } else if (isAdmin.value) {
      toast.warning('Esa tesis aún no se puede programar', {
        description: 'Debe estar en estado «Defensa» y tener el jurado completo.',
      })
    }
    router.replace({ query: { ...route.query, tesis: undefined } })
  })

  const crumbs = computed<Crumb[]>(() => [
    { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
    { label: 'Cronograma' },
  ])

  return {
    // hitos
    currentStageKey,
    steps,
    onStepSelect,
    selectedStageMeta,
    selectedStageCount,
    selectedStageDue,
    selectedStageIsPast,
    // defensas
    defenses,
    scope,
    scopeTabs,
    visibleDefenses,
    nextDefense,
    thisMonthCount,
    modeTone,
    statusMeta,
    irADefensa,
    // listas para programar
    readyToSchedule,
    enJurado,
    readyOptions,
    history,
    // carga
    loading,
    loadError,
    isAdmin,
    loadAll,
    // modal
    modalOpen,
    selectedReady,
    date,
    time,
    mode,
    place,
    note,
    modeOptions,
    selectedReadyDetails,
    canConfirm,
    openModal,
    saving,
    confirmSchedule,
    // navegación
    crumbs,
  }
}
