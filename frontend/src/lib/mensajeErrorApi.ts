import { isAxiosError } from 'axios'

/** Error con un mensaje ya redactado para el usuario (se muestra tal cual). */
export class ErrorApp extends Error {}

/** Código HTTP del error (404, 403…), o `null` si no fue una respuesta del servidor. */
export function estadoHttpDe(error: unknown): number | null {
  return isAxiosError(error) ? error.response?.status ?? null : null
}

/** Mensaje de error para mostrar al usuario: el que envía el backend, o uno genérico. */
export function mensajeErrorApi(error: unknown, fallback = 'Algo salió mal. Inténtalo de nuevo.'): string {
  if (error instanceof ErrorApp) return error.message
  if (isAxiosError(error)) {
    if (!error.response) return 'No se pudo conectar con el servidor.'
    const message = (error.response.data as { mensaje?: string | string[] } | undefined)?.mensaje
    if (Array.isArray(message)) return message[0] ?? fallback
    if (typeof message === 'string' && message) return message
  }
  return fallback
}
