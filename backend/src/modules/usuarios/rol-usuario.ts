export const ROLES_USUARIO = ['universitario', 'docente', 'jurado', 'administrador'] as const;
export type RolUsuario = (typeof ROLES_USUARIO)[number];

/** Cabecera con la que el cliente indica con qué rol está actuando (debe ser uno de los suyos). */
export const CABECERA_ROL_ACTIVO = 'x-active-role';

interface ConRoles {
  rol: RolUsuario;
  rolesExtra?: RolUsuario[] | null;
}

/** Todos los roles del usuario: el principal primero y luego los adicionales, sin repetir. */
export function rolesDe(usuario: ConRoles): RolUsuario[] {
  return [...new Set([usuario.rol, ...(usuario.rolesExtra ?? [])])];
}

export function tieneRol(usuario: ConRoles, ...roles: RolUsuario[]): boolean {
  const propios = rolesDe(usuario);
  return roles.some((rol) => propios.includes(rol));
}

/** Roles que no se pueden combinar con otros: un estudiante no puede ser además tutor, tribunal ni administrador. */
export const ROLES_EXCLUSIVOS: readonly RolUsuario[] = ['universitario'];
