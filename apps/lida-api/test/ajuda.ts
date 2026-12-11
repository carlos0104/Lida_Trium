// Dados fictícios e conexões diretas (dono para semear, lida_app para atacar).
import { randomUUID } from 'node:crypto';
import pg from 'pg';

export const urlDono = process.env.OWNER_DATABASE_URL!;
export const urlApp = process.env.DATABASE_URL!;
if (!urlApp?.includes(':5499/')) throw new Error('Testes só no cluster temporário (npm test).');

export const poolDono = new pg.Pool({ connectionString: urlDono, max: 3 });
export const poolApp = new pg.Pool({ connectionString: urlApp, max: 1 });

export type Escopo = { org?: string; usuario?: string };

export async function como<T>(pool: pg.Pool, e: Escopo, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query("select set_config('app.organizacao_id', $1, true), set_config('app.usuario_id', $2, true)", [e.org ?? '', e.usuario ?? '']);
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (erro) {
    await c.query('rollback');
    throw erro;
  } finally {
    c.release();
  }
}
export const app = <T = any>(e: Escopo, sql: string, params: unknown[] = []) =>
  como(poolApp, e, async (c) => (await c.query(sql, params)) as pg.QueryResult & { rows: T[] });
export const dono = (e: Escopo, sql: string, params: unknown[] = []) => como(poolDono, e, (c) => c.query(sql, params));

const digito = (base: string, pesos: number[]) => {
  const resto = pesos.reduce((s, p, i) => s + p * Number(base[i]), 0) % 11;
  return resto < 2 ? 0 : 11 - resto;
};
const aleatorios = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
export function cpfFicticio() {
  let c = aleatorios(9);
  c += digito(c, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return c + digito(c, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
}
export function cnpjFicticio() {
  let c = aleatorios(8) + '0001';
  c += digito(c, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return c + digito(c, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
}

export async function criarOrganizacao() {
  const org = randomUUID();
  await dono({ org }, 'insert into sis_organizacoes (id, nome) values ($1, $2)', [org, `Org fictícia ${org.slice(0, 6)}`]);
  return org;
}

// Conta do portal nasce já ligada a uma pessoa (DEC-058), na mesma transação.
export async function criarUsuario(org: string, papel: 'admin' | 'rh' | 'gestor' | 'colaborador', email?: string) {
  const usuario = randomUUID();
  return como(poolDono, { org, usuario }, async (c) => {
    await c.query('insert into sis_usuarios (id, nome, email) values ($1, $2, $3)', [usuario, `Usuário ${papel}`, email ?? null]);
    const m = await c.query('insert into sis_membros (usuario_id, papel) values ($1, $2) returning id', [usuario, papel]);
    const p = papel === 'colaborador' ? undefined
      : (await c.query("insert into rh_pessoas (nome, cpf, usuario_id) values ('Pessoa Fictícia', $1, $2) returning id, cpf", [cpfFicticio(), usuario])).rows[0] as { id: string; cpf: string };
    return { usuario, membro: m.rows[0].id as string, pessoa: p! };
  });
}

export async function criarEmpresa(org: string, ...rhs: { membro: string }[]) {
  const e = (await dono({ org }, "insert into rh_empresas (cnpj, razao_social) values ($1, 'Empresa Fictícia') returning id", [cnpjFicticio()])).rows[0].id as string;
  for (const rh of rhs) await dono({ org }, 'insert into sis_membro_empresas (membro_id, empresa_id) values ($1, $2)', [rh.membro, e]);
  return e;
}

export async function criarPessoa(org: string, usuario?: string) {
  const r = await dono({ org }, "insert into rh_pessoas (nome, cpf, usuario_id) values ('Pessoa Fictícia', $1, $2) returning id, cpf", [cpfFicticio(), usuario ?? null]);
  return r.rows[0] as { id: string; cpf: string };
}

export async function criarVinculo(org: string, pessoa: string, empresa: string, extra: { gestor?: string; local?: string; situacao?: string; fim?: string } = {}) {
  const r = await dono({ org },
    "insert into rh_vinculos (pessoa_id, empresa_id, tipo, inicio, situacao, gestor_pessoa_id, local_id, fim) values ($1, $2, 'CLT', '2020-01-01', $3, $4, $5, $6) returning id",
    [pessoa, empresa, extra.situacao ?? 'ativo', extra.gestor ?? null, extra.local ?? null, extra.fim ?? null]);
  return r.rows[0].id as string;
}
