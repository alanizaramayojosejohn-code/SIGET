export interface TokenVerificado {
  uid: string;
  correo?: string;
  correoVerificado: boolean;
  nombre?: string;
}

/** Valida el ID token que el frontend obtiene al iniciar sesión. */
export abstract class VerificadorToken {
  abstract verificar(idToken: string): Promise<TokenVerificado>;
}
