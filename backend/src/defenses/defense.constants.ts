export const DEFENSE_MODES = ['presencial', 'virtual'] as const;
export type DefenseMode = (typeof DEFENSE_MODES)[number];

export const DEFENSE_STATUSES = ['programada', 'realizada'] as const;
export type DefenseStatus = (typeof DEFENSE_STATUSES)[number];

/** Duración que se reserva a cada sustentación para evitar que un jurado tenga dos a la vez. */
export const DEFENSE_DURATION_MINUTES = 120;
