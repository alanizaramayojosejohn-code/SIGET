import { computed, ref, type Ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { asignarTutor } from '@/services/usuarios.service'
import { useToast, type DescriptionItem, type SelectOption } from '@/ui'
import type { Advisor, PendingAdvisor } from '@/models/vistas.model'
import type { DesignacionesSesion } from './useDesignacionesSesion'

interface Deps extends DesignacionesSesion {
  advisors: Ref<Advisor[]>
  pendingAdvisors: Ref<PendingAdvisor[]>
  saving: Ref<boolean>
}

/** Modal para asignar el asesor a una propuesta sin asesor. */
export function useAsignarAsesor({ advisors, pendingAdvisors, saving, history, sessionCount, actor }: Deps) {
  const toast = useToast()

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

  return {
    advisorModalOpen,
    advisorTarget,
    selectedAdvisor,
    advisorOptions,
    selectedAdvisorFull,
    advisorTargetDetails,
    openAdvisorModal,
    confirmAdvisor,
  }
}
