import { exportarXlsx, imprimirDocumento, type ColumnaExport, type DocumentoImprimible } from '@/lib/exportar'
import { useToast } from '@/ui'

/**
 * Exportación de listados con los avisos ya resueltos: XLSX con `write-excel-file` y
 * documentos imprimibles (PDF) vía ventana del navegador.
 */
export function useExportar() {
  const toast = useToast()

  async function xlsx<T>(nombre: string, hoja: string, columnas: ColumnaExport<T>[], filas: T[]) {
    if (!filas.length) {
      toast.info('Nada que exportar', { description: 'No hay datos con los filtros actuales.' })
      return
    }
    try {
      await exportarXlsx(nombre, hoja, columnas, filas)
    } catch {
      toast.error('No se pudo generar el archivo')
    }
  }

  function imprimir(doc: DocumentoImprimible): boolean {
    const abierto = imprimirDocumento(doc)
    if (!abierto) {
      toast.error('El navegador bloqueó la ventana', {
        description: 'Permite las ventanas emergentes para imprimir.',
      })
    }
    return abierto
  }

  return { xlsx, imprimir }
}
