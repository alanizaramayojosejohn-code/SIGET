import {
  cancelarDefensa,
  calificarDefensaGestion,
  listarDefensasGestion,
  marcarDefensaRealizada,
  reprogramarDefensa,
} from '@/services/defensas.service'

/** Operaciones de gestión de sustentaciones (listar, reprogramar, cancelar, calificar, marcar realizada). */
export function useDefensasGestion() {
  return { listarDefensasGestion, reprogramarDefensa, cancelarDefensa, calificarDefensaGestion, marcarDefensaRealizada }
}
