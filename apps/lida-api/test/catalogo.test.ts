// ADR-002 §4, testes 1 e 4; e o db:check com a RLS da fila desligada (OT-005d, N4).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, poolApp, poolDono, urlApp, urlDono } from './ajuda.ts';

const raiz = path.resolve(import.meta.dirname, '../../..');
// ajuda.ts já recusa qualquer cluster que não seja o temporário (5499).
const script = (nome: string) => {
  const r = spawnSync(process.execPath, [`scripts/${nome}`], {
    cwd: raiz, encoding: 'utf8', env: { ...process.env, DATABASE_URL: urlApp, LIDA_PGPORT: '5499' },
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
};

const q = async (sql: string) => (await poolDono.query(sql)).rows;
afterAll(async () => { await poolApp.end(); await poolDono.end(); });

const IMUTAVEIS = ['sis_auditoria', 'rh_historico', 'rh_eventos', 'rh_salarios'];

describe('catálogo', () => {
  it('toda tabela sis_/rh_ tem RLS ligada e forçada', async () => {
    const t = await q("select relname, relrowsecurity, relforcerowsecurity from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and relname ~ '^(sis|rh)_'");
    expect(t.length).toBeGreaterThanOrEqual(13);
    expect(t.filter((r) => !r.relrowsecurity || !r.relforcerowsecurity)).toEqual([]);
  });

  it('toda tabela com organizacao_id tem política de isolamento', async () => {
    const semPolitica = await q(`
      select c.table_name from information_schema.columns c
       where c.table_schema = 'public' and c.column_name = 'organizacao_id'
         and c.table_name not in ('sis_membros', 'sis_auditoria', 'sis_sessoes')
         and not exists (select 1 from pg_policies p where p.tablename = c.table_name and p.policyname like 'isolamento_organizacao%')`);
    expect(semPolitica).toEqual([]);
  });

  it('nenhuma política "true" fora das do lida_auth e do limite de requisições', async () => {
    const abertas = await q(`
      select tablename, policyname, roles::text from pg_policies
       where schemaname = 'public' and (qual = 'true' or with_check = 'true')
         and roles::text <> '{lida_auth}' and tablename <> 'sis_limites_requisicao'`);
    expect(abertas).toEqual([]);
  });

  it('imutáveis têm gatilho contra UPDATE/DELETE e contra TRUNCATE', async () => {
    for (const t of IMUTAVEIS) {
      const g = await q(`select tgname from pg_trigger where tgrelid = 'public.${t}'::regclass and not tgisinternal order by 1`);
      expect(g.map((r) => r.tgname), t).toEqual(['imutavel', 'sem_truncate']);
    }
  });

  it('toda FK entre tabelas de organização inclui organizacao_id', async () => {
    const ruins = await q(`
      select con.conname from pg_constraint con
       where con.contype = 'f' and con.connamespace = 'public'::regnamespace
         and exists (select 1 from pg_attribute a where a.attrelid = con.conrelid and a.attname = 'organizacao_id')
         and exists (select 1 from pg_attribute a where a.attrelid = con.confrelid and a.attname = 'organizacao_id')
         and not exists (select 1 from pg_attribute a where a.attrelid = con.conrelid and a.attnum = any(con.conkey) and a.attname = 'organizacao_id')`);
    expect(ruins).toEqual([]);
  });

  it('lida_app não é dono de nada, não toca nas migrações, não trunca nem desliga RLS', async () => {
    expect(await q("select relname from pg_class where relowner = 'lida_app'::regrole")).toEqual([]);
    for (const p of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      expect((await q(`select has_table_privilege('lida_app', 'public._prisma_migrations', '${p}') as tem`))[0].tem).toBe(false);
    }
    await expect(app({}, 'truncate rh_pessoas cascade')).rejects.toThrow(/permission denied/);
    await expect(app({}, 'alter table rh_pessoas disable row level security')).rejects.toThrow(/must be owner/);
  });
});

describe('db:check: RLS da fila de e-mail', () => {
  // migracao.test e revisor-ot005.test recriam funções em lida_dev; o passo do administrador devolve o dono.
  beforeAll(() => { expect(script('db-donos-auth.mjs').codigo).toBe(0); });

  it('passa no estado normal', () => {
    const r = script('db-check.mjs');
    expect(r.saida).not.toContain('FALHA');
    expect(r.codigo).toBe(0);
    for (const b of ['lida_dev', 'lida_test']) expect(r.saida).toContain(`RLS de sis_fila_email em ${b} · ligada: true · forçada: true`);
  });

  it('recusa RLS não forçada ou desligada, em lida_dev e em lida_test', async () => {
    for (const banco of ['lida_dev', 'lida_test']) {
      const c = new pg.Client({ connectionString: urlDono.replace(/\/lida_test$/, `/${banco}`) });
      await c.connect();
      try {
        for (const [quebrar, voltar] of [['no force', 'force'], ['disable', 'enable']]) {
          await c.query(`alter table sis_fila_email ${quebrar} row level security`);
          const r = script('db-check.mjs');
          await c.query(`alter table sis_fila_email ${voltar} row level security`);
          expect(r.codigo, `${banco} ${quebrar}`).toBe(1);
          expect(r.saida).toContain(`FALHA · ${banco}: sis_fila_email precisa de RLS ligada e forçada`);
          // Só a falha esperada: a recusa não vem de outro desvio.
          expect(r.saida.match(/FALHA/g)).toHaveLength(1);
        }
      } finally {
        await c.query('alter table sis_fila_email enable row level security, force row level security');
        await c.end();
      }
    }
    expect(script('db-check.mjs').codigo).toBe(0);
  });
});
