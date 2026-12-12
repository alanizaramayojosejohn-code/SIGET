import {
  cancelarDefensa,
  cerrarActaDefensa,
  listarDefensasGestion,
  marcarDefensaRealizada,
  reprogramarDefensa,
} from '@/services/defensas.service'

/** Operaciones de gestión de sustentaciones (listar, reprogramar, cancelar, cerrar acta, marcar realizada). */
export function useDefensasGestion() {
  return { listarDefensasGestion, reprogramarDefensa, cancelarDefensa, cerrarActaDefensa, marcarDefensaRealizada }
}
