// ADR-002 §4, teste 19: volta e ida de novo (em lida_dev do cluster temporário) deixam o mesmo catálogo.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { expect, it } from 'vitest';

const pasta = path.resolve(import.meta.dirname, '../prisma/migrations');
const CATALOGO = `
  select 'tabela ' || c.relname || ' ' || c.relrowsecurity || c.relforcerowsecurity || ' ' || coalesce(c.relacl::text, '') as x
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> '_prisma_migrations'
  union all select 'coluna ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, '')
    from information_schema.columns where table_schema = 'public' and table_name <> '_prisma_migrations'
  union all select 'politica ' || tablename || ' ' || policyname || ' ' || cmd || roles::text || coalesce(qual, '') || coalesce(with_check, '') from pg_policies
  union all select 'funcao ' || oid::regprocedure::text || ' ' || prosecdef || ' ' || md5(replace(prosrc, chr(13), '')) from pg_proc where pronamespace = 'public'::regnamespace
  union all select 'gatilho ' || pg_get_triggerdef(oid) from pg_trigger where not tgisinternal
  union all select 'restricao ' || conname || ' ' || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace and conrelid <> coalesce(to_regclass('public._prisma_migrations'), 0)
  order by 1`;

it('ida, volta e ida', async () => {
  const url = process.env.OWNER_DATABASE_URL!.replace(/\/lida_test$/, '/lida_dev');
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    const foto = async () => (await c.query(CATALOGO)).rows.map((r) => r.x);
    const migracoes = readdirSync(pasta, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    const sql = (m: string, f: string) => readFileSync(path.join(pasta, m, f), 'utf8');
    const antes = await foto();
    for (const m of [...migracoes].reverse()) await c.query(sql(m, 'down.sql'));
    expect(await foto()).toEqual([]);
    for (const m of migracoes) await c.query(sql(m, 'migration.sql'));
    expect(await foto()).toEqual(antes);
  } finally {
    await c.end();
  }
});
