import { onMounted, ref, type Ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import type { TesisApiCompleta } from '@/models/tesis.model'
import { dictaminarTema, obtenerTesis } from '@/services/tesis.service'
import { useToast } from '@/ui'

/** Tema de un estudiante visto por su asesor: carga y dictamen (aprobar habilita el perfil). */
export function useTemaAsesor(tesisId: Ref<string>, alCambiar: () => void) {
  const toast = useToast()
  const tesis = ref<TesisApiCompleta | null>(null)
  const cargando = ref(true)
  const comentario = ref('')
  const enviando = ref(false)

  async function cargar() {
    cargando.value = true
    try {
      tesis.value = await obtenerTesis(tesisId.value)
    } catch (error) {
      toast.error('No se pudo cargar el tema', { description: apiErrorMessage(error) })
    } finally {
      cargando.value = false
    }
  }
  onMounted(cargar)

  async function decidir(decision: 'aprobado' | 'observado') {
    if (enviando.value) return
    if (decision === 'observado' && comentario.value.trim().length < 3) {
      toast.error('Indica qué debe corregir el estudiante')
      return
    }
    enviando.value = true
    try {
      tesis.value = await dictaminarTema(tesisId.value, decision, comentario.value.trim())
      comentario.value = ''
      toast.success(decision === 'aprobado' ? 'Tema aprobado: se abre el perfil' : 'Tema observado', {
        icon: 'check-circle',
      })
      alCambiar()
    } catch (error) {
      toast.error('No se pudo registrar la decisión', { description: apiErrorMessage(error) })
    } finally {
      enviando.value = false
    }
  }

  return { tesis, cargando, comentario, enviando, decidir }
}
