/** Ya existe una cuenta de Firebase con ese correo. */
export class AccountExistsError extends Error {}

/** Crea y administra cuentas de Firebase desde el servidor. */
export abstract class AccountProvisioner {
  abstract createAccount(input: { email: string; password: string; name: string }): Promise<string>;
  abstract setPassword(uid: string, password: string): Promise<void>;
  abstract deleteAccount(uid: string): Promise<void>;
}
