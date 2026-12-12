import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { errorStatus } from '@/lib/apiErrorMessage'
import { aObservaciones, aTarea, type TareaApi } from '@/lib/tareas-api'
import type { InformeApi, TesisApiCompleta } from '@/lib/tesis-api'
import { listarAgenda } from '@/services/agenda.service'
import { resolverObservacion as resolverObservacionApi } from '@/services/observaciones.service'
import {
  descargarMaterial as descargarMaterialApi,
  listarTareas,
  obtenerTarea,
  subirEntrega,
} from '@/services/tareas.service'
import {
  descargarInforme as descargarInformeApi,
  listarInformes,
  obtenerMiTesis,
  subirInforme as subirInformeApi,
} from '@/services/tesis.service'
import { listarMisAsesores } from '@/services/usuarios.service'
import type { BadgeTone, IconName } from '@/ui'
import type {
  Evento,
  EventoTipo,
  Material,
  Observacion,
  Tarea,
  TareaEstado,
  Tutor,
} from '@/models/estudiante.model'

export type {
  Entrega,
  Evento,
  EventoTipo,
  Material,
  Observacion,
  Tarea,
  TareaEstado,
  Tutor,
} from '@/models/estudiante.model'

export const tareaEstadoMeta: Record<TareaEstado, { label: string; tone: BadgeTone; icon: IconName }> = {
  pendiente: { label: 'Pendiente', tone: 'neutral', icon: 'clock' },
  entregado: { label: 'En revisión', tone: 'info', icon: 'send' },
  observado: { label: 'Con observaciones', tone: 'warning', icon: 'alert-triangle' },
  aprobado: { label: 'Aprobado', tone: 'success', icon: 'check-circle' },
}

export const eventoTipoMeta: Record<EventoTipo, { label: string; tone: BadgeTone; icon: IconName }> = {
  entrega: { label: 'Entrega', tone: 'accent', icon: 'upload' },
  reunion: { label: 'Reunión', tone: 'teal', icon: 'users' },
  hito: { label: 'Hito', tone: 'violet', icon: 'flag' },
  sustentacion: { label: 'Defensa', tone: 'primary', icon: 'calendar-check' },
}

export const useEstudianteStore = defineStore('estudiante', () => {
  const tutores = ref<Tutor[]>([])
  /** Tutores asignados antes de registrar la tesis (aún no hay tesis a la que pertenecer). */
  const tutoresReservados = ref<Tutor[]>([])
  const tareas = ref<Tarea[]>([])
  const observaciones = ref<Observacion[]>([])
  const eventos = ref<Evento[]>([])

  /** Mi tesis (con tutores, jurado y última versión del informe). `null` si aún no tengo una registrada. */
  const tesis = ref<TesisApiCompleta | null>(null)

  /** Versiones del informe final, de la más reciente a la más antigua. */
  const informes = ref<InformeApi[]>([])

  const cargando = ref(false)
  const errorCarga = ref('')

  // ── Lecturas derivadas ───────────────────────────────────────

  const tutorPorId = (id: string) => tutores.value.find((t) => t.id === id)
  const tareaPorId = (id: string) => tareas.value.find((t) => t.id === id)
  const tareasDeTutor = (tutorId: string) => tareas.value.filter((t) => t.tutorId === tutorId)
  const observacionesDeTutor = (tutorId: string) =>
    observaciones.value.filter((o) => o.tutorId === tutorId)

  const porLimite = (a: Tarea, b: Tarea) => new Date(a.limite).getTime() - new Date(b.limite).getTime()

  /** Lo que el estudiante aún debe entregar o corregir, lo más urgente primero. */
  const pendientes = computed(() =>
    tareas.value.filter((t) => t.estado === 'pendiente' || t.estado === 'observado').sort(porLimite),
  )

  const entregadas = computed(() =>
    tareas.value.filter((t) => t.estado === 'entregado' || t.estado === 'aprobado'),
  )

  const observacionesAbiertas = computed(() => observaciones.value.filter((o) => !o.resuelta))

  const proximosEventos = computed(() =>
    eventos.value
      .filter((e) => new Date(e.at).getTime() >= Date.now())
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
  )

  const avance = computed(() =>
    tareas.value.length
      ? Math.round((tareas.value.filter((t) => t.estado === 'aprobado').length / tareas.value.length) * 100)
      : 0,
  )

  // ── Carga desde la API ───────────────────────────────────────

  const cargoTutor: Record<string, string> = {
    asesor: 'Asesor principal',
    coasesor: 'Co-asesor',
    metodologo: 'Metodólogo',
  }

  /**
   * Tutores: los asignados a mi tesis (con cargo, área y correo) y, por si acaso, los docentes
   * que me crearon tareas sin ser tutores formales.
   */
  function armarTutores(origen: TareaApi[]) {
    const vistos = new Map<string, Tutor>()
    for (const t of tutoresReservados.value) vistos.set(t.id, t)
    for (const t of tesis.value?.tutores ?? []) {
      vistos.set(t.id, { id: t.id, nombre: t.nombre, cargo: cargoTutor[t.rol] ?? 'Tutor', area: t.area ?? '', email: t.correo })
    }
    for (const t of origen) {
      if (!vistos.has(t.tutor.id)) {
        vistos.set(t.tutor.id, { id: t.tutor.id, nombre: t.tutor.name, cargo: 'Tutor', area: '', email: '' })
      }
    }
    tutores.value = [...vistos.values()]
  }

  /** Mi cronograma: reuniones, hitos, vencimientos de mis tareas y mi defensa. */
  async function cargarAgenda() {
    try {
      eventos.value = (await listarAgenda()).map<Evento>((i) => ({
        id: `${i.ref.type}-${i.id}`,
        titulo: i.title,
        detalle: i.detail,
        at: i.startsAt,
        tipo: i.kind,
        lugar: i.location ?? undefined,
      }))
    } catch {
      /* el panel sigue funcionando sin cronograma */
    }
  }

  /** Reemplaza una tarea (y sus observaciones) con lo que devuelve el detalle de la API. */
  function aplicarDetalle(detalle: TareaApi) {
    const nueva = aTarea(detalle)
    const i = tareas.value.findIndex((t) => t.id === nueva.id)
    if (i >= 0) {
      // Conserva las vistas previas ya descargadas de las imágenes.
      const urls = new Map((tareas.value[i].materiales ?? []).map((m) => [m.id, m.url]))
      nueva.materiales = (nueva.materiales ?? []).map((m) => ({ ...m, url: urls.get(m.id) }))
      tareas.value[i] = nueva
    } else {
      tareas.value.push(nueva)
    }
    observaciones.value = [
      ...observaciones.value.filter((o) => o.tareaId !== nueva.id),
      ...aObservaciones(detalle),
    ]
  }

  async function cargarTarea(id: string) {
    aplicarDetalle(await obtenerTarea(id))
  }

  let tareasApi: TareaApi[] = []

  async function cargarTareas() {
    cargando.value = true
    errorCarga.value = ''
    try {
      const lista = await listarTareas({ limite: 100 })
      tareas.value = lista.map(aTarea)
      observaciones.value = []
      tareasApi = lista
      armarTutores(lista)
      // El listado solo trae cuántas observaciones hay: se piden las de las tareas que las tienen.
      await Promise.all(lista.filter((t) => t.openObservations > 0).map((t) => cargarTarea(t.id)))
    } catch {
      errorCarga.value = 'No pudimos cargar tus tareas. Inténtalo de nuevo.'
    } finally {
      cargando.value = false
    }
  }

  // ── Tesis e informe final ────────────────────────────────────

  const cargandoTesis = ref(false)
  const errorTesis = ref('')

  /** Mi tesis y las versiones de su informe final. */
  async function cargarTesis() {
    cargandoTesis.value = true
    errorTesis.value = ''
    try {
      const data = await obtenerMiTesis()
      tesis.value = data
      tutoresReservados.value = []
      armarTutores(tareasApi)
      informes.value = await listarInformes(data.id)
    } catch (error) {
      tesis.value = null
      informes.value = []
      // 404: el estudiante aún no tiene tesis registrada; no es un error de carga.
      if (errorStatus(error) === 404) {
        try {
          tutoresReservados.value = (await listarMisAsesores()).map((t) => ({
            id: t.id,
            nombre: t.nombre,
            cargo: cargoTutor[t.rol] ?? 'Tutor',
            area: t.area ?? '',
            email: t.correo,
          }))
        } catch {
          tutoresReservados.value = []
        }
        armarTutores(tareasApi)
      } else {
        errorTesis.value = 'No pudimos cargar tu tesis. Inténtalo de nuevo.'
      }
    } finally {
      cargandoTesis.value = false
    }
  }

  /** Sube una nueva versión del informe final. */
  async function subirInforme(archivo: File, comentario: string) {
    if (!tesis.value) return
    await subirInformeApi(tesis.value.id, archivo, comentario)
    await cargarTesis()
  }

  /** Descarga (con el token) una versión del informe final. */
  async function descargarInforme(informeId: string): Promise<Blob> {
    return descargarInformeApi(tesis.value!.id, informeId)
  }

  /** Vacía lo cargado (al cerrar sesión, para que no lo vea la siguiente persona). */
  function reiniciar() {
    tutores.value = []
    tutoresReservados.value = []
    tareas.value = []
    observaciones.value = []
    eventos.value = []
    tesis.value = null
    informes.value = []
    tareasApi = []
  }

  /** Descarga (con el token) un archivo de ayuda de la tarea. */
  async function descargarMaterial(tareaId: string, material: Material): Promise<Blob> {
    return descargarMaterialApi(tareaId, material.id)
  }

  /** Baja las imágenes de ayuda para mostrarlas como vista previa (un `<img>` no envía el token). */
  async function cargarVistasPrevias(tareaId: string) {
    const tarea = tareaPorId(tareaId)
    if (!tarea) return
    await Promise.all(
      (tarea.materiales ?? [])
        .filter((m) => m.tipo === 'imagen' && !m.url)
        .map(async (m) => {
          try {
            m.url = URL.createObjectURL(await descargarMaterial(tareaId, m))
          } catch {
            /* sin vista previa: se muestra el icono */
          }
        }),
    )
  }

  // ── Acciones ─────────────────────────────────────────────────

  /** Sube la entrega a la API. */
  async function entregarArchivo(tareaId: string, archivo: File, comentario: string) {
    await subirEntrega(tareaId, archivo, comentario)
    await cargarTarea(tareaId)
  }

  async function resolverObservacion(id: string) {
    await resolverObservacionApi(id)
    const obs = observaciones.value.find((o) => o.id === id)
    if (obs) obs.resuelta = true
  }

  return {
    tutores,
    tareas,
    observaciones,
    eventos,
    tutorPorId,
    tareaPorId,
    tareasDeTutor,
    observacionesDeTutor,
    pendientes,
    entregadas,
    observacionesAbiertas,
    proximosEventos,
    avance,
    cargando,
    errorCarga,
    cargarTareas,
    tesis,
    informes,
    cargandoTesis,
    errorTesis,
    cargarTesis,
    cargarAgenda,
    subirInforme,
    descargarInforme,
    cargarTarea,
    cargarVistasPrevias,
    descargarMaterial,
    reiniciar,
    entregarArchivo,
    resolverObservacion,
  }
})
