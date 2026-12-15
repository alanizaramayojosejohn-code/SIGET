import { aObservaciones, aTarea } from '@/models/tarea.mapper'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ErrorApp } from '@/lib/mensajeErrorApi'
import {
  actualizarAsignacion,
  crearAsignacion,
  eliminarAsignacion,
  eliminarMaterialAsignacion,
  subirMaterialAsignacion,
} from '@/services/asignaciones.service'
import { listarAgenda } from '@/services/agenda.service'
import { descargarAvance as descargarAvanceApi, obtenerDocumentos } from '@/services/documentos.service'
import { listarTareas } from '@/services/tareas.service'
import { listarTesis } from '@/services/tesis.service'
import type {
  Asignacion,
  DatosMaestra,
  EstadoEntrega,
  Estudiante,
  EventoAsesor,
  Maestra,
  PorRevisar,
} from '@/models/asesor.model'
import type { TesisDocumentosApi } from '@/models/documento.model'
import type { Observacion, Tarea } from '@/models/estudiante.model'
import type { EstadoTesis } from '@/models/tesis.model'

export const useAsesorStore = defineStore('asesor', () => {
  const estudiantes = ref<Estudiante[]>([])
  const maestras = ref<Maestra[]>([])
  const observacionesLocales = ref<Observacion[]>([])
  const eventosFijos = ref<EventoAsesor[]>([])

  /** Documentos de etapa de cada estudiante (por id de tesis): perfil y proyecto con sus avances. */
  const documentos = ref<Record<string, TesisDocumentosApi>>({})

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

  /** Título de la entrega programada con esa tarea, si existe. */
  const tareaPorId = (id: string | null | undefined) =>
    id ? tareasApi.value.find((t) => t.tarea.id === id)?.tarea : undefined

  const documentosDe = (estudianteId: string) => documentos.value[estudianteId]

  /** Estudiantes con un tema propuesto que espera la decisión del asesor. */
  const temasPorAprobar = computed(() => estudiantes.value.filter((e) => e.etapa === 'propuesta'))

  /**
   * Bandeja única, el más antiguo primero y un ítem por estudiante y documento: su avance pendiente más
   * reciente (libre o programado), con cuántos anteriores siguen sin revisar, y los temas que esperan su
   * decisión.
   */
  const porRevisar = computed<PorRevisar[]>(() => {
    const lista: PorRevisar[] = temasPorAprobar.value.map((e) => ({
      estudianteId: e.id,
      estudiante: e.nombre,
      tipo: 'tema',
      anterioresPendientes: 0,
      fecha: e.registrado,
    }))
    for (const e of estudiantes.value) {
      const docs = documentos.value[e.id]
      if (!docs) continue
      for (const doc of [docs.perfil, docs.proyecto]) {
        // Solo se revisa lo de una etapa que se sigue trabajando.
        if (!doc || !['en_desarrollo', 'observado_jurado'].includes(doc.estado)) continue
        const pendientes = doc.avances
          .filter((a) => a.estadoRevision === 'pendiente')
          .sort((x, y) => new Date(x.subidoEn).getTime() - new Date(y.subidoEn).getTime())
        const ultimo = pendientes[pendientes.length - 1]
        if (!ultimo) continue
        lista.push({
          estudianteId: e.id,
          estudiante: e.nombre,
          tipo: doc.tipo,
          avance: ultimo,
          estadoDocumento: doc.estado,
          entrega: tareaPorId(ultimo.tareaId)?.titulo,
          anterioresPendientes: pendientes.length - 1,
          fecha: ultimo.subidoEn,
        })
      }
    }
    return lista.sort((x, y) => new Date(x.fecha).getTime() - new Date(y.fecha).getTime())
  })

  /** Una tarea sin entregar cuya fecha límite ya pasó. */
  const estaVencida = (t: Tarea) =>
    (t.estado === 'pendiente' || t.estado === 'observado') && new Date(t.limite).getTime() < Date.now()

  /** Tareas vencidas que el estudiante aún no entrega. */
  const vencidas = computed(() => asignaciones.value.filter((a) => estaVencida(a.tarea)))

  const observacionesDe = (estudianteId: string): Observacion[] => {
    const ids = new Set(asignacionesDe(estudianteId).map((a) => a.tarea.id))
    return observacionesLocales.value
      .filter((o) => ids.has(o.tareaId))
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
  }

  /** Cuántos ítems de la bandeja son de este estudiante. */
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
      throw new ErrorApp(`La entrega se guardó, pero no se pudo subir: ${fallidos.join(', ')}.`)
    }
  }

  async function crearMaestra(datos: DatosMaestra, archivos: File[] = []) {
    const data = await crearAsignacion({
      titulo: datos.titulo,
      descripcion: datos.descripcion,
      venceEn: datos.limite,
      tesisIds: datos.estudianteIds,
    })
    const fallidos = await subirMateriales(data.id, archivos)
    await cargar()
    avisarFallidos(fallidos)
  }

  async function editarMaestra(id: string, datos: DatosMaestra, archivos: File[] = []) {
    const m = maestras.value.find((x) => x.id === id)
    if (!m) return

    await actualizarAsignacion(id, {
      titulo: datos.titulo,
      descripcion: datos.descripcion,
      venceEn: datos.limite,
      tesisIds: datos.estudianteIds,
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

  /** Quién entregó, quién falta y quién está atrasado en una entrega maestra. */
  function estadoEntregaDe(id: string): EstadoEntrega {
    const estado: EstadoEntrega = { entregaron: [], faltan: [], atrasados: [] }
    for (const a of asignaciones.value) {
      if (a.tarea.maestraId !== id) continue
      const e = estudiantePorId(a.estudianteId)
      if (!e) continue
      if (a.tarea.entregas.length > 0) estado.entregaron.push(e)
      else if (new Date(a.tarea.limite).getTime() < Date.now()) estado.atrasados.push(e)
      else estado.faltan.push(e)
    }
    return estado
  }

  // ── Archivos ─────────────────────────────────────────────────

  /** Descarga (con el token) el archivo de un avance. */
  async function descargarAvance(avanceId: string): Promise<Blob> {
    return descargarAvanceApi(avanceId)
  }

  // ── Carga desde la API ───────────────────────────────────────

  let docenteId = ''

  /** Mis estudiantes (tesis que asesoro), mis entregas con una tarea por estudiante, y mis observaciones. */
  async function cargar(miId?: string) {
    if (miId) docenteId = miId
    cargando.value = true
    errorCarga.value = ''
    try {
      const [tesis, tareas, agenda] = await Promise.all([
        listarTesis(),
        listarTareas({ creadoPor: docenteId }),
        listarAgenda(),
      ])

      // Los vencimientos de mis entregas ya salen de `maestras`: de la agenda tomo el resto.
      eventosFijos.value = agenda
        .filter((i) => i.tipo !== 'entrega')
        .map<EventoAsesor>((i) => ({
          id: `${i.ref.tipo}-${i.id}`,
          titulo: i.titulo,
          detalle: i.tesis ? `${i.tesis.nombreEstudiante} · ${i.detalle || i.tesis.codigo}` : i.detalle,
          at: i.iniciaEn,
          tipo: i.tipo,
        }))

      estudiantes.value = tesis
        .filter((t) => t.tutores.some((x) => x.id === docenteId))
        .map<Estudiante>((t) => ({
          id: t.id,
          nombre: t.estudiante.nombre,
          codigo: t.estudiante.codigoEstudiante ?? '',
          tesis: t.titulo,
          etapa: t.estado as EstadoTesis,
          registrado: t.creadoEn,
          observacionTema: t.observacionTema || undefined,
        }))

      // Una «entrega maestra» agrupa las tareas que comparten entrega.
      const grupos = new Map<string, Maestra>()
      for (const t of tareas) {
        let m = grupos.get(t.asignacion.id)
        if (!m) {
          m = {
            id: t.asignacion.id,
            titulo: t.asignacion.titulo,
            descripcion: t.asignacion.descripcion,
            limite: t.venceEn,
            publicada: t.asignacion.creadoEn,
            materiales: aTarea(t).materiales,
            estudianteIds: [],
          }
          grupos.set(m.id, m)
        }
        m.estudianteIds.push(t.tesis.id)
      }
      maestras.value = [...grupos.values()].sort(
        (a, b) => new Date(b.publicada ?? b.limite).getTime() - new Date(a.publicada ?? a.limite).getTime(),
      )

      tareasApi.value = tareas.map((t) => ({ estudianteId: t.tesis.id, tarea: aTarea(t) }))
      observacionesLocales.value = tareas.flatMap(aObservaciones)

      // Documentos de etapa de cada estudiante con tema aprobado (alimentan «por revisar»).
      const conDocumentos = estudiantes.value.filter((e) => !['propuesta', 'observada'].includes(e.etapa))
      const respuestas = await Promise.allSettled(conDocumentos.map((e) => obtenerDocumentos(e.id)))
      documentos.value = Object.fromEntries(
        respuestas.flatMap((r, i) => (r.status === 'fulfilled' ? [[conDocumentos[i].id, r.value] as const] : [])),
      )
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
    documentos.value = {}
  }

  return {
    estudiantes,
    maestras,
    observacionesLocales,
    estudiantePorId,
    asignaciones,
    asignacionesDe,
    ultimaEntrega,
    porRevisar,
    temasPorAprobar,
    documentos,
    documentosDe,
    tareaPorId,
    vencidas,
    estaVencida,
    observacionesDe,
    porRevisarDe,
    proximosEventos,
    crearMaestra,
    editarMaestra,
    eliminarMaestra,
    entregadosDe,
    estadoEntregaDe,
    descargarAvance,
    cargando,
    errorCarga,
    cargar,
    reiniciar,
  }
})
