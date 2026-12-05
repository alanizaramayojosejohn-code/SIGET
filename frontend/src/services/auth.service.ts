import { http } from '@/services/http'
import type { AuthUser } from '@/models/usuario.model'

/** Perfil del usuario dueño del token de Firebase. */
export function obtenerPerfil(): Promise<AuthUser> {
  return http.get<AuthUser>('/auth/me').then((r) => r.data)
}

export function cambiarPassword(nuevaPassword: string): Promise<void> {
  return http.post('/auth/password', { newPassword: nuevaPassword }).then(() => undefined)
}
