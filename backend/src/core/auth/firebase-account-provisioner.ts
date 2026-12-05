import { getAuth } from 'firebase-admin/auth';
import type { AppConfig } from '../../config/env.js';
import { AccountExistsError, AccountProvisioner } from './account-provisioner.js';
import { firebaseApp } from './firebase-app.js';

export class FirebaseAccountProvisioner extends AccountProvisioner {
  constructor(private readonly config: AppConfig) {
    super();
  }

  private auth() {
    return getAuth(firebaseApp(this.config));
  }

  async createAccount({ email, password, name }: { email: string; password: string; name: string }) {
    try {
      const user = await this.auth().createUser({ email, password, displayName: name, emailVerified: true });
      return user.uid;
    } catch (error) {
      if ((error as { code?: string }).code === 'auth/email-already-exists') throw new AccountExistsError(email);
      throw error;
    }
  }

  async setPassword(uid: string, password: string) {
    await this.auth().updateUser(uid, { password });
  }

  async deleteAccount(uid: string) {
    await this.auth().deleteUser(uid);
  }
}
