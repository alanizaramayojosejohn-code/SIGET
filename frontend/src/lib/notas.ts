import type { Sustentacion } from '@/models/jurado.model'

/** La calificación final de la defensa va de 0 a 100. */
export const NOTA_MAXIMA = 100

/** Nota mínima para aprobar (escala 0–100). */
export const NOTA_APROBATORIA = 51

/** Redondea a un decimal, como exige la API. */
export const aDecimas = (n: number) => Math.round(n * 10) / 10

/** Mantiene la nota dentro de la escala 0–100. */
export const acotarNota = (n: number) => Math.min(NOTA_MAXIMA, Math.max(0, n))

const tiempo = (iso: string) => new Date(iso).getTime()

/** Sustentaciones programadas, de la más próxima a la más lejana. */
export const ordenarProximas = (lista: Sustentacion[]) =>
  lista.filter((s) => s.estado === 'programada').sort((a, b) => tiempo(a.at) - tiempo(b.at))

/** Defensas realizadas: primero las de acta abierta, y dentro de cada grupo las más recientes. */
export const ordenarActas = (lista: Sustentacion[]) =>
  lista
    .filter((s) => s.estado === 'realizada')
    .sort((a, b) => Number(a.cerrada) - Number(b.cerrada) || tiempo(b.at) - tiempo(a.at))
