import { http } from '@/services/http'
import type { UsuarioSesion } from '@/models/usuario.model'

/** Perfil del usuario dueño del token de Firebase. */
export function obtenerPerfil(): Promise<UsuarioSesion> {
  return http.get<UsuarioSesion>('/auth/yo').then((r) => r.data)
}

export function cambiarPassword(nuevaPassword: string): Promise<void> {
  return http.post('/auth/password', { passwordNueva: nuevaPassword }).then(() => undefined)
}
