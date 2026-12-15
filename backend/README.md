# SIGET · API (Express)

API REST del Sistema de Gestión de Tesis. Prefijo global `/api`, documentación Swagger en `/api/docs`.

## Arranque

```bash
docker compose up -d        # desde la raíz del repo: PostgreSQL 16 en :5432
cp .env.example .env
npm install
npm run dev:express         # desarrollo (recarga)
```

Producción local:

```bash
npm run build:express        # compila a dist/
npm run start:express        # arranque oficial (node dist/main.express.js)
```

- API: http://localhost:3000/api
- Salud: http://localhost:3000/api/salud
- Swagger: http://localhost:3000/api/docs

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev:express` | Servidor con recarga (`tsx watch src/main.express.ts`) |
| `npm run start:express` | Servidor de producción (`node dist/main.express.js`; build previo con `npm run build:express`) |
| `npm run build:express` | Compila a `dist/` (`tsc -p tsconfig.build.json`) |
| `npm run lint` | Linter (`oxlint --type-aware src/ test/`) |
| `npm test` | Tests unitarios (`vitest`) |
| `npm run test:e2e` | Tests e2e (`vitest run --config ./vitest.config.e2e.ts`) |

## Variables de entorno

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `PORT` | `3000` | Puerto HTTP |
| `NODE_ENV` | `development` | Entorno |
| `FRONTEND_URL` | `http://localhost:5173` | Origen(es) permitidos por CORS |
| `DATABASE_URL` | `postgres://siget:siget@localhost:5432/siget` | Conexión a PostgreSQL |
| `DATABASE_SSL` | `false` | TLS hacia la base de datos |
| `INSTITUTIONAL_EMAIL_DOMAIN` | `sistemas.edu.bo` | Único dominio de correo que puede ingresar |
| `BOOTSTRAP_ADMIN_EMAIL` | _(vacío)_ | Correo que nace administrador en su primer ingreso |
| `ADVISOR_CAPACITY` | `8` | Máximo de tesis por docente como asesor principal |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | _(vacío)_ | Cuenta de servicio de Firebase |
| `UPLOADS_DIR` | `./uploads` | Directorio de archivos subidos |
| `MAX_UPLOAD_MB` | `20` | Límite de tamaño por archivo subido |

## Base de datos

- PostgreSQL con TypeORM. El esquema cambia **solo** con migraciones (`src/database/migrations`), nunca con `synchronize`.
- Las entidades extienden `BaseEntity`: clave primaria **UUIDv7** generada en la aplicación.

## Autenticación

El frontend inicia sesión con **Firebase Authentication** y envía el ID token en cada petición:

```
Authorization: Bearer <ID token de Firebase>
```

La API valida el token con Firebase Admin y exige un correo **verificado** del dominio institucional
(`INSTITUTIONAL_EMAIL_DOMAIN`). El **rol vive en la base de datos**, no en Firebase:

- Primer ingreso → se crea el usuario como `universitario` (o `administrador` si coincide con `BOOTSTRAP_ADMIN_EMAIL`).
- El administrador cambia roles y activa/desactiva cuentas con `PATCH /api/usuarios/:id`.
- Todo endpoint exige sesión salvo los marcados públicos; los permisos se declaran con `authorize('rol')` en el `protectedRouter`.

## Arquitectura

- `src/main.express.ts` → `src/app.ts` (`createApp`) → `src/container.ts` (`buildContainer`) → `src/modules/<feature>/`.
- Infraestructura transversal en `src/core/` (`auth`, `audit`, `http`, `uploads`, `logger`).
- La capa de repositorios se materializa como inyección de `Repository<Entity>` desde el composition root.
- La norma completa (capas, dependencias, nomenclatura, contrato, checklist) vive en `docs/arquitectura-backend.md`.

## Verificación

```bash
npx tsc --noEmit -p tsconfig.build.json
npx oxlint --type-aware src/ test/
npx vitest run --config ./vitest.config.e2e.ts test/express.e2e-spec.ts   # smoke sin PostgreSQL
```
