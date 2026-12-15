import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { crearDataSource } from './src/db/fuente-datos.js';
import { cargarConfig } from './src/config/entorno.js';

async function main() {
  // 1) crear esquema siget_test en la DB actual (siget)
  const pg = await import('pg');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL!, ssl: false });
  await client.connect();
  await client.query(`CREATE SCHEMA IF NOT EXISTS siget_test`);
  console.log('schema siget_test creado');
  // setear search_path para la sesión
  await client.query('SET search_path TO siget_test,public');
  console.log('search_path seteado a siget_test,public');

  // 2) cargar config y crear DataSource apuntando al mismo servidor pero con el esquema via URL options
  // Usamos process.env pero sobrescribimos DATABASE_URL para incluir options
  const config = cargarConfig({
    ...process.env,
    DATABASE_URL: 'postgres://siget:siget@localhost:5432/siget?options=-c%20search_path%3Dsiget_test%2Cpublic',
    NODE_ENV: 'test' as NodeJS.ProcessEnv['NODE_ENV'],
    BOOTSTRAP_ADMIN_EMAIL: 'admin@sistemas.edu.bo',
  });
  console.log('config loaded, DATABASE_URL:', config.DATABASE_URL);

  // creamos el DataSource (ejecuta migrations)
  const ds = await crearDataSource(config);
  console.log('DataSource initialized');

  // 3) verificar esquema actual y cantidad de tablas en siget_test
  const schemaRes = await ds.query('SELECT current_schema() AS schema');
  console.log('current_schema:', schemaRes.rows[0]);

  // listar tablas en el schema actual
  const tables = await ds.query(`
    SELECT table_name FROM information_schema.tables 
    WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `);
  console.log('tablas en schema actual:', tables.rows.map((r: any) => r.table_name).join(', ') || '(ninguna)');

  // 4) sanity: ver una fila de ejemplo
  const sample = await ds.query('SELECT * FROM "users" LIMIT 1');
  console.log('fila sample users:', sample.rows.length ? sample.rows[0] : '(ninguna)');

  // destruir
  await ds.destroy();
  await client.end();
  console.log('done');
}

main().catch((e) => {
  console.error('ERROR:', e);
  process.exit(1);
});
