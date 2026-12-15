export const USER_ROLES = ['universitario', 'docente', 'jurado', 'administrador'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Cabecera con la que el cliente indica con qué rol está actuando (debe ser uno de los suyos). */
export const CABECERA_ROL_ACTIVO = 'x-active-role';

interface ConRoles {
  role: UserRole;
  extraRoles?: UserRole[] | null;
}

/** Todos los roles del usuario: el principal primero y luego los adicionales, sin repetir. */
export function rolesDe(usuario: ConRoles): UserRole[] {
  return [...new Set([usuario.role, ...(usuario.extraRoles ?? [])])];
}

export function tieneRol(usuario: ConRoles, ...roles: UserRole[]): boolean {
  const propios = rolesDe(usuario);
  return roles.some((rol) => propios.includes(rol));
}

/** Roles que no se pueden combinar con otros: un estudiante no puede ser además tutor, tribunal ni administrador. */
export const ROLES_EXCLUSIVOS: readonly UserRole[] = ['universitario'];
