import { computed, onMounted, ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { asesorDe, avanceDe } from '@/models/tesis.mapper'
import { listarTesis } from '@/services/tesis.service'
import { listarCargaDocente, listarUsuarios } from '@/services/usuarios.service'
import type { Advisor, PendingAdvisor, PendingJury } from '@/models/vistas.model'
import { CERRADAS } from './designaciones.utils'

/** Todos los estudiantes, tengan o no tesis, para poder asignarles tutor por adelantado. */
export interface AssignmentStudent {
  id: string
  name: string
  code: string
  thesisId: string | null
  thesisCode: string | null
  thesisTitle: string | null
  hasAdvisor: boolean
}

/** Carga desde la API: carga docente, bandejas (sin asesor / sin jurado) y estudiantes asignables. */
export function useDesignacionesDatos() {
  const advisors = ref<Advisor[]>([])
  /** Docentes y jurados activos entre los que se elige el jurado. */
  const jurors = ref<{ id: string; name: string }[]>([])
  const capacity = ref(8)

  const withoutQuota = computed(() => advisors.value.filter((a) => a.load >= a.capacity).length)

  // ── Bandeja: propuestas sin asesor ─────────────────────────

  const pendingAdvisors = ref<PendingAdvisor[]>([])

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

  return {
    advisors,
    jurors,
    capacity,
    withoutQuota,
    pendingAdvisors,
    pendingJury,
    assignmentStudents,
    loading,
    loadError,
    loadAll,
  }
}
