import type { EstadoTesis, MiembroApi, ModalidadApi, TesisApiCompleta } from '@/models/tesis.model'

export const modalidadLabel: Record<ModalidadApi, string> = {
  tesis: 'Tesis',
  trabajo_investigacion: 'Trabajo de investigación',
  suficiencia_profesional: 'Suficiencia profesional',
}

/** La API no calcula el avance: se estima según la etapa del flujo en que está el expediente. */
const AVANCE: Record<EstadoTesis, number> = {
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

export function avanceDe(estado: EstadoTesis): number {
  return AVANCE[estado]
}

/** Nombre del asesor principal, o `null` si la tesis aún no tiene. */
export function asesorDe(t: Pick<TesisApiCompleta, 'tutores'>): MiembroApi | null {
  return t.tutores.find((x) => x.rol === 'asesor') ?? null
}

/** Estados en los que el estudiante puede subir una nueva versión del informe final (igual que en el backend). */
export const ESTADOS_SUBIDA_INFORME: readonly EstadoTesis[] = ['en_desarrollo', 'observada', 'en_revision']
