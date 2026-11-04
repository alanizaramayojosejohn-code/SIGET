export const USER_ROLES = ['universitario', 'docente', 'jurado', 'administrador'] as const;
export type UserRole = (typeof USER_ROLES)[number];
