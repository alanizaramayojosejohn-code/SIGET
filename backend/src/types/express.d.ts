import type { Usuario } from '../modules/usuarios/usuario.entity.js';

declare global {
  namespace Express {
    interface Request {
      /** Usuario de SIGET resuelto por el middleware `authenticate`. */
      usuario?: Usuario;
      /** Query validada y transformada por `validateQuery`. */
      consultaValidada?: unknown;
    }
  }
}

export {};
