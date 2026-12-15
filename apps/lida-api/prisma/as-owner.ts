// S4: migração só como lida_dono, nunca superusuário nem quem ignora RLS. Uso: npm run migrar -w lida-api
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const url = process.env.OWNER_DATABASE_URL;
if (!url) throw new Error('Defina OWNER_DATABASE_URL (usuário lida_dono).');

const c = new pg.Client({ connectionString: url });
await c.connect();
const { rows } = await c.query('select current_user as nome, rolsuper, rolbypassrls from pg_roles where rolname = current_user');
await c.end();
const r = rows[0];
if (r.nome !== 'lida_dono' || r.rolsuper || r.rolbypassrls) {
  console.error(`Recusado: migração e seed só como lida_dono sem superusuário nem BYPASSRLS (conectado: ${r.nome}).`);
  process.exit(1);
}

const saida = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  env: { ...process.env, DATABASE_URL: url },
  stdio: 'inherit',
  shell: true,
});
process.exit(saida.status ?? 1);
