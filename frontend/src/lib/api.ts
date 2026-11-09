import axios, { isAxiosError } from 'axios'
import { API_URL } from './config'

/** Cliente HTTP de la API de SIGET: añade el ID token de Firebase a cada petición. */
export const api = axios.create({ baseURL: API_URL, timeout: 30_000 })

api.interceptors.request.use(async (config) => {
  const { getIdToken } = await import('./firebase')
  const token = await getIdToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

/** Error con un mensaje ya redactado para el usuario (se muestra tal cual). */
export class AppError extends Error {}

/** Lee todas las páginas de un listado de la API (de 100 en 100). */
export async function listarTodo<T>(url: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const todo: T[] = []
  for (let page = 1; ; page++) {
    const { data } = await api.get<{ data: T[]; total: number }>(url, { params: { ...params, page, limit: 100 } })
    todo.push(...data.data)
    if (!data.data.length || todo.length >= data.total) return todo
  }
}

/** Mensaje de error para mostrar al usuario: el que envía el backend, o uno genérico. */
export function apiErrorMessage(error: unknown, fallback = 'Algo salió mal. Inténtalo de nuevo.'): string {
  if (error instanceof AppError) return error.message
  if (isAxiosError(error)) {
    if (!error.response) return 'No se pudo conectar con el servidor.'
    const message = (error.response.data as { message?: string | string[] } | undefined)?.message
    if (Array.isArray(message)) return message[0] ?? fallback
    if (typeof message === 'string' && message) return message
  }
  return fallback
}
