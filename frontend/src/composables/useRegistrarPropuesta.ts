import { cargarLineas, cargarPeriodos } from '@/lib/catalogos'
import { crearTesis, listarTesis } from '@/services/tesis.service'
import { listarCargaDocente, listarUsuarios } from '@/services/usuarios.service'

/** Datos y operación para registrar una propuesta de tesis. */
export function useRegistrarPropuesta() {
  /** Universitarios, tesis existentes y docentes con su carga. */
  async function cargarCandidatos() {
    const [usuarios, tesis, carga] = await Promise.all([
      listarUsuarios({ rol: ['universitario'] }),
      listarTesis(),
      listarCargaDocente(),
    ])
    return { usuarios, tesis, carga }
  }

  return { cargarLineas, cargarPeriodos, cargarCandidatos, crearTesis }
}
