import type { Usuario } from '../../modules/usuarios/usuario.entity.js';

export interface Identidad {
  uid: string;
  correo: string;
  nombre?: string;
}

/** Lo que la autenticación necesita del módulo de usuarios. */
export interface DirectorioUsuarios {
  obtenerOCrear(identidad: Identidad): Promise<Usuario>;
  registrarAcceso(usuario: Usuario): Promise<void>;
}
