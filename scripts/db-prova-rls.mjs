// Prova da OT-001, só em lida_test e só com dados fictícios:
//  1) conectado como lida_dono, FORCE ROW LEVEL SECURITY vale: sem escopo, 0 linhas;
//  2) o superusuário "lida" passa por cima na mesma tabela;
//  3) lida_auth não consegue conectar.
// Toda tabela é criada em transação com ROLLBACK. Não usa DATABASE_URL: nunca sai de localhost.
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

const PORT = Number(process.env.LIDA_PGPORT || 5434);
const SENHAS = {
  lida: process.env.PG_DEV_PASSWORD ?? 'lida_dev_local',
  lida_dono: process.env.DONO_DB_PASSWORD ?? 'lida_dono_dev_local',
};
const BANCO = 'lida_test';
const TABELA = 'ot001_prova_rls';
const ORG_A = '11111111-1111-1111-1111-111111111111';
const ORG_B = '22222222-2222-2222-2222-222222222222';
const CONSULTA = `select count(*)::int as n from public.${TABELA}`;

const falhas = [];
const conferir = (ok, mensagem) => {
  console.log(`${ok ? 'ok   ' : 'FALHA'} · ${mensagem}`);
  if (!ok) falhas.push(mensagem);
};

const novoCliente = (user, password) => new pg.Client({ host: 'localhost', port: PORT, database: BANCO, user, password });
const conectar = async (user) => {
  const c = novoCliente(user, SENHAS[user]);
  await c.connect();
  return c;
};
const contar = async (c) => (await c.query(CONSULTA)).rows[0].n;
const quem = async (c) =>
  (await c.query('select current_user as nome, rolsuper, rolbypassrls from pg_roles where rolname = current_user')).rows[0];
const escopo = (c, org) => c.query("select set_config('app.organizacao_id', $1, true)", [org]);

// Cria a tabela (dono = quem está na sessão), grava 2 linhas de A e 1 de B pela própria política e limpa o escopo.
const montar = async (c) => {
  await c.query(`create table public.${TABELA} (id serial primary key, organizacao_id uuid not null, rotulo text not null)`);
  await c.query(`alter table public.${TABELA} enable row level security`);
  await c.query(`alter table public.${TABELA} force row level security`);
  await c.query(`create policy isolamento_organizacao on public.${TABELA} for all
    using (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
    with check (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)`);
  for (const [org, rotulos] of [[ORG_A, ['ficticio A1', 'ficticio A2']], [ORG_B, ['ficticio B1']]]) {
    await escopo(c, org);
    for (const r of rotulos) await c.query(`insert into public.${TABELA} (organizacao_id, rotulo) values ($1, $2)`, [org, r]);
  }
  await escopo(c, '');
};

const emTransacaoDescartada = async (user, fn) => {
  const c = await conectar(user);
  try {
    await c.query('begin');
    await fn(c);
  } finally {
    await c.query('rollback').catch(() => {});
    await c.end().catch(() => {});
  }
};

try {
  console.log(`[1] Conectado como lida_dono em ${BANCO}`);
  await emTransacaoDescartada('lida_dono', async (c) => {
    const eu = await quem(c);
    conferir(eu.nome === 'lida_dono' && !eu.rolsuper && !eu.rolbypassrls,
      `usuário ${eu.nome} · superusuário: ${eu.rolsuper} · ignora RLS: ${eu.rolbypassrls}`);
    await montar(c);
    const semEscopo = await contar(c);
    conferir(semEscopo === 0, `lida_dono (dono da tabela) sem escopo: ${semEscopo} linhas (esperado 0)`);
    await escopo(c, ORG_A);
    const comEscopo = await contar(c);
    conferir(comEscopo === 2, `lida_dono com escopo A: ${comEscopo} linhas (esperado 2; mostra que a tabela não está vazia)`);
  });

  // Uma transação não enxerga tabela não confirmada de outra. Por isso a comparação é numa sessão só:
  // o lida cria a mesma tabela assumindo lida_dono e depois volta a ser ele mesmo.
  console.log('[2] Mesma consulta, mesma tabela, sem escopo: lida_dono e depois o superusuário lida');
  await emTransacaoDescartada('lida', async (c) => {
    await c.query('set local role lida_dono');
    await montar(c);
    const comoDono = await contar(c);
    conferir(comoDono === 0, `como lida_dono: ${comoDono} linhas (esperado 0)`);
    await c.query('reset role');
    const eu = await quem(c);
    const comoSuper = await contar(c);
    conferir(eu.rolsuper && comoSuper === 3, `como ${eu.nome} (superusuário: ${eu.rolsuper}): ${comoSuper} linhas (esperado 3: passa por cima do FORCE)`);
  });

  console.log('[3] Nada sobrou');
  const admin = await conectar('lida');
  try {
    const r = await admin.query("select count(*)::int as n from pg_class where relname like 'ot001\\_prova%'");
    conferir(r.rows[0].n === 0, `objetos ot001_prova* depois dos ROLLBACKs: ${r.rows[0].n} (esperado 0)`);

    console.log('[4] Teste negativo: lida_auth não conecta');
    // Sem senha, o erro seria só "senha incorreta" e não provaria o NOLOGIN. Por isso uma senha
    // aleatória, descartada logo em seguida: com a senha certa, o servidor tem de recusar o login.
    const senhaTemporaria = randomBytes(24).toString('hex');
    await admin.query(`alter role lida_auth password ${admin.escapeLiteral(senhaTemporaria)}`);
    try {
      const c = novoCliente('lida_auth', senhaTemporaria);
      try {
        await c.connect();
        conferir(false, 'lida_auth conectou (não deveria)');
        await c.end();
      } catch (e) {
        conferir(e.code === '28000', `recusado · código ${e.code} · "${e.message}"`);
      }
    } finally {
      await admin.query('alter role lida_auth password null');
    }
  } finally {
    await admin.end();
  }
} catch (e) {
  conferir(false, `erro inesperado: ${e.message}`);
}

if (falhas.length) {
  console.error(`PROVA FALHOU (${falhas.length} item(ns)).`);
  process.exitCode = 1;
} else {
  console.log('PROVA OK.');
}
