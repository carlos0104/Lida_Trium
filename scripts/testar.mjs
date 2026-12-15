// "npm test": sobe um cluster descartável (porta 5499, pasta nova no temporário), migra como lida_dono,
// roda o passo do administrador, o db:check e os testes, e derruba tudo. Nunca usa a 5434 nem o .pgdata.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const api = path.join(raiz, 'apps/lida-api');
const porta = '5499';
const dados = mkdtempSync(path.join(tmpdir(), 'lida-teste-'));
const url = (user, banco) => `postgresql://${user}:${user}_dev_local@localhost:${porta}/${banco}`;
const chave = () => randomBytes(32).toString('base64');

const env = {
  ...process.env,
  LIDA_PGPORT: porta,
  LIDA_PGDATA: dados,
  PG_DEV_PASSWORD: 'lida_dev_local',
  DONO_DB_PASSWORD: 'lida_dono_dev_local',
  APP_DB_PASSWORD: 'lida_app_dev_local',
  NODE_ENV: 'test',
  DATABASE_URL: url('lida_app', 'lida_test'),
  OWNER_DATABASE_URL: url('lida_dono', 'lida_test'),
  // Chaves novas a cada execução, só em memória.
  JWT_SECRET: chave(),
  JWT_REFRESH_SECRET: chave(),
  AUTH_SECRETS_KEY: chave(),
  AUTH_HMAC_KEY: chave(),
  LIDA_DADOS_KEY: chave(),
};

const banco = spawn(process.execPath, ['scripts/db.mjs'], { cwd: raiz, env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
const pronto = new Promise((ok, erro) => {
  const ouvir = (d) => {
    log += d;
    if (log.includes('Ctrl+C para parar')) ok();
  };
  banco.stdout.on('data', ouvir);
  banco.stderr.on('data', ouvir);
  banco.on('exit', () => erro(new Error(`o banco temporário não subiu:\n${log.slice(-2000)}`)));
});

const rodar = (cmd, args, cwd, extra = {}) => {
  const r = spawnSync(cmd, args, { cwd, env: { ...env, ...extra }, stdio: 'inherit', shell: cmd === 'npx' });
  if (r.status !== 0) throw new Error(`falhou: ${cmd} ${args.join(' ')}`);
};

let codigo = 0;
try {
  await pronto;
  for (const b of ['lida_dev', 'lida_test']) {
    rodar('npx', ['tsx', 'prisma/as-owner.ts'], api, { OWNER_DATABASE_URL: url('lida_dono', b) });
  }
  rodar(process.execPath, ['scripts/db-donos-auth.mjs'], raiz);
  rodar(process.execPath, ['scripts/db-check.mjs'], raiz, { DATABASE_URL: url('lida_app', 'lida_dev') });
  rodar('npx', ['tsc', '--noEmit'], api);
  rodar('npx', ['vitest', 'run', ...process.argv.slice(2)], api);
} catch (e) {
  console.error(e.message);
  codigo = 1;
} finally {
  const so = process.platform === 'win32' ? ['windows-x64', 'pg_ctl.exe'] : ['linux-x64', 'pg_ctl'];
  const pgCtl = path.join(raiz, 'node_modules/@embedded-postgres', so[0], 'native/bin', so[1]);
  spawnSync(pgCtl, ['stop', '-D', dados, '-m', 'fast'], { stdio: 'ignore' });
  banco.kill();
  try { rmSync(dados, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch {}
}
process.exit(codigo);
