import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { AppError } from '@/lib/apiErrorMessage'
import { aObservacion, aTarea } from '@/lib/tareas-api'
import {
  actualizarAsignacion,
  crearAsignacion,
  eliminarAsignacion,
  eliminarMaterialAsignacion,
  subirMaterialAsignacion,
} from '@/services/asignaciones.service'
import { listarAgenda } from '@/services/agenda.service'
import { listarObservaciones } from '@/services/observaciones.service'
import {
  descargarEntrega as descargarEntregaApi,
  listarTareas,
  revisarTarea,
} from '@/services/tareas.service'
import { listarTesis } from '@/services/tesis.service'
import type {
  Asignacion,
  DatosMaestra,
  Estudiante,
  EventoAsesor,
  Maestra,
} from '@/models/asesor.model'
import type { Observacion, Tarea } from '@/models/estudiante.model'
import type { EstadoTesis } from '@/models/tesis.model'

export type {
  Asignacion,
  DatosMaestra,
  Estudiante,
  EventoAsesor,
  Maestra,
} from '@/models/asesor.model'

export const useAsesorStore = defineStore('asesor', () => {
  const estudiantes = ref<Estudiante[]>([])
  const maestras = ref<Maestra[]>([])
  const observacionesLocales = ref<Observacion[]>([])
  const eventosFijos = ref<EventoAsesor[]>([])

  /** Con backend, las tareas de mis entregas (una por estudiante) llegan de la API. */
  const tareasApi = ref<Asignacion[]>([])
  const cargando = ref(false)
  const errorCarga = ref('')

  // ── Lecturas derivadas ───────────────────────────────────────

  const estudiantePorId = (id: string) => estudiantes.value.find((e) => e.id === id)

  const asignaciones = computed<Asignacion[]>(() => tareasApi.value)

  const asignacionesDe = (estudianteId: string) =>
    asignaciones.value.filter((a) => a.estudianteId === estudianteId)

  const ultimaEntrega = (t: Tarea) => t.entregas[t.entregas.length - 1]

  /** Entregas esperando revisión, la más antigua primero. */
  const porRevisar = computed(() =>
    asignaciones.value
      .filter((a) => a.tarea.estado === 'entregado' && ultimaEntrega(a.tarea))
      .sort((a, b) => new Date(ultimaEntrega(a.tarea).at).getTime() - new Date(ultimaEntrega(b.tarea).at).getTime()),
  )

  /** Tareas vencidas que el estudiante aún no entrega. */
  const vencidas = computed(() =>
    asignaciones.value.filter(
      (a) => (a.tarea.estado === 'pendiente' || a.tarea.estado === 'observado') && new Date(a.tarea.limite).getTime() < Date.now(),
    ),
  )

  const observacionesDe = (estudianteId: string): Observacion[] => {
    const ids = new Set(asignacionesDe(estudianteId).map((a) => a.tarea.id))
    return observacionesLocales.value
      .filter((o) => ids.has(o.tareaId))
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
  }

  const avanceDe = (estudianteId: string) => {
    const lista = asignacionesDe(estudianteId)
    return lista.length ? Math.round((lista.filter((a) => a.tarea.estado === 'aprobado').length / lista.length) * 100) : 0
  }

  const porRevisarDe = (estudianteId: string) => porRevisar.value.filter((a) => a.estudianteId === estudianteId).length

  const proximosEventos = computed(() =>
    [
      ...eventosFijos.value,
      ...maestras.value.map<EventoAsesor>((m) => ({
        id: `em-${m.id}`,
        titulo: `Vence: ${m.titulo}`,
        detalle: `${m.estudianteIds.length} estudiante${m.estudianteIds.length === 1 ? '' : 's'}`,
        at: m.limite,
        tipo: 'entrega',
      })),
    ]
      .filter((e) => new Date(e.at).getTime() >= Date.now())
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
  )

  // ── Entregas del asesor (crear · editar · eliminar) ──────────

  /**
   * Datos del formulario. En `materiales` van los archivos de ayuda que se conservan; los archivos
   * nuevos se pasan aparte como `File` (con backend se suben uno por uno).
   */

  /** Sube los archivos de ayuda de una entrega ya creada; si alguno falla, lo avisa al final. */
  async function subirMateriales(entregaId: string, archivos: File[]) {
    const fallidos: string[] = []
    for (const archivo of archivos) {
      try {
        await subirMaterialAsignacion(entregaId, archivo)
      } catch {
        fallidos.push(archivo.name)
      }
    }
    return fallidos
  }

  function avisarFallidos(fallidos: string[]) {
    if (fallidos.length) {
      throw new AppError(`La entrega se guardó, pero no se pudo subir: ${fallidos.join(', ')}.`)
    }
  }

  async function crearMaestra(datos: DatosMaestra, archivos: File[] = []) {
    const data = await crearAsignacion({
      title: datos.titulo,
      description: datos.descripcion,
      dueAt: datos.limite,
      thesisIds: datos.estudianteIds,
    })
    const fallidos = await subirMateriales(data.id, archivos)
    await cargar()
    avisarFallidos(fallidos)
  }

  async function editarMaestra(id: string, datos: DatosMaestra, archivos: File[] = []) {
    const m = maestras.value.find((x) => x.id === id)
    if (!m) return

    await actualizarAsignacion(id, {
      title: datos.titulo,
      description: datos.descripcion,
      dueAt: datos.limite,
      thesisIds: datos.estudianteIds,
    })
    const conservados = new Set((datos.materiales ?? []).map((x) => x.id))
    await Promise.all(
      (m.materiales ?? [])
        .filter((x) => !conservados.has(x.id))
        .map((x) => eliminarMaterialAsignacion(id, x.id)),
    )
    const fallidos = await subirMateriales(id, archivos)
    await cargar()
    avisarFallidos(fallidos)
  }

  async function eliminarMaestra(id: string) {
    await eliminarAsignacion(id)
    await cargar()
  }

  /** Cuántos estudiantes ya entregaron esta entrega maestra. */
  function entregadosDe(id: string) {
    return asignaciones.value.filter((a) => a.tarea.maestraId === id && a.tarea.entregas.length > 0).length
  }

  // ── Revisión de entregas ─────────────────────────────────────

  async function aprobar(a: Asignacion) {
    await revisarTarea(a.tarea.id, 'aprobado')
    await cargar()
  }

  async function observar(a: Asignacion, detalle: string) {
    await revisarTarea(a.tarea.id, 'observado', [detalle])
    await cargar()
  }

  /** Descarga (con el token) el archivo que subió el estudiante. */
  async function descargarEntrega(tareaId: string, entregaId: string): Promise<Blob> {
    return descargarEntregaApi(tareaId, entregaId)
  }

  // ── Carga desde la API ───────────────────────────────────────

  let docenteId = ''

  /** Mis estudiantes (tesis que asesoro), mis entregas con una tarea por estudiante, y mis observaciones. */
  async function cargar(miId?: string) {
    if (miId) docenteId = miId
    cargando.value = true
    errorCarga.value = ''
    try {
      const [tesis, tareas, observaciones, agenda] = await Promise.all([
        listarTesis(),
        listarTareas({ creadoPor: docenteId }),
        listarObservaciones({ creadoPor: docenteId }),
        listarAgenda(),
      ])

      // Los vencimientos de mis entregas ya salen de `maestras`: de la agenda tomo el resto.
      eventosFijos.value = agenda
        .filter((i) => i.kind !== 'entrega')
        .map<EventoAsesor>((i) => ({
          id: `${i.ref.type}-${i.id}`,
          titulo: i.title,
          detalle: i.thesis ? `${i.thesis.studentName} · ${i.detail || i.thesis.code}` : i.detail,
          at: i.startsAt,
          tipo: i.kind,
        }))

      estudiantes.value = tesis
        .filter((t) => t.tutores.some((x) => x.id === docenteId))
        .map<Estudiante>((t) => ({
          id: t.id,
          nombre: t.estudiante.nombre,
          codigo: t.estudiante.codigoEstudiante ?? '',
          tesis: t.titulo,
          etapa: t.estado as EstadoTesis,
        }))

      // Una «entrega maestra» agrupa las tareas que comparten entrega.
      const grupos = new Map<string, Maestra>()
      for (const t of tareas) {
        let m = grupos.get(t.assignment.id)
        if (!m) {
          m = {
            id: t.assignment.id,
            titulo: t.assignment.title,
            descripcion: t.assignment.description,
            limite: t.dueAt,
            publicada: t.assignment.createdAt,
            materiales: aTarea(t).materiales,
            estudianteIds: [],
          }
          grupos.set(m.id, m)
        }
        m.estudianteIds.push(t.thesis.id)
      }
      maestras.value = [...grupos.values()].sort(
        (a, b) => new Date(b.publicada ?? b.limite).getTime() - new Date(a.publicada ?? a.limite).getTime(),
      )

      tareasApi.value = tareas.map((t) => ({ estudianteId: t.thesis.id, tarea: aTarea(t) }))
      observacionesLocales.value = observaciones.map(aObservacion)
    } catch {
      errorCarga.value = 'No pudimos cargar tus estudiantes y entregas. Inténtalo de nuevo.'
    } finally {
      cargando.value = false
    }
  }

  /** Vacía lo cargado (al cerrar sesión, para que no lo vea la siguiente persona). */
  function reiniciar() {
    docenteId = ''
    estudiantes.value = []
    maestras.value = []
    tareasApi.value = []
    observacionesLocales.value = []
    eventosFijos.value = []
  }

  /** Entregas ya revisadas (aprobadas u observadas), la más reciente primero. */
  const revisadas = computed(() =>
    asignaciones.value
      .filter((a) => (a.tarea.estado === 'aprobado' || a.tarea.estado === 'observado') && a.tarea.entregas.length)
      .sort((a, b) => new Date(ultimaEntrega(b.tarea).at).getTime() - new Date(ultimaEntrega(a.tarea).at).getTime()),
  )

  return {
    estudiantes,
    maestras,
    observacionesLocales,
    estudiantePorId,
    asignaciones,
    asignacionesDe,
    ultimaEntrega,
    porRevisar,
    vencidas,
    observacionesDe,
    avanceDe,
    porRevisarDe,
    proximosEventos,
    crearMaestra,
    editarMaestra,
    eliminarMaestra,
    entregadosDe,
    aprobar,
    observar,
    descargarEntrega,
    revisadas,
    cargando,
    errorCarga,
    cargar,
    reiniciar,
  }
})
