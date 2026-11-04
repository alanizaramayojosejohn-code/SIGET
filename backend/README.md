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

## Base de datos

- PostgreSQL con TypeORM. El esquema cambia **solo** con migraciones (`src/database/migrations`), nunca con `synchronize`.
- Todas las entidades extienden `BaseEntity`: clave primaria **UUIDv7** generada en la aplicación.
