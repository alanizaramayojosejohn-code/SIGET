import axios from 'axios'
import { API_URL } from '@/lib/config'
import { leerRolActivo } from '@/lib/rolActivo'

/** Cliente HTTP de la API de SIGET: añade el ID token de Firebase a cada petición. */
export const http = axios.create({ baseURL: API_URL, timeout: 30_000 })

http.interceptors.request.use(async (config) => {
  const { obtenerIdToken } = await import('@/lib/firebase')
  const token = await obtenerIdToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  // El perfil se pide sin rol: de él sale la lista de roles entre los que se elige.
  const rol = leerRolActivo()
  if (rol && config.url !== '/auth/yo') config.headers.set('X-Active-Role', rol)
  return config
})

/** Lee todas las páginas de un listado de la API (de 100 en 100). */
export async function listarTodo<T>(url: string, params: object = {}): Promise<T[]> {
  const todo: T[] = []
  for (let pagina = 1; ; pagina++) {
    const { data } = await http.get<{ datos: T[]; total: number }>(url, {
      params: { ...params, pagina, limite: 100 },
    })
    todo.push(...data.datos)
    if (!data.datos.length || todo.length >= data.total) return todo
  }
}
