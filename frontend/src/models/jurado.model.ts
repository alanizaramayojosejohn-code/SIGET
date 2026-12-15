import type { EstadoDocumento, TipoDocumento } from './documento.model'
import type { EstadoTesis } from './tesis.model'

/** Proyecto de grado en el que soy tribunal, con el estado de sus etapas documentales. */
export interface TesisAsignada {
  id: string
  codigo: string
  titulo: string
  estudiante: string
  asesor: string
  estado: EstadoTesis
  documentos: { tipo: TipoDocumento; estado: EstadoDocumento }[]
}

/** Defensa tal como la devuelve `GET /defenses`. */
export interface SustentacionApi {
  id: string
  iniciaEn: string
  modalidad: 'presencial' | 'virtual'
  lugar: string
  estado: 'programada' | 'realizada'
  tesis: { id: string }
  jurado: { id: string; nombre: string }[]
  acta: {
    cerrada: boolean
    notaFinal: number | null
    resultado: 'aprobado' | 'desaprobado' | null
    observaciones?: string
    calificadaPor: { id: string; nombre: string } | null
  }
}

export interface Sustentacion {
  id: string
  tesisId: string
  at: string
  lugar: string
  modo: 'presencial' | 'virtual'
  /** Otros miembros del tribunal (yo siempre participo; no hay cargos). */
  colegas: string[]
  estado: 'programada' | 'realizada'
  /** Calificación final del tribunal (0–100); `nota` es null mientras el acta siga abierta. */
  acta: { nota: number | null; observacion: string; calificadoPor: string | null }
  cerrada: boolean
}
