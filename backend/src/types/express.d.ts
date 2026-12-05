import type { User } from '../users/user.entity.js';

declare global {
  namespace Express {
    interface Request {
      /** Usuario de SIGET resuelto por el middleware `authenticate`. */
      user?: User;
      /** Query validada y transformada por `validateQuery`. */
      validatedQuery?: unknown;
    }
  }
}

export {};
