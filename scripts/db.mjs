// Postgres 17 de desenvolvimento, só da Lida: porta 5434, dados em .pgdata (fora do Git).
// Mesmo padrão do CRM Trium (que usa a 5433). Não mexe em nenhum outro Postgres da máquina.
// Deixe rodando num terminal. Ctrl+C para parar. ADR-001 e ADR-002.
import 'dotenv/config';
import EmbeddedPostgres from 'embedded-postgres';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const PGDATA_PADRAO = path.resolve(here, '../.pgdata');

// LIDA_PGDATA + LIDA_PGPORT: só para testar um cluster descartável sem tocar no .pgdata do projeto.
// Andam juntos: a mesma pasta em outra porta atrapalharia um Postgres que está rodando.
const PORT = Number(process.env.LIDA_PGPORT || 5434);
const temOverride = Boolean(process.env.LIDA_PGDATA);
const databaseDir = path.resolve(process.env.LIDA_PGDATA || PGDATA_PADRAO);

// Identidade da pasta (volume + número do arquivo): barra UNC, subst, junção e nome curto 8.3.
const identidade = (p) => {
  try {
    const st = statSync(p, { bigint: true });
    return st.ino === 0n ? null : `${st.dev}:${st.ino}`;
  } catch {
    return null;
  }
};
// Plano B quando a identidade não existe: caminho real, sem diferenciar maiúsculas no Windows.
const pastaReal = (p) => {
  const real = existsSync(p) ? realpathSync.native(p) : p;
  return process.platform === 'win32' ? real.toLowerCase() : real;
};
const mesmaPasta = (a, b) => {
  const ia = identidade(a);
  const ib = identidade(b);
  return (ia !== null && ia === ib) || pastaReal(a) === pastaReal(b);
};
// No Windows, "pasta." e "pasta " apontam para "pasta" por baixo dos panos e enganam qualquer comparação.
const terminaEmPontoOuEspaco = (bruto) =>
  bruto.split(/[\\/]+/).some((trecho) => trecho !== '.' && trecho !== '..' && /[. ]$/.test(trecho));

if (temOverride && terminaEmPontoOuEspaco(process.env.LIDA_PGDATA)) {
  console.error('LIDA_PGDATA não pode ter nome terminado em ponto ou espaço.');
  process.exit(1);
}
if ((PORT === 5434) !== mesmaPasta(databaseDir, PGDATA_PADRAO)) {
  console.error('LIDA_PGDATA e LIDA_PGPORT andam juntos: use outra pasta E outra porta, ou nenhum dos dois.');
  process.exit(1);
}

// "lida" é superusuário e serve só para administrar o cluster (criar papéis e bancos).
const ADMIN = 'lida';
const ADMIN_PASSWORD = process.env.PG_DEV_PASSWORD ?? 'lida_dev_local';
const DONO_PASSWORD = process.env.DONO_DB_PASSWORD ?? 'lida_dono_dev_local';
const APP_PASSWORD = process.env.APP_DB_PASSWORD ?? 'lida_app_dev_local';
const BANCOS = ['lida_dev', 'lida_test'];
const PAPEIS_DA_LIDA = ['lida_dono', 'lida_app', 'lida_auth'];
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

// O número de processo (PID) que o Postgres gravou na trava ainda é de um Postgres vivo?
const postgresVivo = (pid) => {
  try {
    process.kill(pid, 0);
  } catch (e) {
    if (e.code !== 'EPERM') return false;
  }
  if (process.platform !== 'win32') return true;
  try {
    // No Windows os números de processo são reaproveitados: só conta como vivo se for um postgres.
    const saida = execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8' });
    return /postgres/i.test(saida);
  } catch {
    return true;
  }
};

// Trava velha de um Postgres que parou sem desligar (máquina reiniciada, janela fechada).
// Só se apaga no .pgdata do projeto, e só se o Postgres que a criou não estiver mais vivo.
const trava = path.join(databaseDir, 'postmaster.pid');
if (existsSync(trava)) {
  if (temOverride) {
    console.error(`Existe um postmaster.pid em ${databaseDir}. Com LIDA_PGDATA o script nunca apaga essa trava: confirme que nenhum Postgres usa a pasta e apague à mão, ou use outra pasta.`);
    process.exit(1);
  }
  // Um backend em modo monousuário grava o PID negativo: vale o módulo.
  const pid = Math.abs(Number.parseInt(readFileSync(trava, 'utf8').split(/\r?\n/)[0], 10));
  if (!Number.isInteger(pid) || pid === 0) {
    console.error('Não reconheci o conteúdo do postmaster.pid. Não apaguei a trava: confira .pgdata/postmaster.pid e apague à mão se nenhum Postgres usa a pasta.');
    process.exit(1);
  }
  if (postgresVivo(pid)) {
    console.error(`O postmaster.pid aponta para o PID ${pid}, que é um processo postgres, mas a porta ${PORT} está livre. Pode ser outro Postgres da máquina (por exemplo o do CRM) que reaproveitou o número. Confira com pg_ctl status -D .pgdata antes de apagar à mão. Não apaguei a trava.`);
    process.exit(1);
  }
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
  const SEM_PODERES = 'NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION';
  // Dono dos bancos: migração, seed e testes. A aplicação nunca usa.
  await garantirPapel('lida_dono', `LOGIN ${SEM_PODERES}`, DONO_PASSWORD);
  // Aplicação (DEC-025): respeita a RLS.
  await garantirPapel('lida_app', `LOGIN ${SEM_PODERES}`, APP_PASSWORD);
  // Futuro dono das funções de autenticação (ADR-002). Sem login e sem senha.
  await garantirPapel('lida_auth', `NOLOGIN ${SEM_PODERES}`, null);

  // Os três papéis não são membros de ninguém (nem do lida, nem de pg_*, nem entre si): quem for vira
  // superusuário ou lê tudo com SET ROLE. Cada concessão é revogada pelo grantor que a fez (sem o
  // GRANTED BY, o Postgres só remove a feita pelo superusuário) e com CASCADE (se o papel repassou a
  // filiação com ADMIN OPTION, o REVOKE simples falha por dependência). Idempotente.
  const filiacoes = await admin.query(
    `select p.rolname as papel, m.rolname as membro, g.rolname as grantor
       from pg_auth_members am
       join pg_roles p on p.oid = am.roleid
       join pg_roles m on m.oid = am.member
       join pg_roles g on g.oid = am.grantor
      where m.rolname = any($1)
      order by m.rolname, p.rolname, g.rolname`,
    [PAPEIS_DA_LIDA],
  );
  for (const f of filiacoes.rows) {
    const id = (nome) => admin.escapeIdentifier(nome);
    await admin.query(`REVOKE ${id(f.papel)} FROM ${id(f.membro)} GRANTED BY ${id(f.grantor)} CASCADE`);
    console.log(`Filiação indevida removida (ou já removida pela cascata): ${f.membro} era membro de ${f.papel} (concedida por ${f.grantor}).`);
  }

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
