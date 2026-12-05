export interface VerifiedToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}

/** Valida el ID token que el frontend obtiene al iniciar sesión. */
export abstract class TokenVerifier {
  abstract verify(idToken: string): Promise<VerifiedToken>;
}
