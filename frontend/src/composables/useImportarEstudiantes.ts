import { importarEstudiantes, listarCargaDocente } from '@/services/usuarios.service'

/** Alta masiva de estudiantes: docentes disponibles como asesor y envío del lote. */
export function useImportarEstudiantes() {
  return { importarEstudiantes, listarCargaDocente }
}
