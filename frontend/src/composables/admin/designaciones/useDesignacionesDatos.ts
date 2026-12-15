import { computed, onMounted, ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { asesorDe, avanceDe } from '@/models/tesis.mapper'
import { listarTesis } from '@/services/tesis.service'
import { listarCargaDocente, listarUsuarios } from '@/services/usuarios.service'
import type { AsesorCarga, AsesorPendiente, JuradoPendiente } from '@/models/vistas.model'
import { CERRADAS } from './designaciones.utils'

/** Todos los estudiantes, tengan o no tesis, para poder asignarles tutor por adelantado. */
export interface EstudianteAsignacion {
  id: string
  name: string
  code: string
  tesisId: string | null
  codigoTesis: string | null
  tituloTesis: string | null
  tieneAsesor: boolean
}

/** Carga desde la API: carga docente, bandejas (sin asesor / sin jurado) y estudiantes asignables. */
export function useDesignacionesDatos() {
  const advisors = ref<AsesorCarga[]>([])
  /** Docentes y jurados activos entre los que se elige el jurado. */
  const jurors = ref<{ id: string; name: string; area: string }[]>([])
  const capacity = ref(8)

  const withoutQuota = computed(() => advisors.value.filter((a) => a.load >= a.capacity).length)

  // ── Bandeja: propuestas sin asesor ─────────────────────────

  const asesoresPendientes = ref<AsesorPendiente[]>([])

  /** Código de cada tesis por id: sirve para rotular el historial de designaciones. */
  const codigosTesis = ref(new Map<string, string>())

  const estudiantesAsignacion = ref<EstudianteAsignacion[]>([])

  // ── Bandeja: expedientes sin jurado ────────────────────────

  const juradosPendientes = ref<JuradoPendiente[]>([])

  // ── Carga desde la API ─────────────────────────────────────

  const loading = ref(true)
  const errorDeCarga = ref('')

  async function cargarTodo() {
    loading.value = true
    errorDeCarga.value = ''
    try {
      // Una sola carga de tesis y de usuarios: las bandejas se derivan de ellas en el cliente.
      const [load, todosUsuarios, tesis] = await Promise.all([listarCargaDocente(), listarUsuarios(), listarTesis()])
      const tieneRol = (u: { rol: string; rolesExtra?: string[] }, roles: string[]) =>
        [u.rol, ...(u.rolesExtra ?? [])].some((r) => roles.includes(r))
      const users = todosUsuarios.filter((u) => tieneRol(u, ['docente', 'jurado']))
      const estudiantes = todosUsuarios.filter((u) => u.rol === 'universitario')
      const sinAsesor = tesis.filter((t) => !asesorDe(t))
      codigosTesis.value = new Map(tesis.map((t) => [t.id, t.codigo]))
      capacity.value = load.capacidad
      advisors.value = load.datos.map((a) => ({
        id: a.id,
        name: a.nombre,
        area: a.area ?? '—',
        load: a.carga,
        capacity: a.capacidad,
      }))
      jurors.value = users.filter((u) => u.activo).map((u) => ({ id: u.id, name: u.nombre, area: u.area ?? '' }))
      asesoresPendientes.value = sinAsesor
        .filter((t) => !CERRADAS.includes(t.estado))
        .map((t) => ({
          id: t.id,
          code: t.codigo,
          title: t.titulo,
          student: t.estudiante.nombre,
          studentCode: t.estudiante.codigoEstudiante ?? '—',
          line: t.linea,
          registradoEn: t.creadoEn,
        }))
      // Perfiles (o proyectos) que ya pasaron al asesor y esperan que se designen los tribunales.
      juradosPendientes.value = tesis
        .filter((t) => t.documentos.some((d) => d.estado === 'en_designacion'))
        .map((t) => ({
        id: t.id,
        code: t.codigo,
        title: t.titulo,
        student: t.estudiante.nombre,
        advisor: asesorDe(t)?.nombre ?? 'Sin asesor',
        asesorId: asesorDe(t)?.id ?? '',
        progress: avanceDe(t.estado),
        since: t.actualizadoEn,
        line: t.linea,
        description: t.descripcion,
        stage: t.documentos.find((d) => d.estado === 'en_designacion')!.tipo,
      }))
      const tesisPorEstudiante = new Map(tesis.map((t) => [t.estudiante.id, t]))
      estudiantesAsignacion.value = estudiantes
        .filter((u) => u.activo)
        .map((u) => {
          const t = tesisPorEstudiante.get(u.id)
          return {
            id: u.id,
            name: u.nombre,
            code: u.codigoEstudiante ?? '—',
            tesisId: t?.id ?? null,
            codigoTesis: t?.codigo ?? null,
            tituloTesis: t?.titulo ?? null,
            tieneAsesor: Boolean(t && asesorDe(t)),
          }
        })
        .sort(
          (a, b) =>
            Number(a.tieneAsesor) - Number(b.tieneAsesor) || a.name.localeCompare(b.name, 'es'),
        )
    } catch (error) {
      errorDeCarga.value = mensajeErrorApi(error, 'No se pudieron cargar las designaciones.')
    } finally {
      loading.value = false
    }
  }

  onMounted(cargarTodo)

  return {
    advisors,
    jurors,
    codigosTesis,
    capacity,
    withoutQuota,
    asesoresPendientes,
    juradosPendientes,
    estudiantesAsignacion,
    loading,
    errorDeCarga,
    cargarTodo,
  }
}
