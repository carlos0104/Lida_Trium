// Postgres 17 de desenvolvimento, só da Lida: porta 5434, dados em .pgdata (fora do Git).
// Mesmo padrão do CRM Trium (que usa a 5433). Não mexe em nenhum outro Postgres da máquina.
// Deixe rodando num terminal. Ctrl+C para parar. ADR-001 e ADR-002.
import 'dotenv/config';
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, realpathSync, rmSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const PGDATA_PADRAO = path.resolve(here, '../.pgdata');

// LIDA_PGDATA + LIDA_PGPORT: só para testar um cluster descartável sem tocar no .pgdata do projeto.
// Andam juntos: a mesma pasta em outra porta apagaria a trava de um Postgres que está rodando.
const PORT = Number(process.env.LIDA_PGPORT || 5434);
const databaseDir = path.resolve(process.env.LIDA_PGDATA || PGDATA_PADRAO);
// Compara a pasta de verdade: no Windows, maiúsculas, junção e nome curto apontam para o mesmo lugar.
const pastaReal = (p) => {
  const real = existsSync(p) ? realpathSync.native(p) : p;
  return process.platform === 'win32' ? real.toLowerCase() : real;
};
if ((PORT === 5434) !== (pastaReal(databaseDir) === pastaReal(PGDATA_PADRAO))) {
  console.error('LIDA_PGDATA e LIDA_PGPORT andam juntos: use outra pasta E outra porta, ou nenhum dos dois.');
  process.exit(1);
}

// "lida" é superusuário e serve só para administrar o cluster (criar papéis e bancos).
const ADMIN = 'lida';
const ADMIN_PASSWORD = process.env.PG_DEV_PASSWORD ?? 'lida_dev_local';
const DONO_PASSWORD = process.env.DONO_DB_PASSWORD ?? 'lida_dono_dev_local';
const APP_PASSWORD = process.env.APP_DB_PASSWORD ?? 'lida_app_dev_local';
const BANCOS = ['lida_dev', 'lida_test'];
const fresh = !existsSync(path.join(databaseDir, 'PG_VERSION'));

const ocupada = await new Promise((resolve) => {
  const s = net.connect(PORT, '127.0.0.1');
  s.once('connect', () => (s.end(), resolve(true)));
  s.once('error', () => resolve(false));
});
if (ocupada) {
  console.log(`Já existe um Postgres na porta ${PORT}. Não subi outro.`);
  console.log('Papéis e configuração só são aplicados na subida: depois de atualizar o código, pare o que está rodando (Ctrl+C) e suba de novo.');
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
  user: ADMIN,
  password: ADMIN_PASSWORD,
  port: PORT,
  persistent: true,
  // UTF-8 sempre: no Windows o padrão seria WIN1252.
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  // Só a própria máquina. Na linha de comando, vale mais que postgresql.conf e ALTER SYSTEM.
  postgresFlags: ['-c', 'listen_addresses=localhost'],
});

if (fresh) await epg.initialise();
await epg.start();

const conectarAdmin = async (database) => {
  const c = new pg.Client({ host: 'localhost', port: PORT, user: ADMIN, password: ADMIN_PASSWORD, database });
  await c.connect();
  return c;
};

// Tudo daqui para baixo é idempotente: roda em toda subida, em cluster novo ou antigo.
try {
  const admin = await conectarAdmin('postgres');

  const garantirPapel = async (nome, atributos, senha) => {
    const { rowCount } = await admin.query('select 1 from pg_roles where rolname = $1', [nome]);
    const clausulaSenha = senha === null ? 'PASSWORD NULL' : `PASSWORD ${admin.escapeLiteral(senha)}`;
    await admin.query(`${rowCount ? 'ALTER' : 'CREATE'} ROLE ${nome} ${atributos} ${clausulaSenha}`);
  };
  const SEM_PODERES = 'NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS';
  // Dono dos bancos: migração, seed e testes. A aplicação nunca usa.
  await garantirPapel('lida_dono', `LOGIN ${SEM_PODERES}`, DONO_PASSWORD);
  // Aplicação (DEC-025): respeita a RLS.
  await garantirPapel('lida_app', `LOGIN ${SEM_PODERES}`, APP_PASSWORD);
  // Futuro dono das funções de autenticação (ADR-002). Sem login e sem senha.
  await garantirPapel('lida_auth', `NOLOGIN ${SEM_PODERES}`, null);

  for (const b of BANCOS) {
    const { rowCount } = await admin.query('select 1 from pg_database where datname = $1', [b]);
    if (!rowCount) await admin.query(`CREATE DATABASE ${b}`);
    await admin.query(`ALTER DATABASE ${b} OWNER TO lida_dono`);
    await admin.query(`GRANT CONNECT ON DATABASE ${b} TO lida_app`);

    const noBanco = await conectarAdmin(b);
    await noBanco.query('ALTER SCHEMA public OWNER TO lida_dono');
    await noBanco.end();
  }
  await admin.end();
} catch (e) {
  console.error('Falha ao preparar papéis e bancos. Parando o Postgres.', e.message);
  await epg.stop();
  process.exit(1);
}

console.log(`Postgres 17 da Lida em localhost:${PORT} (bancos ${BANCOS.join(' e ')}). Ctrl+C para parar.`);

const parar = async () => { await epg.stop(); process.exit(0); };
process.on('SIGINT', parar);
process.on('SIGTERM', parar);
