// Confere se o banco da Lida está de pé e se o papel da aplicação está certo.
import 'dotenv/config';
import pg from 'pg';

const url = process.env.DATABASE_URL ?? 'postgresql://lida_app:lida_app_dev_local@localhost:5434/lida_dev';
const c = new pg.Client({ connectionString: url });
try {
  await c.connect();
  const v = await c.query('show server_version');
  const r = await c.query("select current_user, rolsuper, rolbypassrls from pg_roles where rolname = current_user");
  console.log(`OK · PostgreSQL ${v.rows[0].server_version} · usuário ${r.rows[0].current_user} · superusuário: ${r.rows[0].rolsuper} · ignora RLS: ${r.rows[0].rolbypassrls}`);
} catch (e) {
  console.error('Não conectou. O "npm run db" está aberto em outro terminal?', e.message);
  process.exitCode = 1;
} finally {
  await c.end().catch(() => {});
}
