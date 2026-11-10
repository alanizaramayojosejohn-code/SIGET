/** Ya existe una cuenta de Firebase con ese correo. */
export class AccountExistsError extends Error {}

/**
 * Crea y administra cuentas de Firebase desde el servidor (alta masiva, cambio de contraseña).
 * Es una clase abstracta para poder reemplazarla por un doble en las pruebas.
 */
export abstract class AccountProvisioner {
  /** Crea la cuenta (con el correo ya verificado) y devuelve su uid. Lanza `AccountExistsError` si el correo ya tiene cuenta. */
  abstract createAccount(input: { email: string; password: string; name: string }): Promise<string>;

  abstract setPassword(uid: string, password: string): Promise<void>;

  abstract deleteAccount(uid: string): Promise<void>;
}
