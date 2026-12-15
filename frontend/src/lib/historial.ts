import { metaRol, metaEstadoTesis, type EstadoTesis, type TimelineItem } from '@/ui'
import type { AuditoriaApi, CambioApi } from '@/models/auditoria.model'
import type { FraseHistorial } from '@/models/vistas.model'

export type { AuditoriaApi, CambioApi } from '@/models/auditoria.model'

/** Nombre legible de cada tabla auditada. */
export const entidadLabel: Record<string, string> = {
  tesis: 'Tesis',
  tesis_tutores: 'Tutores',
  miembros_jurado: 'Jurado',
  asesorias_estudiante: 'Asesorías',
  tareas: 'Tareas',
  asignaciones: 'Entregas',
  materiales_asignacion: 'Materiales de ayuda',
  documentos_tesis: 'Documentos',
  avances_documento: 'Avances',
  observaciones_avance: 'Observaciones',
  envios_formales: 'Envíos al tribunal',
  votos_envio: 'Dictámenes del tribunal',
  defensas: 'Defensas',
  eventos: 'Cronograma',
  usuarios: 'Usuarios',
  lineas_investigacion: 'Líneas de investigación',
  periodos_academicos: 'Periodos académicos',
  carreras: 'Carreras',
  menciones_carrera: 'Menciones',
}

export const accionLabel: Record<AuditoriaApi['accion'], string> = {
  crear: 'Alta',
  actualizar: 'Cambio',
  eliminar: 'Baja',
}

const cargos: Record<string, string> = {
  asesor: 'Asesor principal',
  coasesor: 'Co-asesor',
  metodologo: 'Metodólogo',
}
const cargo = (v: unknown) => cargos[String(v)] ?? texto(v)
const estado = (v: unknown) => metaEstadoTesis[v as EstadoTesis]?.etiqueta ?? String(v)
const texto = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v))

/** Resumen de los campos cambiados («Campo: antes → después»), para la vista genérica. */
export function resumenCambios(changes: Record<string, CambioApi>, max = 3): string {
  const partes = Object.entries(changes).map(([campo, c]) =>
    c.desde === null ? `${campo}: ${texto(c.hasta)}` : c.hasta === null ? `${campo}: ${texto(c.desde)} (quitado)` : `${campo}: ${texto(c.desde)} → ${texto(c.hasta)}`,
  )
  const extra = partes.length > max ? ` y ${partes.length - max} más` : ''
  return partes.slice(0, max).join(' · ') + extra
}

/** Frase legible para una entrada del historial de una tesis. */
function frase(e: AuditoriaApi): FraseHistorial {
  const c = e.cambios
  const hasta = (campo: string) => c[campo]?.hasta
  switch (e.entidad) {
    case 'tesis':
      if (e.accion === 'crear') return { title: 'Expediente registrado', description: texto(hasta('titulo')), icon: 'folder', tone: 'primary' }
      if (c.estado) {
        return {
          title: `Estado: ${estado(c.estado.desde)} → ${estado(c.estado.hasta)}`,
          icon: metaEstadoTesis[c.estado.hasta as EstadoTesis]?.icono ?? 'workflow',
          tone: 'accent',
        }
      }
      return { title: 'Datos de la tesis actualizados', description: resumenCambios(c), icon: 'pencil', tone: 'neutral' }
    case 'tesis_tutores':
      if (e.accion === 'eliminar') return { title: 'Tutor retirado', icon: 'user-check', tone: 'warning' }
      return { title: e.accion === 'crear' ? 'Tutor asignado' : 'Rol de tutor cambiado', description: cargo(hasta('rol')), icon: 'user-check', tone: 'primary' }
    case 'miembros_jurado':
      if (e.accion === 'eliminar') return { title: 'Miembro del tribunal retirado', icon: 'scale', tone: 'warning' }
      return { title: 'Tribunal designado', icon: 'scale', tone: 'primary' }
    case 'tareas':
      if (e.accion === 'crear') return { title: 'Tarea asignada', icon: 'clipboard-list', tone: 'neutral' }
      if (c.estado) return { title: `Tarea: ${texto(c.estado.hasta)}`, icon: 'clipboard-list', tone: 'neutral' }
      return { title: 'Tarea actualizada', icon: 'clipboard-list', tone: 'neutral' }
    case 'avances_documento':
      if (e.accion === 'crear') return { title: 'Avance subido', description: texto(hasta('nombreOriginal')), icon: 'upload', tone: 'accent' }
      if (c.estadoRevision) {
        const aprobado = c.estadoRevision.hasta === 'revisado'
        return {
          title: aprobado ? 'Avance revisado' : 'Avance observado',
          icon: aprobado ? 'check-circle' : 'alert-triangle',
          tone: aprobado ? 'success' : 'warning',
        }
      }
      return { title: 'Avance actualizado', icon: 'upload', tone: 'neutral' }
    case 'observaciones_avance':
      if (c.estado?.hasta === 'resuelta') return { title: 'Observación levantada', icon: 'check-circle', tone: 'success' }
      return { title: 'Observación registrada', description: texto(hasta('detalle')), icon: 'message-square', tone: 'warning' }
    case 'envios_formales':
      return { title: 'Envío al tribunal', description: texto(hasta('estado')), icon: 'send', tone: 'primary' }
    case 'defensas':
      if (e.accion === 'crear') return { title: 'Defensa programada', description: texto(hasta('lugar')), icon: 'calendar-check', tone: 'accent' }
      if (e.accion === 'eliminar') return { title: 'Defensa cancelada', icon: 'calendar', tone: 'danger' }
      if (c.cerradaEn?.hasta) return { title: 'Acta cerrada', description: texto(hasta('resultado')), icon: 'award', tone: 'success' }
      if (c.estado?.hasta === 'realizada') return { title: 'Defensa realizada', icon: 'calendar-check', tone: 'accent' }
      return { title: 'Defensa reprogramada', description: resumenCambios(c), icon: 'calendar', tone: 'accent' }
    case 'eventos':
      return { title: `Cronograma: ${texto(hasta('titulo') ?? c.titulo?.desde)}`, icon: 'calendar', tone: 'neutral' }
    default:
      return {
        title: `${entidadLabel[e.entidad] ?? e.entidad}: ${accionLabel[e.accion].toLowerCase()}`,
        description: resumenCambios(c),
        icon: 'history',
        tone: 'neutral',
      }
  }
}

/** Convierte el historial de la API en elementos de línea de tiempo. */
export function aLineaDeTiempo(items: AuditoriaApi[]): TimelineItem[] {
  return items.map((e) => ({
    id: e.id,
    ...frase(e),
    date: e.en,
    actor: e.actor?.nombre ?? 'Sistema',
    actorRole: e.actor ? metaRol[e.actor.rol]?.label : undefined,
  }))
}
