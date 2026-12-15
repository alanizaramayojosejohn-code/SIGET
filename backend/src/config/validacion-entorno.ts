export interface Entorno {
  PORT: number;
  NODE_ENV: 'development' | 'production' | 'test';
  /** Origen del frontend permitido por CORS (varios separados por coma). */
  FRONTEND_URL: string;
  /** Cadena de conexión a PostgreSQL. */
  DATABASE_URL: string;
  /** Activa TLS hacia la base de datos (proveedores en la nube). */
  DATABASE_SSL: boolean;
  /** Dominio de correo permitido para iniciar sesión (sin @). */
  INSTITUTIONAL_EMAIL_DOMAIN: string;
  /** Correo que nace como administrador en su primer ingreso (opcional). */
  BOOTSTRAP_ADMIN_EMAIL: string;
  /** Carpeta donde se guardan los archivos subidos (disco local). */
  UPLOADS_DIR: string;
  /** Tamaño máximo por archivo, en megabytes. */
  MAX_UPLOAD_MB: number;
  /** Máximo de tesis que un docente puede asesorar como asesor principal. */
  ADVISOR_CAPACITY: number;
  /** Credenciales de la cuenta de servicio de Firebase (opcionales hasta configurarlas). */
  FIREBASE_PROJECT_ID: string;
  FIREBASE_CLIENT_EMAIL: string;
  FIREBASE_PRIVATE_KEY: string;
}

const texto = (valor: unknown, porDefecto: string) =>
  typeof valor === 'string' && valor !== '' ? valor : porDefecto;

/** Valida y normaliza las variables de entorno al arrancar; falla con un mensaje claro. */
export function validarEntorno(config: Record<string, unknown>): Entorno {
  const port = Number(texto(config.PORT, '3000'));
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT inválido: "${texto(config.PORT, '')}"`);
  }

  const nodeEnv = texto(config.NODE_ENV, 'development');
  if (!['development', 'production', 'test'].includes(nodeEnv)) {
    throw new Error(`NODE_ENV inválido: "${nodeEnv}"`);
  }

  const maxUpload = Number(texto(config.MAX_UPLOAD_MB, '20'));
  if (!Number.isFinite(maxUpload) || maxUpload <= 0 || maxUpload > 200) {
    throw new Error(`MAX_UPLOAD_MB inválido: "${texto(config.MAX_UPLOAD_MB, '')}"`);
  }

  const capacity = Number(texto(config.ADVISOR_CAPACITY, '8'));
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
    throw new Error(`ADVISOR_CAPACITY inválido: "${texto(config.ADVISOR_CAPACITY, '')}"`);
  }

  return {
    PORT: port,
    NODE_ENV: nodeEnv as Entorno['NODE_ENV'],
    FRONTEND_URL: texto(config.FRONTEND_URL, 'http://localhost:5173'),
    DATABASE_URL: texto(
      config.DATABASE_URL,
      nodeEnv === 'test'
        ? 'postgres://siget:siget@localhost:5432/siget_test'
        : 'postgres://siget:siget@localhost:5432/siget',
    ),
    DATABASE_SSL: texto(config.DATABASE_SSL, 'false') === 'true',
    INSTITUTIONAL_EMAIL_DOMAIN: texto(config.INSTITUTIONAL_EMAIL_DOMAIN, 'sistemas.edu.bo').replace(/^@/, '').toLowerCase(),
    BOOTSTRAP_ADMIN_EMAIL: texto(config.BOOTSTRAP_ADMIN_EMAIL, '').toLowerCase(),
    UPLOADS_DIR: texto(config.UPLOADS_DIR, './uploads'),
    MAX_UPLOAD_MB: maxUpload,
    ADVISOR_CAPACITY: capacity,
    FIREBASE_PROJECT_ID: texto(config.FIREBASE_PROJECT_ID, ''),
    FIREBASE_CLIENT_EMAIL: texto(config.FIREBASE_CLIENT_EMAIL, ''),
    FIREBASE_PRIVATE_KEY: texto(config.FIREBASE_PRIVATE_KEY, ''),
  };
}
