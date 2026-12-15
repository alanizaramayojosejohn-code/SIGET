import type { UserRole } from '@/models/usuario.model'

/**
 * Rol con el que la persona actúa en esta pestaña. Vive en `sessionStorage`: sobrevive a recargar la
 * página, pero cada pestaña (y cada inicio de sesión) elige el suyo.
 */
const CLAVE = 'siget.rolActivo'

export function leerRolActivo(): UserRole | null {
  try {
    return (sessionStorage.getItem(CLAVE) as UserRole | null) || null
  } catch {
    return null
  }
}

export function guardarRolActivo(rol: UserRole | null): void {
  try {
    if (rol) sessionStorage.setItem(CLAVE, rol)
    else sessionStorage.removeItem(CLAVE)
  } catch {
    /* sin almacenamiento disponible: el rol solo vive en memoria */
  }
}
