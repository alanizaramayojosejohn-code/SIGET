import { getAuth } from 'firebase-admin/auth';
import type { ConfigApp } from '../../config/entorno.js';
import { ErrorCuentaExistente, AprovisionadorCuentas } from './aprovisionador-cuentas.js';
import { appFirebase } from './app-firebase.js';

export class AprovisionadorCuentasFirebase extends AprovisionadorCuentas {
  constructor(private readonly config: ConfigApp) {
    super();
  }

  private auth() {
    return getAuth(appFirebase(this.config));
  }

  async crearCuenta({ correo, password, nombre }: { correo: string; password: string; nombre: string }) {
    try {
      const user = await this.auth().createUser({ email: correo, password, displayName: nombre, emailVerified: true });
      return user.uid;
    } catch (error) {
      if ((error as { code?: string }).code === 'auth/email-already-exists') throw new ErrorCuentaExistente(correo);
      throw error;
    }
  }

  async fijarPassword(uid: string, password: string) {
    await this.auth().updateUser(uid, { password });
  }

  async eliminarCuenta(uid: string) {
    await this.auth().deleteUser(uid);
  }
}
