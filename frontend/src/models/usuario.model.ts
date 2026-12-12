import type { IconName } from '@/ui/icons'
import type { BadgeTone } from './ui.model'

/** Roles del sistema. */
export type UserRole = 'universitario' | 'docente' | 'jurado' | 'administrador'

export interface RoleMeta {
  label: string
  tone: BadgeTone
  icon: IconName
}

export interface AuthUser {
  id?: string
  name: string
  email: string
  role: UserRole
  /** Cuenta creada en lote: debe cambiar su contraseña provisional antes de usar el sistema. */
  mustChangePassword?: boolean
  studentCode?: string | null
  area?: string | null
  lastAccessAt?: string | null
  createdAt?: string
}

/** Parámetros de listado de usuarios (`GET /users`). */
export type ListarUsuariosParams = {
  /** Roles por los que se filtran; el backend admite varios. */
  rol?: UserRole[]
}
