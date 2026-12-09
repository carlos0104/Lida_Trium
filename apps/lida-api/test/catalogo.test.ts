// ADR-002 §4, testes 1 e 4.
import { afterAll, describe, expect, it } from 'vitest';
import { app, poolApp, poolDono } from './ajuda.ts';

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
