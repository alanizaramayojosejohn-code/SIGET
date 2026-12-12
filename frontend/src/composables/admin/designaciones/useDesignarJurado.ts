import { computed, ref, type Ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { asignarJurado } from '@/services/usuarios.service'
import { useToast, type DescriptionItem, type SelectOption } from '@/ui'
import type { PendingJury } from '@/models/vistas.model'
import type { DesignacionesSesion } from './useDesignacionesSesion'

interface Deps extends DesignacionesSesion {
  jurors: Ref<{ id: string; name: string }[]>
  pendingJury: Ref<PendingJury[]>
  saving: Ref<boolean>
}

/** Modal para designar presidente, secretario y vocal de un expediente sin jurado. */
export function useDesignarJurado({ jurors, pendingJury, saving, history, sessionCount, actor }: Deps) {
  const toast = useToast()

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

  return {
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
  }
}
