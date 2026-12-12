import type { User } from '../../modules/usuarios/usuario.entity.js';

export interface Identidad {
  uid: string;
  email: string;
  name?: string;
}

/** Lo que la autenticación necesita del módulo de usuarios. */
export interface DirectorioUsuarios {
  obtenerOCrear(identidad: Identidad): Promise<User>;
  registrarAcceso(usuario: User): Promise<void>;
}
