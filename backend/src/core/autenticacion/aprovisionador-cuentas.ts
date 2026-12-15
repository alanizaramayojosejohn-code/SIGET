/** Ya existe una cuenta de Firebase con ese correo. */
export class ErrorCuentaExistente extends Error {}

/** Crea y administra cuentas de Firebase desde el servidor. */
export abstract class AprovisionadorCuentas {
  abstract crearCuenta(input: { correo: string; password: string; nombre: string }): Promise<string>;
  abstract fijarPassword(uid: string, password: string): Promise<void>;
  abstract eliminarCuenta(uid: string): Promise<void>;
}
