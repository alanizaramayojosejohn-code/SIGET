import { computed, ref, type Ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { asignarTutor } from '@/services/usuarios.service'
import { useToast, type DescriptionItem, type SelectOption } from '@/ui'
import type { AsesorCarga, AsesorPendiente } from '@/models/vistas.model'
import type { DesignacionesSesion } from './useDesignacionesSesion'

interface Deps extends DesignacionesSesion {
  advisors: Ref<AsesorCarga[]>
  asesoresPendientes: Ref<AsesorPendiente[]>
  saving: Ref<boolean>
}

/** Modal para asignar el asesor a una propuesta sin asesor. */
export function useAsignarAsesor({ advisors, asesoresPendientes, saving, cargarRecientes }: Deps) {
  const toast = useToast()

  // ── Modal: asignar asesor ──────────────────────────────────

  const modalAsesorAbierto = ref(false)
  const objetivoAsesor = ref<AsesorPendiente | null>(null)
  const asesorSeleccionado = ref<string | number | null>(null)

  const opcionesAsesor = computed<SelectOption[]>(() =>
    advisors.value.map((a) => ({
      value: a.id,
      label: `${a.name} · ${a.load}/${a.capacity}${a.load >= a.capacity ? ' (sin cupo)' : ''}`,
      // El servidor rechaza siempre al docente sin cupo: no se ofrece como opción.
      disabled: a.load >= a.capacity,
    })),
  )

  const detallesObjetivoAsesor = computed<DescriptionItem[]>(() => {
    if (!objetivoAsesor.value) return []
    return [
      { key: 'code', label: 'Expediente', value: objetivoAsesor.value.code, icon: 'book-open' },
      { key: 'line', label: 'Línea', value: objetivoAsesor.value.line, icon: 'tag' },
      { key: 'student', label: 'Estudiante', value: objetivoAsesor.value.student, icon: 'graduation-cap' },
      { key: 'title', label: 'Tema', value: objetivoAsesor.value.title, icon: 'file-text', full: true },
    ]
  })

  function abrirModalAsesor(row: AsesorPendiente) {
    objetivoAsesor.value = row
    asesorSeleccionado.value = null
    modalAsesorAbierto.value = true
  }

  async function confirmarAsesor() {
    if (!objetivoAsesor.value || !asesorSeleccionado.value || saving.value) return
    const target = objetivoAsesor.value
    const advisor = advisors.value.find((a) => a.id === asesorSeleccionado.value)
    if (!advisor) return

    saving.value = true
    try {
      await asignarTutor(target.id, advisor.id)
    } catch (error) {
      toast.error('No se pudo asignar el asesor', { description: mensajeErrorApi(error), icon: 'x-circle' })
      return
    } finally {
      saving.value = false
    }

    advisor.load += 1
    asesoresPendientes.value = asesoresPendientes.value.filter((row) => row.id !== target.id)

    void cargarRecientes()
    modalAsesorAbierto.value = false
    toast.success('Asesor asignado', { description: `${target.code} · ${advisor.name}`, icon: 'user-check' })
  }

  return {
    modalAsesorAbierto,
    objetivoAsesor,
    asesorSeleccionado,
    opcionesAsesor,
    detallesObjetivoAsesor,
    abrirModalAsesor,
    confirmarAsesor,
  }
}
