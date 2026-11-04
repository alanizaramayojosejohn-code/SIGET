# SIGET · API (NestJS)

API REST del Sistema de Gestión de Tesis. Prefijo global `/api`, documentación Swagger en `/api/docs`.

## Arranque

```bash
cp .env.example .env
npm install
npm run start:dev
```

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
