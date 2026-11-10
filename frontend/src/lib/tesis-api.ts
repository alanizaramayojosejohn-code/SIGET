import type { ThesisStatus } from '@/ui'

export type ModalidadApi = 'tesis' | 'trabajo_investigacion' | 'suficiencia_profesional'

export const modalidadLabel: Record<ModalidadApi, string> = {
  tesis: 'Tesis',
  trabajo_investigacion: 'Trabajo de investigación',
  suficiencia_profesional: 'Suficiencia profesional',
}

/** Miembro (tutor o jurado) tal como lo devuelve la API. */
export interface MiembroApi {
  id: string
  name: string
  email: string
  area: string | null
  role: string
}

/** Tesis tal como la devuelve `GET /theses` y `GET /theses/:id`. */
export interface TesisApiCompleta {
  id: string
  code: string
  title: string
  line: string
  modality: ModalidadApi
  status: ThesisStatus
  period: string
  createdAt: string
  updatedAt: string
  report: { id: string; version: number; originalName: string; submittedAt: string } | null
  student: { id: string; name: string; email: string; studentCode: string | null }
  tutors: MiembroApi[]
  jury: MiembroApi[]
}

/** La API no calcula el avance: se estima según la etapa del flujo en que está el expediente. */
const AVANCE: Record<ThesisStatus, number> = {
  propuesta: 5,
  observada: 30,
  tema_aprobado: 20,
  en_desarrollo: 50,
  en_revision: 85,
  jurado: 92,
  sustentacion: 100,
  aprobada: 100,
  desaprobada: 100,
  archivada: 0,
}

export function avanceDe(status: ThesisStatus): number {
  return AVANCE[status]
}

/** Nombre del asesor principal, o `null` si la tesis aún no tiene. */
export function asesorDe(t: Pick<TesisApiCompleta, 'tutors'>): MiembroApi | null {
  return t.tutors.find((x) => x.role === 'asesor') ?? null
}

/** Docente tal como lo devuelve `GET /advisors/load`. */
export interface AsesorCargaApi {
  id: string
  name: string
  area: string | null
  load: number
  capacity: number
  full: boolean
}

/** Versión del informe final tal como la devuelve `GET /theses/:id/report`. */
export interface InformeApi {
  id: string
  version: number
  originalName: string
  mimeType: string
  sizeBytes: number
  comment: string
  submittedAt: string
}

/** Estados en los que el estudiante puede subir una nueva versión del informe final (igual que en el backend). */
export const ESTADOS_SUBIDA_INFORME: readonly ThesisStatus[] = ['en_desarrollo', 'observada', 'en_revision']

/** Guarda en el equipo un archivo descargado de la API. */
export function guardarArchivo(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
