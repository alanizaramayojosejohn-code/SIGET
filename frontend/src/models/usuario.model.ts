import type { IconName } from '@/ui/icons'
import type { BadgeTone } from './ui.model'

/** Roles del sistema. */
export type RolUsuario = 'universitario' | 'docente' | 'jurado' | 'administrador'

export interface MetaRol {
  label: string
  tone: BadgeTone
  icon: IconName
}

export interface UsuarioSesion {
  id?: string
  nombre: string
  correo: string
  /** Rol con el que se está actuando en esta sesión. */
  rol: RolUsuario
  /** Todos los roles de la cuenta; con más de uno se elige con cuál ingresar. */
  roles: RolUsuario[]
  /** Cuenta creada en lote: debe cambiar su contraseña provisional antes de usar el sistema. */
  debeCambiarPassword?: boolean
  codigoEstudiante?: string | null
  area?: string | null
  ultimoAccesoEn?: string | null
  creadoEn?: string
}

/** Parámetros de listado de usuarios (`GET /users`). */
export type ListarUsuariosParams = {
  /** Roles por los que se filtran; el backend admite varios. */
  rol?: RolUsuario[]
}
