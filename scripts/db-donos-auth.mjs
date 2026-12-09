// Passo do administrador do cluster, depois de cada migração: "npm run db:donos-auth" com o banco de pé.
// Só no Postgres local. A lista está em funcoes-auth.mjs. Depois dele, rode "npm run db:check".
import 'dotenv/config';
import pg from 'pg';
import { FUNCOES_AUTH, passarDonoParaAuth } from './funcoes-auth.mjs';

const port = Number(process.env.LIDA_PGPORT || 5434);
const password = process.env.PG_DEV_PASSWORD ?? 'lida_dev_local';

if (!FUNCOES_AUTH.length) console.log('Lista de funções do lida_auth vazia: nada a fazer.');
else {
  for (const database of ['lida_dev', 'lida_test']) {
    const c = new pg.Client({ host: 'localhost', port, user: 'lida', password, database });
    try {
      await c.connect();
      for (const linha of await passarDonoParaAuth(c)) console.log(`${database} · ${linha}`);
    } catch (e) {
      console.error(`FALHA · ${database} · ${e.message || e.code}`);
      process.exitCode = 1;
    } finally {
      await c.end().catch(() => {});
    }
  }
}
