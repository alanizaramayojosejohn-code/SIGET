import type { BadgeTone } from './ui.model'

/** Estados del flujo de una tesis. */
export type EstadoTesis =
  | 'propuesta'
  | 'observada'
  | 'tema_aprobado'
  | 'en_desarrollo'
  | 'en_revision'
  | 'jurado'
  | 'sustentacion'
  | 'aprobada'
  | 'desaprobada'
  | 'archivada'

export interface MetaEstado {
  etiqueta: string
  tono: BadgeTone
  icono: import('@/ui/icons').IconName
  /** Descripción corta para tooltips y líneas de tiempo */
  pista: string
}

export type ModalidadApi = 'tesis' | 'trabajo_investigacion' | 'suficiencia_profesional'

/** Miembro (tutor o jurado) tal como lo devuelve la API. */
export interface MiembroApi {
  id: string
  nombre: string
  correo: string
  area: string | null
  rol: string
}

/** Miembro del tribunal: no tiene cargos, solo nombre y área. */
export type MiembroTribunalApi = Omit<MiembroApi, 'rol'>

/** Tesis tal como la devuelve `GET /theses` y `GET /theses/:id`. */
export interface TesisApiCompleta {
  id: string
  codigo: string
  titulo: string
  descripcion: string
  /** Motivo con el que el asesor observó el tema; vacío si no hay observación vigente. */
  observacionTema: string
  linea: string
  modalidad: ModalidadApi
  estado: EstadoTesis
  periodo: string
  creadoEn: string
  actualizadoEn: string
  /** Estado de cada etapa documental; vacío mientras el tema no esté aprobado. */
  documentos: { tipo: 'perfil' | 'proyecto'; estado: import('./documento.model').EstadoDocumento }[]
  estudiante: { id: string; nombre: string; correo: string; codigoEstudiante: string | null }
  tutores: MiembroApi[]
  jurado: MiembroTribunalApi[]
}

/** Docente tal como lo devuelve `GET /advisors/load`. */
export interface AsesorCargaApi {
  id: string
  nombre: string
  area: string | null
  carga: number
  capacidad: number
  lleno: boolean
}

/** Versión del informe final tal como la devuelve `GET /theses/:id/report`. */
export interface InformeApi {
  id: string
  version: number
  nombreOriginal: string
  tipoMime: string
  tamanoBytes: number
  comentario: string
  enviadoEn: string
}

export type ResultadoApertura = 'visto' | 'descargado' | 'bloqueado'

/** Tesis tal como la devuelve `GET /theses` (solo lo que usa el panel del asesor). */
export interface TesisApi {
  id: string
  titulo: string
  estado: string
  estudiante: { id: string; nombre: string; codigoEstudiante: string | null }
  tutores: { id: string }[]
}

/** Parámetros de listado de tesis (`GET /theses`). */
export type ListarTesisParams = {
  pagina?: number
  limite?: number
  estado?: EstadoTesis
  q?: string
  sinAsesor?: boolean
  sinJurado?: boolean
}

/** Tesis a crear en `POST /theses` (contrato de entrada del backend). */
export interface CrearTesisRequest {
  estudianteId: string
  titulo: string
  linea: string
  modalidad: ModalidadApi
  periodo: string
  tutores?: { tutorId: string; rol: string }[]
}

/** Tema que registra el estudiante en `POST /theses/mine` (crea su proyecto de grado). */
export interface TemaRequest {
  titulo: string
  descripcion: string
  linea: string
  modalidad: ModalidadApi
}

/** Campos de tesis editables en `PATCH /theses/:id` (contrato de entrada del backend). */
export type ActualizarTesisRequest = Partial<
  Pick<TesisApiCompleta, 'estado' | 'titulo' | 'linea' | 'modalidad'>
>
