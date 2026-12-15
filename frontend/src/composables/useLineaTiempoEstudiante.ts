import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { aLineaDeTiempo } from '@/lib/historial'
import { documentoEtapaLabel, type AvanceApi, type DocumentoApi } from '@/models/documento.model'
import type { TimelineItem } from '@/models/ui.model'
import { listarHistorialTesis } from '@/services/auditoria.service'
import { useAsesorStore } from '@/stores/asesor'

/** Un hecho de la vida del proyecto de un estudiante, con su tipo y, si aplica, el avance que lo originó. */
export interface EventoLinea extends TimelineItem {
  /** Insignia de tipo: «Libre», «Tarea: Cap. 2», «Observación», «Revisión», «Envío» o «Etapa». */
  insignia: string
  /** Destino al abrirlo: la revisión del avance. Los cambios de etapa no llevan enlace. */
  to?: RouteLocationRaw
}

/** Ruta de la revisión de un avance en el panel del estudiante. */
export function rutaAvance(estudianteId: string, avanceId: string): RouteLocationRaw {
  return { name: 'estudiante-panel', params: { id: estudianteId }, query: { seccion: 'documentos', avance: avanceId } }
}

/**
 * Línea de tiempo unificada de un estudiante: avances (libres y de tarea), revisiones del tutor,
 * observaciones, envíos a los tribunales y cambios de etapa, del más reciente al más antiguo.
 * Los documentos salen del store del asesor; los cambios de etapa se piden al abrir.
 */
export function useLineaTiempoEstudiante(estudianteId: MaybeRefOrGetter<string>) {
  const store = useAsesorStore()
  const etapas = ref<TimelineItem[]>([])
  const cargando = ref(false)

  async function cargar() {
    const id = toValue(estudianteId)
    cargando.value = true
    try {
      const historial = await listarHistorialTesis(id, { entidad: 'tesis' })
      // Solo lo que cambia la etapa del proyecto: el registro del tema y cada cambio de estado.
      etapas.value = aLineaDeTiempo(historial.filter((e) => e.entidad === 'tesis' && (e.accion === 'crear' || e.cambios.estado)))
    } catch {
      // Sin el historial la línea de tiempo sigue mostrando los avances y las revisiones.
      etapas.value = []
    } finally {
      cargando.value = false
    }
  }

  const eventos = computed<EventoLinea[]>(() => {
    const id = toValue(estudianteId)
    const lista: EventoLinea[] = etapas.value.map((e) => ({ ...e, id: `etapa-${e.id}`, insignia: 'Etapa' }))
    const docs = store.documentosDe(id)

    const origen = (a: AvanceApi) =>
      a.origen === 'programada' ? `Tarea: ${store.tareaPorId(a.tareaId)?.titulo ?? 'entrega programada'}` : 'Libre'

    for (const doc of [docs?.perfil, docs?.proyecto] as (DocumentoApi | null | undefined)[]) {
      if (!doc) continue
      const etapa = documentoEtapaLabel[doc.tipo]
      for (const a of doc.avances) {
        const to = rutaAvance(id, a.id)
        lista.push({
          id: `avance-${a.id}`,
          title: `${etapa}: avance v${a.version}`,
          description: a.comentario || a.nombreOriginal,
          date: a.subidoEn,
          icon: 'upload',
          tone: 'accent',
          insignia: origen(a),
          to,
        })
        if (a.revisadoEn && a.estadoRevision !== 'pendiente') {
          const observado = a.estadoRevision === 'observado'
          lista.push({
            id: `revision-${a.id}`,
            title: `${etapa}: v${a.version} ${observado ? 'observada' : 'aprobada'}`,
            date: a.revisadoEn,
            icon: observado ? 'alert-triangle' : 'check-circle',
            tone: observado ? 'warning' : 'success',
            insignia: 'Revisión',
            to,
          })
        }
        for (const o of a.observaciones) {
          lista.push({
            id: `observacion-${o.id}`,
            title: `${etapa}: observación en v${a.version}`,
            description: o.detalle,
            date: o.creadoEn,
            actor: o.autor.nombre,
            icon: 'message-square',
            tone: 'warning',
            insignia: 'Observación',
            to,
          })
          if (o.resueltaEn) {
            lista.push({
              id: `observacion-resuelta-${o.id}`,
              title: `${etapa}: observación resuelta`,
              date: o.resueltaEn,
              actor: o.resolutor?.nombre,
              icon: 'check-circle',
              tone: 'success',
              insignia: 'Observación',
              to,
            })
          }
        }
      }
      for (const s of doc.envios) {
        lista.push({
          id: `envio-${s.id}`,
          title: `${etapa}: enviado a los tribunales (v${s.version})`,
          date: s.enviadoEn,
          icon: 'send',
          tone: 'primary',
          insignia: 'Envío',
          to: rutaAvance(id, s.avanceId),
        })
      }
    }

    return lista.sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())
  })

  return { eventos, cargando, cargar }
}
