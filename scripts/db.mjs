// Postgres 17 de desenvolvimento, só da Lida: porta 5434, dados em .pgdata (fora do Git).
// Mesmo padrão do CRM Trium (que usa a 5433). Não mexe em nenhum outro Postgres da máquina.
// Deixe rodando num terminal. Ctrl+C para parar. ADR-001.
import 'dotenv/config';
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, rmSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const PORT = 5434;
const OWNER = 'lida';
const OWNER_PASSWORD = process.env.PG_DEV_PASSWORD ?? 'lida_dev_local';
const APP_PASSWORD = process.env.APP_DB_PASSWORD ?? 'lida_app_dev_local';
const BANCOS = ['lida_dev', 'lida_test'];

const here = path.dirname(fileURLToPath(import.meta.url));
const databaseDir = path.resolve(here, '../.pgdata');
const fresh = !existsSync(path.join(databaseDir, 'PG_VERSION'));

const ocupada = await new Promise((resolve) => {
  const s = net.connect(PORT, '127.0.0.1');
  s.once('connect', () => (s.end(), resolve(true)));
  s.once('error', () => resolve(false));
});
if (ocupada) {
  console.log(`Já existe um Postgres na porta ${PORT}. Não subi outro.`);
  process.exit(0);
}

// Trava velha de um Postgres que parou sem desligar (máquina reiniciada, janela fechada).
const trava = path.join(databaseDir, 'postmaster.pid');
if (existsSync(trava)) {
  rmSync(trava);
  console.log('Trava antiga removida (o Postgres tinha parado sem desligar).');
}

const epg = new EmbeddedPostgres({
  databaseDir,
  user: OWNER,
  password: OWNER_PASSWORD,
  port: PORT,
  persistent: true,
  // UTF-8 sempre: no Windows o padrão seria WIN1252.
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
});

if (fresh) await epg.initialise();
await epg.start();
if (fresh) for (const b of BANCOS) await epg.createDatabase(b);

// Papel da aplicação (DEC-025): sem superusuário, sem CREATEROLE, respeita a RLS. Idempotente.
const admin = new pg.Client({ connectionString: `postgresql://${OWNER}:${OWNER_PASSWORD}@localhost:${PORT}/postgres` });
await admin.connect();
const { rows } = await admin.query("select 1 from pg_roles where rolname = 'lida_app'");
await admin.query(`${rows.length ? 'ALTER' : 'CREATE'} ROLE lida_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD ${admin.escapeLiteral(APP_PASSWORD)}`);
for (const b of BANCOS) await admin.query(`GRANT CONNECT ON DATABASE ${b} TO lida_app`);
await admin.end();

console.log(`Postgres 17 da Lida em localhost:${PORT} (bancos ${BANCOS.join(' e ')}). Ctrl+C para parar.`);

const parar = async () => { await epg.stop(); process.exit(0); };
process.on('SIGINT', parar);
process.on('SIGTERM', parar);
