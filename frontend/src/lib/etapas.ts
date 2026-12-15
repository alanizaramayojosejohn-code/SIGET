import type { Asignacion, Estudiante, PorRevisar } from '@/models/asesor.model'
import type { DocumentoApi, TesisDocumentosApi, TipoDocumento } from '@/models/documento.model'
import { documentoEtapaLabel } from '@/models/documento.model'
import type { EstadoTesis, TesisApiCompleta } from '@/models/tesis.model'
import type { Step } from '@/models/ui.model'

/** Lo mínimo de una tesis para saber en qué paso va: lo cumplen la tesis completa y el estudiante del tutor. */
type TesisEtapa = { estado: EstadoTesis }

/** Las etapas del proyecto de grado, en orden. Aprobar una habilita la siguiente. */
export const PASOS_PROYECTO: Step[] = [
  { key: 'tema', label: 'Tema', description: 'Lo aprueba tu asesor', icon: 'book-open' },
  { key: 'perfil', label: 'Perfil', description: 'Lo aprueban los tribunales', icon: 'file-text' },
  { key: 'proyecto', label: 'Proyecto', description: 'Lo aprueban los tribunales', icon: 'file-check' },
  { key: 'defensa', label: 'Defensa', description: 'Acta final', icon: 'calendar-check' },
]

type Documentos = Pick<TesisDocumentosApi, 'perfil' | 'proyecto'> | null

/** Índice del paso en el que está el estudiante. */
export function pasoActual(tesis: TesisEtapa | null, docs: Documentos): number {
  if (!tesis || tesis.estado === 'propuesta' || tesis.estado === 'observada') return 0
  if (docs?.proyecto?.estado === 'aprobado_jurado') return 3
  if (docs?.proyecto) return 2
  return 1
}

/** Los pasos con el del tema marcado como fallido cuando el asesor lo observó. */
export function pasosConEstado(tesis: TesisEtapa | null): Step[] {
  return PASOS_PROYECTO.map((paso, i) => (i === 0 && tesis?.estado === 'observada' ? { ...paso, failed: true } : paso))
}

export interface SiguienteAccion {
  titulo: string
  detalle: string
  tono: 'info' | 'warning' | 'success' | 'neutral'
  /** Destino al que lleva el botón principal. */
  a: 'mi-proyecto' | null
  boton: string | null
}

const accion = (
  titulo: string,
  detalle: string,
  tono: SiguienteAccion['tono'],
  boton: string | null = null,
): SiguienteAccion => ({ titulo, detalle, tono, a: boton ? 'mi-proyecto' : null, boton })

/** Qué le toca hacer (o esperar) ahora al estudiante. */
export function siguienteAccion(tesis: TesisApiCompleta | null, docs: Documentos): SiguienteAccion {
  if (!tesis) {
    return accion('Registra tu tema', 'Al registrarlo se crea tu proyecto de grado y se abre el camino al perfil.', 'info', 'Registrar tema')
  }
  if (tesis.estado === 'propuesta') {
    return accion('Tu tema espera la aprobación del asesor', 'Puedes ajustarlo mientras tanto.', 'neutral', 'Ver mi tema')
  }
  if (tesis.estado === 'observada') {
    return accion('Tu asesor observó el tema', tesis.observacionTema || 'Corrígelo y vuelve a enviarlo.', 'warning', 'Corregir tema')
  }

  const doc: DocumentoApi | null = docs?.proyecto ?? docs?.perfil ?? null
  if (!doc) return accion('Preparando tu perfil', 'Se está abriendo la etapa.', 'neutral')
  const etapa = documentoEtapaLabel[doc.tipo as TipoDocumento].toLowerCase()
  const conAsesor = tesis.tutores.some((t) => t.rol === 'asesor')

  switch (doc.estado) {
    case 'en_desarrollo':
    case 'observado_jurado': {
      const observado = doc.estado === 'observado_jurado'
      if (doc.puedeEnviar) {
        return accion(
          observado ? `Reenvía tu ${etapa}` : `Ya puedes enviar tu ${etapa}`,
          conAsesor ? 'Tu asesor aprobó una versión: envíala a los tribunales.' : 'Elige la versión y envíala: va directo a coordinación.',
          'info',
          `Enviar ${etapa}`,
        )
      }
      if (!doc.ultimoAvance) {
        return accion(`Sube un avance de tu ${etapa}`, 'Puedes subir avances en cualquier momento, con o sin entrega programada.', observado ? 'warning' : 'info', 'Subir avance')
      }
      const pendiente = doc.ultimoAvance.estadoRevision === 'observado' || doc.observacionesAbiertas > 0
      return pendiente
        ? accion('Corrige las observaciones de tu asesor', 'Sube un avance nuevo con las correcciones.', 'warning', 'Ver observaciones')
        : accion(
            observado ? 'Los tribunales pidieron correcciones' : `Tu asesor revisa tu ${etapa}`,
            observado ? 'Corrige en un avance nuevo; tu asesor lo aprueba y lo reenvías.' : 'Cuando apruebe una versión podrás enviarla.',
            observado ? 'warning' : 'neutral',
            observado ? 'Ver observaciones' : null,
          )
    }
    case 'en_designacion':
      return accion('Coordinación designa a tus tribunales', `Tu ${etapa} pasa a ellos en cuanto estén designados.`, 'neutral')
    case 'en_revision_jurado':
      return accion(`Los tribunales evalúan tu ${etapa}`, 'Deben aprobarlo todos.', 'neutral')
    case 'aprobado_jurado':
      return doc.tipo === 'proyecto'
        ? accion('Proyecto aprobado', 'Falta que coordinación programe tu defensa.', 'success')
        : accion('Perfil aprobado', 'Ya puedes trabajar en tu proyecto.', 'success', 'Ir al proyecto')
  }
}

/** Qué le toca al tutor con un estudiante: una sola línea, la más urgente. */
export interface AccionTutor {
  titulo: string
  detalle: string
  tono: 'info' | 'warning' | 'success' | 'neutral'
  /** Texto del botón; `null` cuando solo informa o la decisión se toma debajo. */
  boton: string | null
  /** Pestaña a la que lleva el botón. */
  destino: 'documentos' | 'historial' | null
  /** Avance concreto que se abre en Documentos. */
  avanceId?: string
  /** Fecha que se muestra en relativo junto al detalle («hace 2 h»). */
  fecha?: string
}

const DIA_MS = 24 * 60 * 60 * 1000
/** Con cuántos días de margen se avisa de una entrega próxima sin entregar. */
const DIAS_AVISO = 3

const etiquetaEntrega = (p: PorRevisar) => (p.avance?.origen === 'programada' && p.entrega ? `Tarea: ${p.entrega}` : 'Libre')

/**
 * Qué le toca hacer al tutor con este estudiante. En orden de urgencia: decidir el tema, revisar avances,
 * tareas vencidas, tareas por vencer, tema observado, etapa en manos de los tribunales y, si nada aplica,
 * «todo al día».
 */
export function siguienteAccionTutor(
  estudiante: Estudiante,
  pendientes: PorRevisar[],
  docs: Documentos,
  asignaciones: Asignacion[],
  ahora = Date.now(),
): AccionTutor {
  if (estudiante.etapa === 'propuesta') {
    return {
      titulo: 'Tema por aprobar',
      detalle: 'El estudiante espera tu decisión: apruébalo u obsérvalo con un motivo.',
      tono: 'warning',
      boton: null,
      destino: null,
      fecha: estudiante.registrado,
    }
  }

  const avances = pendientes.filter((p) => p.avance)
  if (avances.length) {
    const primero = avances[0]
    const total = avances.reduce((n, p) => n + 1 + p.anterioresPendientes, 0)
    return {
      titulo: `Tiene ${total} avance${total === 1 ? '' : 's'} sin revisar`,
      detalle: `${etiquetaEntrega(primero)} · ${documentoEtapaLabel[primero.tipo as TipoDocumento]}`,
      tono: 'warning',
      boton: 'Revisar',
      destino: 'documentos',
      avanceId: primero.avance!.id,
      fecha: primero.fecha,
    }
  }

  const sinEntregar = asignaciones
    .filter((a) => a.tarea.entregas.length === 0 && a.tarea.estado !== 'aprobado')
    .sort((x, y) => new Date(x.tarea.limite).getTime() - new Date(y.tarea.limite).getTime())

  const vencida = sinEntregar.find((a) => new Date(a.tarea.limite).getTime() < ahora)
  if (vencida) {
    return {
      titulo: `La tarea «${vencida.tarea.titulo}» venció sin entrega`,
      detalle: 'Aún no hay ningún avance para esa entrega.',
      tono: 'warning',
      boton: 'Ver historial',
      destino: 'historial',
      fecha: vencida.tarea.limite,
    }
  }

  const porVencer = sinEntregar.find((a) => new Date(a.tarea.limite).getTime() - ahora <= DIAS_AVISO * DIA_MS)
  if (porVencer) {
    const dias = Math.max(0, Math.ceil((new Date(porVencer.tarea.limite).getTime() - ahora) / DIA_MS))
    return {
      titulo: `«${porVencer.tarea.titulo}» vence ${dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`} sin entrega`,
      detalle: 'Todavía no hay ningún avance para esa entrega.',
      tono: 'info',
      boton: 'Ver historial',
      destino: 'historial',
    }
  }

  if (estudiante.etapa === 'observada') {
    return {
      titulo: 'Esperando que corrija el tema',
      detalle: estudiante.observacionTema || 'Observaste el tema; el estudiante debe corregirlo y volver a enviarlo.',
      tono: 'neutral',
      boton: null,
      destino: null,
    }
  }

  const doc: DocumentoApi | null = docs?.proyecto ?? docs?.perfil ?? null
  if (doc) {
    const etapa = documentoEtapaLabel[doc.tipo].toLowerCase()
    if (doc.estado === 'en_designacion') {
      return { titulo: `Su ${etapa} espera a los tribunales`, detalle: 'Coordinación designa a los tribunales.', tono: 'neutral', boton: null, destino: null }
    }
    if (doc.estado === 'en_revision_jurado') {
      return { titulo: `Los tribunales evalúan su ${etapa}`, detalle: 'No requiere nada de tu parte por ahora.', tono: 'neutral', boton: null, destino: null }
    }
    if (doc.puedeEnviar) {
      return { titulo: `Su ${etapa} está listo para enviarse`, detalle: 'Aprobaste una versión; el estudiante puede enviarla a los tribunales.', tono: 'info', boton: null, destino: null }
    }
  }

  return { titulo: 'Todo al día', detalle: 'No hay nada pendiente contigo.', tono: 'success', boton: null, destino: null }
}
