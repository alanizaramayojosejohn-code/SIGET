import 'dotenv/config';
import pg from 'pg';

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: false });
await client.connect();
const r = await client.query(`
  select
    current_user as usr,
    current_database() as db,
    has_database_privilege(current_user, current_database(), 'CREATE') as can_create,
    has_database_privilege(current_user, current_database(), 'TEMP') as can_temp
`);
console.log(r.rows[0]);
const schemas = await client.query("select nspname from pg_namespace where nspname like 'siget%' order by 1");
console.log('schemas:', schemas.rows.map((x) => x.nspname).join(', ') || '(none)');
await client.end();
