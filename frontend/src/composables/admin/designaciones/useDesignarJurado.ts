import { computed, ref, type Ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { enviarAlJurado } from '@/services/documentos.service'
import { asignarJurado } from '@/services/usuarios.service'
import { useToast, type DescriptionItem, type SelectOption } from '@/ui'
import type { JuradoPendiente } from '@/models/vistas.model'
import type { DesignacionesSesion } from './useDesignacionesSesion'

interface Deps extends DesignacionesSesion {
  jurors: Ref<{ id: string; name: string; area: string }[]>
  juradosPendientes: Ref<JuradoPendiente[]>
  saving: Ref<boolean>
}

/** Modal para designar los tres tribunales (sin cargos) y enviarles el documento. */
export function useDesignarJurado({ jurors, juradosPendientes, saving, cargarRecientes }: Deps) {
  const toast = useToast()

  // ── Modal: designar jurado ─────────────────────────────────

  const modalJuradoAbierto = ref(false)
  const objetivoJurado = ref<JuradoPendiente | null>(null)
  const first = ref<string | number | null>(null)
  const second = ref<string | number | null>(null)
  const third = ref<string | number | null>(null)

  /** Los del área del tema van primero: así se eligen tribunales de la línea del estudiante. */
  const mismaArea = (area: string) => {
    const linea = objetivoJurado.value?.line.toLowerCase() ?? ''
    const a = area.toLowerCase()
    return !!a && !!linea && (linea.includes(a) || a.includes(linea))
  }

  const opcionesTribunal = computed<SelectOption[]>(() =>
    jurors.value
      .filter((a) => a.id !== objetivoJurado.value?.asesorId)
      .sort((x, y) => Number(mismaArea(y.area)) - Number(mismaArea(x.area)) || x.name.localeCompare(y.name, 'es'))
      .map((a) => ({ value: a.id, label: a.area ? `${a.name} · ${a.area}${mismaArea(a.area) ? ' ★' : ''}` : a.name })),
  )

  /** Opciones de un puesto: el docente ya elegido en otro puesto aparece deshabilitado. */
  const opcionesExcluyendo = (others: (string | number | null)[]) =>
    opcionesTribunal.value.map((o) => ({ ...o, disabled: others.some((id) => id !== null && id === o.value) }))
  const primerasOpciones = computed(() => opcionesExcluyendo([second.value, third.value]))
  const segundasOpciones = computed(() => opcionesExcluyendo([first.value, third.value]))
  const tercerasOpciones = computed(() => opcionesExcluyendo([first.value, second.value]))

  const detallesObjetivoJurado = computed<DescriptionItem[]>(() => {
    if (!objetivoJurado.value) return []
    return [
      { key: 'code', label: 'Expediente', value: objetivoJurado.value.code, icon: 'book-open' },
      { key: 'advisor', label: 'Asesor', value: objetivoJurado.value.advisor, icon: 'user-check' },
      { key: 'student', label: 'Estudiante', value: objetivoJurado.value.student, icon: 'graduation-cap' },
      { key: 'line', label: 'Línea', value: objetivoJurado.value.line, icon: 'tag' },
      { key: 'stage', label: 'Etapa', value: objetivoJurado.value.stage, icon: 'file-text' },
      { key: 'title', label: 'Tema', value: objetivoJurado.value.title, icon: 'book-open', full: true },
      { key: 'description', label: 'Descripción', value: objetivoJurado.value.description || '—', icon: 'file-text', full: true },
    ]
  })

  const miembrosJurado = computed(() => [first.value, second.value, third.value])

  const hayJuradoDuplicado = computed(() => {
    const chosen = miembrosJurado.value.filter((m): m is string => Boolean(m))
    return new Set(chosen).size !== chosen.length
  })

  const juradoCompleto = computed(() => miembrosJurado.value.every((m) => Boolean(m)))

  function abrirModalJurado(row: JuradoPendiente) {
    objetivoJurado.value = row
    first.value = null
    second.value = null
    third.value = null
    modalJuradoAbierto.value = true
  }

  async function confirmarJurado() {
    if (!objetivoJurado.value || !juradoCompleto.value || hayJuradoDuplicado.value || saving.value) return
    const target = objetivoJurado.value

    saving.value = true
    // Paso 1: designar. Si falla, no queda nada hecho.
    try {
      await asignarJurado(target.id, { juradoIds: miembrosJurado.value.map(String) })
    } catch (error) {
      toast.error('No se pudo designar el tribunal', { description: mensajeErrorApi(error), icon: 'x-circle' })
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
        description: `${target.code}: ${mensajeErrorApi(error)}`,
        icon: 'alert-triangle',
        duration: 12000,
        action: { label: 'Reintentar envío', onClick: () => void reintentarEnvio(target.id, target.stage, target.code) },
      })
    } finally {
      saving.value = false
    }

    juradosPendientes.value = juradosPendientes.value.filter((row) => row.id !== target.id)

    void cargarRecientes()
    modalJuradoAbierto.value = false
    if (enviado) toast.success('Tribunal designado y documento enviado', { description: target.code, icon: 'scale' })
  }

  /** Reintenta solo el envío del documento (el tribunal ya está designado). */
  async function reintentarEnvio(id: string, stage: JuradoPendiente['stage'], code: string) {
    try {
      await enviarAlJurado(id, stage)
      toast.success('Documento enviado al tribunal', { description: code, icon: 'scale' })
    } catch (error) {
      toast.error('Tampoco se pudo enviar', {
        description: mensajeErrorApi(error),
        icon: 'x-circle',
        action: { label: 'Reintentar envío', onClick: () => void reintentarEnvio(id, stage, code) },
      })
    }
  }

  return {
    modalJuradoAbierto,
    objetivoJurado,
    first,
    second,
    third,
    opcionesTribunal,
    primerasOpciones,
    segundasOpciones,
    tercerasOpciones,
    detallesObjetivoJurado,
    hayJuradoDuplicado,
    juradoCompleto,
    abrirModalJurado,
    confirmarJurado,
  }
}
