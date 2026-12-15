import { computed, ref, type Ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { enviarAlJurado } from '@/services/documentos.service'
import { asignarJurado } from '@/services/usuarios.service'
import { useToast, type DescriptionItem, type SelectOption } from '@/ui'
import type { PendingJury } from '@/models/vistas.model'
import type { DesignacionesSesion } from './useDesignacionesSesion'

interface Deps extends DesignacionesSesion {
  jurors: Ref<{ id: string; name: string; area: string }[]>
  pendingJury: Ref<PendingJury[]>
  saving: Ref<boolean>
}

/** Modal para designar los tres tribunales (sin cargos) y enviarles el documento. */
export function useDesignarJurado({ jurors, pendingJury, saving, cargarRecientes }: Deps) {
  const toast = useToast()

  // ── Modal: designar jurado ─────────────────────────────────

  const juryModalOpen = ref(false)
  const juryTarget = ref<PendingJury | null>(null)
  const first = ref<string | number | null>(null)
  const second = ref<string | number | null>(null)
  const third = ref<string | number | null>(null)

  /** Los del área del tema van primero: así se eligen tribunales de la línea del estudiante. */
  const mismaArea = (area: string) => {
    const linea = juryTarget.value?.line.toLowerCase() ?? ''
    const a = area.toLowerCase()
    return !!a && !!linea && (linea.includes(a) || a.includes(linea))
  }

  const juryOptions = computed<SelectOption[]>(() =>
    jurors.value
      .filter((a) => a.id !== juryTarget.value?.advisorId)
      .sort((x, y) => Number(mismaArea(y.area)) - Number(mismaArea(x.area)) || x.name.localeCompare(y.name, 'es'))
      .map((a) => ({ value: a.id, label: a.area ? `${a.name} · ${a.area}${mismaArea(a.area) ? ' ★' : ''}` : a.name })),
  )

  /** Opciones de un puesto: el docente ya elegido en otro puesto aparece deshabilitado. */
  const optionsExcluding = (others: (string | number | null)[]) =>
    juryOptions.value.map((o) => ({ ...o, disabled: others.some((id) => id !== null && id === o.value) }))
  const firstOptions = computed(() => optionsExcluding([second.value, third.value]))
  const secondOptions = computed(() => optionsExcluding([first.value, third.value]))
  const thirdOptions = computed(() => optionsExcluding([first.value, second.value]))

  const juryTargetDetails = computed<DescriptionItem[]>(() => {
    if (!juryTarget.value) return []
    return [
      { key: 'code', label: 'Expediente', value: juryTarget.value.code, icon: 'book-open' },
      { key: 'advisor', label: 'Asesor', value: juryTarget.value.advisor, icon: 'user-check' },
      { key: 'student', label: 'Estudiante', value: juryTarget.value.student, icon: 'graduation-cap' },
      { key: 'line', label: 'Línea', value: juryTarget.value.line, icon: 'tag' },
      { key: 'stage', label: 'Etapa', value: juryTarget.value.stage, icon: 'file-text' },
      { key: 'title', label: 'Tema', value: juryTarget.value.title, icon: 'book-open', full: true },
      { key: 'description', label: 'Descripción', value: juryTarget.value.description || '—', icon: 'file-text', full: true },
    ]
  })

  const juryMembers = computed(() => [first.value, second.value, third.value])

  const hasDuplicateJury = computed(() => {
    const chosen = juryMembers.value.filter((m): m is string => Boolean(m))
    return new Set(chosen).size !== chosen.length
  })

  const juryComplete = computed(() => juryMembers.value.every((m) => Boolean(m)))

  function openJuryModal(row: PendingJury) {
    juryTarget.value = row
    first.value = null
    second.value = null
    third.value = null
    juryModalOpen.value = true
  }

  async function confirmJury() {
    if (!juryTarget.value || !juryComplete.value || hasDuplicateJury.value || saving.value) return
    const target = juryTarget.value

    saving.value = true
    // Paso 1: designar. Si falla, no queda nada hecho.
    try {
      await asignarJurado(target.id, { memberIds: juryMembers.value.map(String) })
    } catch (error) {
      toast.error('No se pudo designar el tribunal', { description: apiErrorMessage(error), icon: 'x-circle' })
      saving.value = false
      return
    }

    // Paso 2: enviar el documento. Si falla, el tribunal ya quedó designado: se avisa con precisión.
    let enviado = true
    try {
      // Designar y enviar es un solo paso para coordinación: el documento pasa de inmediato al tribunal.
      await enviarAlJurado(target.id, target.stage)
    } catch (error) {
      enviado = false
      toast.warning('Tribunal designado, pero el documento no se envió', {
        description: `${target.code}: ${apiErrorMessage(error)}`,
        icon: 'alert-triangle',
        duration: 12000,
        action: { label: 'Reintentar envío', onClick: () => void reintentarEnvio(target.id, target.stage, target.code) },
      })
    } finally {
      saving.value = false
    }

    pendingJury.value = pendingJury.value.filter((row) => row.id !== target.id)

    void cargarRecientes()
    juryModalOpen.value = false
    if (enviado) toast.success('Tribunal designado y documento enviado', { description: target.code, icon: 'scale' })
  }

  /** Reintenta solo el envío del documento (el tribunal ya está designado). */
  async function reintentarEnvio(id: string, stage: PendingJury['stage'], code: string) {
    try {
      await enviarAlJurado(id, stage)
      toast.success('Documento enviado al tribunal', { description: code, icon: 'scale' })
    } catch (error) {
      toast.error('Tampoco se pudo enviar', {
        description: apiErrorMessage(error),
        icon: 'x-circle',
        action: { label: 'Reintentar envío', onClick: () => void reintentarEnvio(id, stage, code) },
      })
    }
  }

  return {
    juryModalOpen,
    juryTarget,
    first,
    second,
    third,
    juryOptions,
    firstOptions,
    secondOptions,
    thirdOptions,
    juryTargetDetails,
    hasDuplicateJury,
    juryComplete,
    openJuryModal,
    confirmJury,
  }
}
