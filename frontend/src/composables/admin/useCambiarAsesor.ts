import { computed, ref, watch, type Ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { listarCargaDocente, reasignarAsesor } from '@/services/usuarios.service'
import type { AsesorCargaApi } from '@/models/tesis.model'
import { confirmar, useToast, type SelectOption } from '@/ui'

interface Objetivo {
  tesisId: string
  codigo: string
  /** Asesor actual (id si se conoce; el nombre sirve de respaldo en los listados). */
  asesorId?: string | null
  asesorNombre?: string | null
}

/** Cambio de asesor de una tesis: lista de docentes con cupo, confirmación y reasignación. */
export function useCambiarAsesor(open: Ref<boolean>, objetivo: () => Objetivo, alTerminar: () => void) {
  const toast = useToast()
  const docentes = ref<AsesorCargaApi[]>([])
  const cargando = ref(false)
  const guardando = ref(false)
  const elegido = ref<string | number | null>(null)

  const esActual = (d: AsesorCargaApi) => {
    const o = objetivo()
    return o.asesorId ? d.id === o.asesorId : d.nombre === o.asesorNombre
  }

  /** Los docentes sin cupo y el asesor actual aparecen deshabilitados: el servidor los rechazaría. */
  const opciones = computed<SelectOption[]>(() =>
    docentes.value.map((d) => ({
      value: d.id,
      label: `${d.nombre} · ${d.carga}/${d.capacidad}${esActual(d) ? ' (asesor actual)' : d.lleno ? ' (sin cupo)' : ''}`,
      disabled: d.lleno || esActual(d),
    })),
  )

  const nuevo = computed(() => docentes.value.find((d) => d.id === elegido.value))

  // `immediate`: el modal se monta ya abierto cuando la vista lo crea con `v-if`.
  watch(
    open,
    async (abierto) => {
      if (!abierto) return
      elegido.value = null
      cargando.value = true
      try {
        docentes.value = (await listarCargaDocente()).datos
      } catch (error) {
        toast.error('No se pudo cargar a los docentes', { description: apiErrorMessage(error), icon: 'x-circle' })
      } finally {
        cargando.value = false
      }
    },
    { immediate: true },
  )

  async function guardar() {
    const destino = nuevo.value
    if (!destino || guardando.value) return
    const o = objetivo()
    const ok = await confirmar({
      title: '¿Cambiar el asesor?',
      description: o.asesorNombre
        ? `${o.codigo} pasará de ${o.asesorNombre} a ${destino.nombre}. El cambio queda registrado en la auditoría.`
        : `${destino.nombre} será el asesor de ${o.codigo}.`,
      confirmLabel: 'Cambiar asesor',
      tone: 'warning',
      icon: 'repeat',
    })
    if (!ok) return
    guardando.value = true
    try {
      await reasignarAsesor(o.tesisId, destino.id)
      toast.success('Asesor actualizado', { description: `${o.codigo} · ${destino.nombre}`, icon: 'user-check' })
      open.value = false
      alTerminar()
    } catch (error) {
      toast.error('No se pudo cambiar el asesor', { description: apiErrorMessage(error), icon: 'x-circle' })
    } finally {
      guardando.value = false
    }
  }

  return { opciones, nuevo, elegido, cargando, guardando, guardar }
}
