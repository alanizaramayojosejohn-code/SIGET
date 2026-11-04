# SIGET · API (NestJS)

API REST del Sistema de Gestión de Tesis. Prefijo global `/api`, documentación Swagger en `/api/docs`.

## Arranque

```bash
docker compose up -d        # desde la raíz del repo: PostgreSQL 16 en :5432
cp .env.example .env
npm install
npm run start:dev
```

Las migraciones se ejecutan solas al arrancar. Para las pruebas e2e hace falta una base `siget_test`
(mismo usuario y contraseña): `createdb -U siget siget_test`.

- API: http://localhost:3000/api
- Salud: http://localhost:3000/api/health
- Swagger: http://localhost:3000/api/docs

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run start:dev` | Servidor con recarga |
| `npm run build` | Compila a `dist/` |
| `npm test` | Pruebas unitarias |
| `npm run test:e2e` | Pruebas e2e |
| `npm run lint` | Linter |

## Variables de entorno

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `PORT` | `3000` | Puerto HTTP |
| `NODE_ENV` | `development` | Entorno |
| `FRONTEND_URL` | `http://localhost:5173` | Origen(es) permitidos por CORS |
| `DATABASE_URL` | `postgres://siget:siget@localhost:5432/siget` | Conexión a PostgreSQL |
| `DATABASE_SSL` | `false` | TLS hacia la base de datos |
| `INSTITUTIONAL_EMAIL_DOMAIN` | `siget.edu.pe` | Único dominio de correo que puede ingresar |
| `BOOTSTRAP_ADMIN_EMAIL` | _(vacío)_ | Correo que nace administrador en su primer ingreso |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | _(vacío)_ | Cuenta de servicio de Firebase |

## Base de datos

- PostgreSQL con TypeORM. El esquema cambia **solo** con migraciones (`src/database/migrations`), nunca con `synchronize`.
- Todas las entidades extienden `BaseEntity`: clave primaria **UUIDv7** generada en la aplicación.

## Autenticación

El frontend inicia sesión con **Firebase Authentication** y envía el ID token en cada petición:

```
Authorization: Bearer <ID token de Firebase>
```

La API valida el token con Firebase Admin y exige un correo **verificado** del dominio institucional
(`INSTITUTIONAL_EMAIL_DOMAIN`). El **rol vive en la base de datos**, no en Firebase:

- Primer ingreso → se crea el usuario como `universitario` (o `administrador` si coincide con `BOOTSTRAP_ADMIN_EMAIL`).
- El administrador cambia roles y activa/desactiva cuentas con `PATCH /api/users/:id`.
- Todo endpoint exige sesión salvo los marcados con `@Public()`; los permisos se declaran con `@Roles(...)`.

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/auth/me` | Cualquier usuario autenticado |
| GET | `/api/users` · `/api/users/:id` | `administrador` |
| PATCH | `/api/users/:id` | `administrador` |

Configurar Firebase: Consola → Configuración del proyecto → Cuentas de servicio → *Generar nueva clave privada*,
y copiar `project_id`, `client_email` y `private_key` al `.env` (la clave con los saltos de línea como `\n`).

## Tesis y tutores

Cada estudiante (usuario `universitario`) tiene **una** tesis; a cada tesis se le asignan docentes con un rol:
`asesor` (uno solo), `coasesor` o `metodologo`. El código de expediente (`EXP-2026-0001`) se genera solo.

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/api/theses?page&limit&status&q` | Cada rol ve lo suyo: administrador todas, docente las que asesora, universitario la propia |
| GET | `/api/theses/mine` | `universitario`: su tesis con sus tutores |
| GET | `/api/theses/:id` | Si tienes acceso a esa tesis |
| POST | `/api/theses` | `administrador` (acepta `tutors: [{ tutorId, role }]`) |
| PATCH | `/api/theses/:id` | `administrador` edita todo; el asesor de la tesis solo cambia el estado a `observada`, `en_desarrollo` o `en_revision` |
| PUT | `/api/theses/:id/tutors/:tutorId` | `administrador`: asigna o cambia el rol de un tutor |
| DELETE | `/api/theses/:id/tutors/:tutorId` | `administrador` |
| GET | `/api/users?role=docente` | `administrador`: docentes disponibles para asignar |

`PATCH /api/users/:id` ahora también acepta `studentCode` (`2019-45088`) y `area`.
