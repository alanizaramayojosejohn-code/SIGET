import type { AgendaItemApi } from '@/lib/agenda'
import type { TesisApiCompleta } from '@/models/tesis.model'
import { listarAgenda } from '@/services/agenda.service'
import { actualizarEvento, crearEvento, eliminarEvento } from '@/services/eventos.service'
import { listarTesis } from '@/services/tesis.service'

/** Agenda del usuario y alta/edición/baja de eventos. */
export function useAgenda() {
  /** Trae la agenda y, si el usuario puede citar, las tesis candidatas. */
  async function cargarAgenda(conTesis: boolean): Promise<{ agenda: AgendaItemApi[]; tesis: TesisApiCompleta[] }> {
    const [agenda, tesis] = await Promise.all([
      listarAgenda(),
      conTesis ? listarTesis() : Promise.resolve([] as TesisApiCompleta[]),
    ])
    return { agenda, tesis }
  }

  return { cargarAgenda, crearEvento, actualizarEvento, eliminarEvento }
}
