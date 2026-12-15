import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { asignarTutorAEstudiante } from '@/services/usuarios.service'
import { useToast, type SelectOption } from '@/ui'
import type { AsesorCarga, AsesorPendiente } from '@/models/vistas.model'
import type { EstudianteAsignacion } from './useDesignacionesDatos'
import type { DesignacionesSesion } from './useDesignacionesSesion'

interface Deps extends DesignacionesSesion {
  advisors: Ref<AsesorCarga[]>
  asesoresPendientes: Ref<AsesorPendiente[]>
  estudiantesAsignacion: Ref<EstudianteAsignacion[]>
  opcionesAsesor: ComputedRef<SelectOption[]>
}

/** Modal para asignar un mismo tutor a varios estudiantes a la vez (tengan o no tesis). */
export function useAsignarTutorLote({
  advisors,
  asesoresPendientes,
  estudiantesAsignacion,
  opcionesAsesor,
  cargarRecientes,
}: Deps) {
  const toast = useToast()

  // ── Modal: asignar tutor en lote ───────────────────────────

  const modalTutorMasivoAbierto = ref(false)
  const tutorMasivoId = ref<string | number | null>(null)
  const estudianteIdsMasivo = ref<(string | number)[]>([])
  const busquedaMasiva = ref('')
  const guardandoMasivo = ref(false)

  const opcionesTutorMasivo = opcionesAsesor

  const estudiantesMasivosFiltrados = computed(() => {
    const term = busquedaMasiva.value.trim().toLowerCase()
    if (!term) return estudiantesAsignacion.value
    return estudiantesAsignacion.value.filter(
      (student) =>
        student.name.toLowerCase().includes(term) || student.code.toLowerCase().includes(term),
    )
  })

  const estudiantesMasivosSeleccionables = computed(() => estudiantesMasivosFiltrados.value.filter((s) => !s.tieneAsesor))

  const todosMasivosSeleccionados = computed(
    () =>
      estudiantesMasivosSeleccionables.value.length > 0 &&
      estudiantesMasivosSeleccionables.value.every((student) => estudianteIdsMasivo.value.includes(student.id)),
  )

  const algunosMasivosSeleccionados = computed(() => {
    const selected = estudiantesMasivosSeleccionables.value.filter((student) =>
      estudianteIdsMasivo.value.includes(student.id),
    ).length
    return selected > 0 && selected < estudiantesMasivosSeleccionables.value.length
  })

  const estudiantesTutorSeleccionados = computed(() =>
    estudiantesAsignacion.value.filter((student) => estudianteIdsMasivo.value.includes(student.id)),
  )

  const tutorMasivo = computed(() => advisors.value.find((a) => a.id === tutorMasivoId.value))

  const bulkRemainingQuota = computed(() => {
    const found = tutorMasivo.value
    return found ? Math.max(0, found.capacity - found.load) : 0
  })

  const bulkNeedsMoreQuota = computed(
    () => Boolean(tutorMasivo.value) && estudiantesTutorSeleccionados.value.length > bulkRemainingQuota.value,
  )

  function alternarTodosMasivos(checked: boolean | (string | number)[]) {
    estudianteIdsMasivo.value =
      checked === true || (Array.isArray(checked) && checked.length)
        ? estudiantesMasivosSeleccionables.value.map((student) => student.id)
        : []
  }

  function abrirModalTutorMasivo() {
    tutorMasivoId.value = null
    estudianteIdsMasivo.value = []
    busquedaMasiva.value = ''
    modalTutorMasivoAbierto.value = true
  }

  async function confirmarTutorMasivo() {
    if (!tutorMasivo.value || !estudiantesTutorSeleccionados.value.length || guardandoMasivo.value) return
    const tutor = tutorMasivo.value
    const targets = [...estudiantesTutorSeleccionados.value]

    guardandoMasivo.value = true
    const done: EstudianteAsignacion[] = []
    const failed: { row: EstudianteAsignacion; message: string }[] = []

    for (const target of targets) {
      try {
        await asignarTutorAEstudiante(target.id, tutor.id)
        done.push(target)
      } catch (error) {
        failed.push({ row: target, message: mensajeErrorApi(error) })
      }
    }

    if (done.length) {
      const doneIds = new Set(done.map((student) => student.id))
      const doneTheses = new Set(done.map((student) => student.tesisId).filter((id): id is string => Boolean(id)))
      for (const student of estudiantesAsignacion.value) {
        if (doneIds.has(student.id)) student.tieneAsesor = true
      }
      asesoresPendientes.value = asesoresPendientes.value.filter((row) => !doneTheses.has(row.id))
      estudianteIdsMasivo.value = estudianteIdsMasivo.value.filter((id) => !doneIds.has(String(id)))
      tutor.load += done.length
      void cargarRecientes()
    }

    guardandoMasivo.value = false

    if (!failed.length) {
      modalTutorMasivoAbierto.value = false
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
    modalTutorMasivoAbierto,
    tutorMasivoId,
    estudianteIdsMasivo,
    busquedaMasiva,
    estudiantesMasivosFiltrados,
    estudiantesMasivosSeleccionables,
    guardandoMasivo,
    opcionesTutorMasivo,
    todosMasivosSeleccionados,
    algunosMasivosSeleccionados,
    estudiantesTutorSeleccionados,
    tutorMasivo,
    bulkRemainingQuota,
    bulkNeedsMoreQuota,
    alternarTodosMasivos,
    abrirModalTutorMasivo,
    confirmarTutorMasivo,
  }
}
