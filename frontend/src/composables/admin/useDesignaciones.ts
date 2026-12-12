import { computed, onMounted, ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { asesorDe, avanceDe } from '@/lib/tesis-api'
import { useAuthStore } from '@/stores/auth'
import { asignarJurado, asignarTutor, asignarTutorAEstudiante, listarCargaDocente, listarUsuarios } from '@/services/usuarios.service'
import { listarTesis } from '@/services/tesis.service'
import {
  useToast,
  type Crumb,
  type DescriptionItem,
  type IconName,
  type SelectOption,
  type TabItem,
  type TableColumn,
  type TimelineItem,
} from '@/ui'
import type { Advisor, PendingAdvisor, PendingJury } from '@/models/vistas.model'

const CERRADAS = ['aprobada', 'desaprobada', 'archivada']

/**
 * Designaciones: asigna asesores a propuestas nuevas y designa jurados a los expedientes
 * con informe listo, con la carga docente y el historial de la sesión.
 */
export function useDesignaciones() {
  const toast = useToast()
  const auth = useAuthStore()

  const advisors = ref<Advisor[]>([])
  /** Docentes y jurados activos entre los que se elige el jurado. */
  const jurors = ref<{ id: string; name: string }[]>([])
  const capacity = ref(8)

  const withoutQuota = computed(() => advisors.value.filter((a) => a.load >= a.capacity).length)

  // ── Bandeja: propuestas sin asesor ─────────────────────────

  const pendingAdvisors = ref<PendingAdvisor[]>([])

  /** Todos los estudiantes, tengan o no tesis, para poder asignarles tutor por adelantado. */
  interface AssignmentStudent {
    id: string
    name: string
    code: string
    thesisId: string | null
    thesisCode: string | null
    thesisTitle: string | null
    hasAdvisor: boolean
  }

  const assignmentStudents = ref<AssignmentStudent[]>([])

  // ── Bandeja: expedientes sin jurado ────────────────────────

  const pendingJury = ref<PendingJury[]>([])

  // ── Carga desde la API ─────────────────────────────────────

  const loading = ref(true)
  const loadError = ref('')

  async function loadAll() {
    loading.value = true
    loadError.value = ''
    try {
      const [load, sinAsesor, sinJurado, users, estudiantes, tesis] = await Promise.all([
        listarCargaDocente(),
        listarTesis({ sinAsesor: true }),
        listarTesis({ sinJurado: true, estado: 'en_revision' }),
        listarUsuarios({ rol: ['docente', 'jurado'] }),
        listarUsuarios({ rol: ['universitario'] }),
        listarTesis(),
      ])
      capacity.value = load.capacidad
      advisors.value = load.datos.map((a) => ({
        id: a.id,
        name: a.nombre,
        area: a.area ?? '—',
        load: a.carga,
        capacity: a.capacidad,
      }))
      jurors.value = users.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name }))
      pendingAdvisors.value = sinAsesor
        .filter((t) => !CERRADAS.includes(t.estado))
        .map((t) => ({
          id: t.id,
          code: t.codigo,
          title: t.titulo,
          student: t.estudiante.nombre,
          studentCode: t.estudiante.codigoEstudiante ?? '—',
          line: t.linea,
          registeredAt: t.creadoEn,
        }))
      pendingJury.value = sinJurado.map((t) => ({
        id: t.id,
        code: t.codigo,
        title: t.titulo,
        student: t.estudiante.nombre,
        advisor: asesorDe(t)?.nombre ?? 'Sin asesor',
        advisorId: asesorDe(t)?.id ?? '',
        progress: avanceDe(t.estado),
        since: t.actualizadoEn,
      }))
      const tesisPorEstudiante = new Map(tesis.map((t) => [t.estudiante.id, t]))
      assignmentStudents.value = estudiantes
        .filter((u) => u.active)
        .map((u) => {
          const t = tesisPorEstudiante.get(u.id)
          return {
            id: u.id,
            name: u.name,
            code: u.studentCode ?? '—',
            thesisId: t?.id ?? null,
            thesisCode: t?.codigo ?? null,
            thesisTitle: t?.titulo ?? null,
            hasAdvisor: Boolean(t && asesorDe(t)),
          }
        })
        .sort(
          (a, b) =>
            Number(a.hasAdvisor) - Number(b.hasAdvisor) || a.name.localeCompare(b.name, 'es'),
        )
    } catch (error) {
      loadError.value = apiErrorMessage(error, 'No se pudieron cargar las designaciones.')
    } finally {
      loading.value = false
    }
  }

  onMounted(loadAll)

  const actor = computed(() => auth.user?.name ?? 'Coordinación')

  // ── Alcance ────────────────────────────────────────────────

  type Scope = 'asesores' | 'jurados'
  const scope = ref<Scope>('asesores')

  const tabs = computed<TabItem[]>(() => [
    { value: 'asesores', label: 'Asesores', icon: 'user-check', count: pendingAdvisors.value.length },
    { value: 'jurados', label: 'Jurados', icon: 'scale', count: pendingJury.value.length },
  ])

  const sessionCount = ref(0)

  const stats = computed(() => [
    {
      label: 'Propuestas sin asesor',
      value: pendingAdvisors.value.length,
      icon: 'user-plus' as IconName,
      tone: pendingAdvisors.value.length ? 'warning' as const : 'neutral' as const,
    },
    {
      label: 'Expedientes sin jurado',
      value: pendingJury.value.length,
      icon: 'scale' as IconName,
      tone: pendingJury.value.length ? 'warning' as const : 'neutral' as const,
    },
    {
      label: 'Docentes sin cupo',
      value: withoutQuota.value,
      icon: 'user-check' as IconName,
      tone: withoutQuota.value ? 'danger' as const : 'neutral' as const,
      hint: `Tope de ${capacity.value} tesis por docente`,
    },
    {
      label: 'Designaciones de hoy',
      value: sessionCount.value,
      icon: 'check-circle' as IconName,
      tone: 'success' as const,
    },
  ])

  // ── Historial ──────────────────────────────────────────────

  const history = ref<TimelineItem[]>([])

  // ── Modal: asignar asesor ──────────────────────────────────

  const advisorModalOpen = ref(false)
  const advisorTarget = ref<PendingAdvisor | null>(null)
  const selectedAdvisor = ref<string | number | null>(null)

  const advisorOptions = computed<SelectOption[]>(() =>
    advisors.value.map((a) => ({
      value: a.id,
      label: `${a.name} · ${a.load}/${a.capacity}${a.load >= a.capacity ? ' (sin cupo)' : ''}`,
    })),
  )

  const selectedAdvisorFull = computed(() => {
    const found = advisors.value.find((a) => a.id === selectedAdvisor.value)
    return found ? found.load >= found.capacity : false
  })

  const advisorTargetDetails = computed<DescriptionItem[]>(() => {
    if (!advisorTarget.value) return []
    return [
      { key: 'code', label: 'Expediente', value: advisorTarget.value.code, icon: 'book-open' },
      { key: 'line', label: 'Línea', value: advisorTarget.value.line, icon: 'tag' },
      { key: 'student', label: 'Estudiante', value: advisorTarget.value.student, icon: 'graduation-cap' },
      { key: 'title', label: 'Tema', value: advisorTarget.value.title, icon: 'file-text', full: true },
    ]
  })

  function openAdvisorModal(row: PendingAdvisor) {
    advisorTarget.value = row
    selectedAdvisor.value = null
    advisorModalOpen.value = true
  }

  const saving = ref(false)

  async function confirmAdvisor() {
    if (!advisorTarget.value || !selectedAdvisor.value || saving.value) return
    const target = advisorTarget.value
    const advisor = advisors.value.find((a) => a.id === selectedAdvisor.value)
    if (!advisor) return

    saving.value = true
    try {
      await asignarTutor(target.id, advisor.id)
    } catch (error) {
      toast.error('No se pudo asignar el asesor', { description: apiErrorMessage(error), icon: 'x-circle' })
      return
    } finally {
      saving.value = false
    }

    advisor.load += 1
    pendingAdvisors.value = pendingAdvisors.value.filter((row) => row.id !== target.id)

    history.value = [
      {
        id: `h-${target.id}`,
        title: `Asesor asignado · ${target.code}`,
        description: `${advisor.name} queda a cargo de «${target.title}».`,
        date: new Date().toISOString(),
        actor: actor.value,
        actorRole: 'Coordinación',
        icon: 'user-check',
        tone: 'accent',
      },
      ...history.value,
    ]

    sessionCount.value += 1
    advisorModalOpen.value = false
    toast.success('Asesor asignado', { description: `${target.code} · ${advisor.name}`, icon: 'user-check' })
  }

  // ── Modal: asignar tutor en lote ───────────────────────────

  const bulkTutorModalOpen = ref(false)
  const bulkTutorId = ref<string | number | null>(null)
  const bulkStudentIds = ref<(string | number)[]>([])
  const bulkSearch = ref('')
  const bulkSaving = ref(false)

  const bulkTutorOptions = advisorOptions

  const filteredBulkStudents = computed(() => {
    const term = bulkSearch.value.trim().toLowerCase()
    if (!term) return assignmentStudents.value
    return assignmentStudents.value.filter(
      (student) =>
        student.name.toLowerCase().includes(term) || student.code.toLowerCase().includes(term),
    )
  })

  const selectableBulkStudents = computed(() => filteredBulkStudents.value.filter((s) => !s.hasAdvisor))

  const allBulkSelected = computed(
    () =>
      selectableBulkStudents.value.length > 0 &&
      selectableBulkStudents.value.every((student) => bulkStudentIds.value.includes(student.id)),
  )

  const someBulkSelected = computed(() => {
    const selected = selectableBulkStudents.value.filter((student) =>
      bulkStudentIds.value.includes(student.id),
    ).length
    return selected > 0 && selected < selectableBulkStudents.value.length
  })

  const selectedTutorStudents = computed(() =>
    assignmentStudents.value.filter((student) => bulkStudentIds.value.includes(student.id)),
  )

  const bulkTutor = computed(() => advisors.value.find((a) => a.id === bulkTutorId.value))

  const bulkTutorFull = computed(() => {
    const found = bulkTutor.value
    return found ? found.load >= found.capacity : false
  })

  const bulkRemainingQuota = computed(() => {
    const found = bulkTutor.value
    return found ? Math.max(0, found.capacity - found.load) : 0
  })

  const bulkNeedsMoreQuota = computed(
    () => Boolean(bulkTutor.value) && selectedTutorStudents.value.length > bulkRemainingQuota.value,
  )

  function toggleAllBulk(checked: boolean | (string | number)[]) {
    bulkStudentIds.value =
      checked === true || (Array.isArray(checked) && checked.length)
        ? selectableBulkStudents.value.map((student) => student.id)
        : []
  }

  function openBulkTutorModal() {
    bulkTutorId.value = null
    bulkStudentIds.value = []
    bulkSearch.value = ''
    bulkTutorModalOpen.value = true
  }

  async function confirmBulkTutor() {
    if (!bulkTutor.value || !selectedTutorStudents.value.length || bulkSaving.value) return
    const tutor = bulkTutor.value
    const targets = [...selectedTutorStudents.value]

    bulkSaving.value = true
    const done: AssignmentStudent[] = []
    const failed: { row: AssignmentStudent; message: string }[] = []

    for (const target of targets) {
      try {
        await asignarTutorAEstudiante(target.id, tutor.id)
        done.push(target)
      } catch (error) {
        failed.push({ row: target, message: apiErrorMessage(error) })
      }
    }

    if (done.length) {
      const doneIds = new Set(done.map((student) => student.id))
      const doneTheses = new Set(done.map((student) => student.thesisId).filter((id): id is string => Boolean(id)))
      for (const student of assignmentStudents.value) {
        if (doneIds.has(student.id)) student.hasAdvisor = true
      }
      pendingAdvisors.value = pendingAdvisors.value.filter((row) => !doneTheses.has(row.id))
      bulkStudentIds.value = bulkStudentIds.value.filter((id) => !doneIds.has(String(id)))
      tutor.load += done.length
      sessionCount.value += done.length

      history.value = [
        {
          id: `h-bulk-${Date.now()}`,
          title:
            done.length === 1
              ? `Tutor asignado · ${done[0].thesisCode ?? 'Sin tesis'}`
              : `Tutor asignado a ${done.length} estudiantes`,
          description: `${tutor.name} queda a cargo de ${
            done.length === 1 ? `«${done[0].thesisTitle ?? done[0].name}»` : `${done.length} estudiantes`
          }.`,
          date: new Date().toISOString(),
          actor: actor.value,
          actorRole: 'Coordinación',
          icon: 'user-check',
          tone: 'accent',
        },
        ...history.value,
      ]
    }

    bulkSaving.value = false

    if (!failed.length) {
      bulkTutorModalOpen.value = false
      toast.success(
        done.length === 1 ? 'Tutor asignado' : `Tutor asignado a ${done.length} estudiantes`,
        { description: tutor.name, icon: 'user-check' },
      )
      return
    }

    toast.error(
      done.length
        ? `Asignado a ${done.length} de ${targets.length} estudiantes`
        : 'No se pudo asignar el tutor',
      { description: failed[0].message, icon: 'x-circle' },
    )
  }

  // ── Modal: designar jurado ─────────────────────────────────

  const juryModalOpen = ref(false)
  const juryTarget = ref<PendingJury | null>(null)
  const president = ref<string | number | null>(null)
  const secretary = ref<string | number | null>(null)
  const vocal = ref<string | number | null>(null)

  const juryOptions = computed<SelectOption[]>(() =>
    jurors.value
      .filter((a) => a.id !== juryTarget.value?.advisorId)
      .map((a) => ({ value: a.id, label: a.name })),
  )

  const jurorName = (id: string | number | null) => jurors.value.find((j) => j.id === id)?.name ?? String(id)

  const juryTargetDetails = computed<DescriptionItem[]>(() => {
    if (!juryTarget.value) return []
    return [
      { key: 'code', label: 'Expediente', value: juryTarget.value.code, icon: 'book-open' },
      { key: 'advisor', label: 'Asesor', value: juryTarget.value.advisor, icon: 'user-check' },
      { key: 'student', label: 'Estudiante', value: juryTarget.value.student, icon: 'graduation-cap' },
      { key: 'title', label: 'Tema', value: juryTarget.value.title, icon: 'file-text', full: true },
    ]
  })

  const juryMembers = computed(() => [president.value, secretary.value, vocal.value])

  const hasDuplicateJury = computed(() => {
    const chosen = juryMembers.value.filter((m): m is string => Boolean(m))
    return new Set(chosen).size !== chosen.length
  })

  const juryComplete = computed(() => juryMembers.value.every((m) => Boolean(m)))

  function openJuryModal(row: PendingJury) {
    juryTarget.value = row
    president.value = null
    secretary.value = null
    vocal.value = null
    juryModalOpen.value = true
  }

  async function confirmJury() {
    if (!juryTarget.value || !juryComplete.value || hasDuplicateJury.value || saving.value) return
    const target = juryTarget.value

    saving.value = true
    try {
      await asignarJurado(target.id, {
        presidentId: String(president.value),
        secretaryId: String(secretary.value),
        vocalId: String(vocal.value),
      })
    } catch (error) {
      toast.error('No se pudo designar el jurado', { description: apiErrorMessage(error), icon: 'x-circle' })
      return
    } finally {
      saving.value = false
    }

    pendingJury.value = pendingJury.value.filter((row) => row.id !== target.id)

    history.value = [
      {
        id: `h-${target.id}`,
        title: `Jurado designado · ${target.code}`,
        description: `${jurorName(president.value)} (presidente), ${jurorName(secretary.value)} (secretario), ${jurorName(vocal.value)} (vocal).`,
        date: new Date().toISOString(),
        actor: actor.value,
        actorRole: 'Coordinación',
        icon: 'scale',
        tone: 'primary',
      },
      ...history.value,
    ]

    sessionCount.value += 1
    juryModalOpen.value = false
    toast.success('Jurado designado', { description: target.code, icon: 'scale' })
  }

  // ── Tablas ─────────────────────────────────────────────────

  const advisorColumns: TableColumn[] = [
    { key: 'code', label: 'Expediente', width: '10rem' },
    { key: 'title', label: 'Tema' },
    { key: 'student', label: 'Estudiante', width: '13rem', hideOnMobile: true },
    { key: 'registeredAt', label: 'Registrada', width: '8rem', align: 'right' },
    { key: 'actions', label: '', width: '7.5rem', align: 'right' },
  ]

  const juryColumns: TableColumn[] = [
    { key: 'code', label: 'Expediente', width: '10rem' },
    { key: 'title', label: 'Tema' },
    { key: 'advisor', label: 'Asesor', width: '12rem', hideOnMobile: true },
    { key: 'progress', label: 'Avance', width: '6rem', align: 'right' },
    { key: 'actions', label: '', width: '7.5rem', align: 'right' },
  ]

  const crumbs = computed<Crumb[]>(() => [
    { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
    { label: 'Designaciones' },
  ])

  return {
    capacity,
    pendingAdvisors,
    pendingJury,
    loading,
    loadError,
    scope,
    tabs,
    stats,
    history,
    advisorModalOpen,
    advisorTarget,
    selectedAdvisor,
    advisorOptions,
    selectedAdvisorFull,
    advisorTargetDetails,
    openAdvisorModal,
    saving,
    confirmAdvisor,
    bulkTutorModalOpen,
    bulkTutorId,
    bulkStudentIds,
    bulkSearch,
    filteredBulkStudents,
    selectableBulkStudents,
    bulkSaving,
    bulkTutorOptions,
    allBulkSelected,
    someBulkSelected,
    selectedTutorStudents,
    bulkTutor,
    bulkTutorFull,
    bulkRemainingQuota,
    bulkNeedsMoreQuota,
    toggleAllBulk,
    openBulkTutorModal,
    confirmBulkTutor,
    juryModalOpen,
    juryTarget,
    president,
    secretary,
    vocal,
    juryOptions,
    juryTargetDetails,
    hasDuplicateJury,
    juryComplete,
    openJuryModal,
    confirmJury,
    advisorColumns,
    juryColumns,
    crumbs,
  }
}
