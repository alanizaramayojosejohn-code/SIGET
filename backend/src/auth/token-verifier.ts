export interface VerifiedToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

/**
 * Valida el ID token que el frontend obtiene al iniciar sesión.
 * Es una clase abstracta para poder reemplazarla por un doble en las pruebas.
 */
export abstract class TokenVerifier {
  /** Lanza `UnauthorizedException` si el token es inválido o venció. */
  abstract verify(idToken: string): Promise<VerifiedToken>;
}
