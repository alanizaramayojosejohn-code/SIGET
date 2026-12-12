import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { asignarTutorAEstudiante } from '@/services/usuarios.service'
import { useToast, type SelectOption } from '@/ui'
import type { Advisor, PendingAdvisor } from '@/models/vistas.model'
import type { AssignmentStudent } from './useDesignacionesDatos'
import type { DesignacionesSesion } from './useDesignacionesSesion'

interface Deps extends DesignacionesSesion {
  advisors: Ref<Advisor[]>
  pendingAdvisors: Ref<PendingAdvisor[]>
  assignmentStudents: Ref<AssignmentStudent[]>
  advisorOptions: ComputedRef<SelectOption[]>
}

/** Modal para asignar un mismo tutor a varios estudiantes a la vez (tengan o no tesis). */
export function useAsignarTutorLote({
  advisors,
  pendingAdvisors,
  assignmentStudents,
  advisorOptions,
  history,
  sessionCount,
  actor,
}: Deps) {
  const toast = useToast()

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

  return {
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
  }
}
