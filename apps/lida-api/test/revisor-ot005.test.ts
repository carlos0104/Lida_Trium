// Testes do Revisor (OT-005): tentativas de contorno de DEC-058, 059, 060 e 062, concorrência da trava de
// contato e ida e volta só da migração da OT-005 com avisos na fila. Dados fictícios.
// "RESIDUAL" = comportamento atual registrado de propósito (não é regra nova); se mudar, o teste avisa.
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { desconectar } from '../src/base/db.ts';
import * as a from './ajuda.ts';
import * as api from './api.ts';

type Sessao = Awaited<ReturnType<typeof api.entrarPortal>>;
let org: string, orgB: string, X: string, Y: string, XB: string;
let rh: Sessao, rhY: Sessao, rhB: Sessao;
const dia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

function enviar(quem: Sessao, empresaId: string, pessoa: Record<string, unknown> = {}, vinculo: Record<string, unknown> = {}) {
  return quem.c.post('/api/pessoas', {
    pessoa: { nome: 'Pessoa Fictícia', cpf: a.cpfFicticio(), ...pessoa },
    vinculo: { empresaId, tipo: 'CLT', inicio: '2024-01-01', situacao: 'ativo', ...vinculo },
  });
}
async function desligar(vinculoId: string) {
  await rh.c.patch(`/api/vinculos/${vinculoId}`, { vigencia: dia(), situacao: 'em_desligamento' }).expect(200);
  await rh.c.patch(`/api/vinculos/${vinculoId}`, { vigencia: dia(), situacao: 'desligado', fim: dia() }).expect(200);
}

beforeAll(async () => {
  org = await a.criarOrganizacao();
  orgB = await a.criarOrganizacao();
  rh = await api.entrarPortal(org, 'rh');
  rhY = await api.entrarPortal(org, 'rh');
  rhB = await api.entrarPortal(orgB, 'rh');
  X = await a.criarEmpresa(org, rh);
  Y = await a.criarEmpresa(org, rhY);
  XB = await a.criarEmpresa(orgB, rhB);
});
afterAll(async () => { await desconectar(); await a.poolApp.end(); await a.poolDono.end(); });

describe('DEC-058: contorno pelo lida_app', () => {
  it('RH não troca a ligação de conta do portal, não muda papel de filiação e não chama a função do aviso', async () => {
    const meu = { org, usuario: rh.usuario };
    const g = await a.criarUsuario(org, 'gestor');
    const outra = await a.criarPessoa(org);
    await a.criarVinculo(org, outra.id, X);
    const col = await a.criarUsuario(org, 'colaborador');
    // Passar a conta do gestor para outra pessoa (deixaria a pessoa original sem ligação).
    await expect(a.app(meu, 'update rh_pessoas set usuario_id = $1 where id = $2', [g.usuario, outra.id]))
      .rejects.toThrow(/rh_pessoas_organizacao_id_usuario_id_key/);
    // Ligar a própria conta a outra pessoa.
    await expect(a.app(meu, 'update rh_pessoas set usuario_id = $1 where id = $2', [rh.usuario, outra.id]))
      .rejects.toThrow(/ninguém altera o acesso da própria pessoa/);
    // Promover filiação de colaborador a RH pelo app.
    await expect(a.app(meu, "update sis_membros set papel = 'rh' where id = $1", [col.membro]))
      .rejects.toThrow(/só administrador altera esta filiação/);
    // Função de gatilho SECURITY DEFINER chamada direto.
    await expect(a.app(meu, 'select rh_avisar_troca_contato()')).rejects.toThrow(/permission denied for function rh_avisar_troca_contato/);
  });
});

describe('9ª função SECURITY DEFINER (achado M1)', () => {
  it('ACHADO M1: trocar sis_email_normal (dona lida_dono, fora do md5) faz código rodar como lida_auth no gatilho', async () => {
    const p = await a.criarPessoa(org);
    await a.dono({ org }, 'update rh_pessoas set email_contato = $1 where id = $2', [api.email(), p.id]);
    const destino = await a.como(a.poolDono, { org }, async (c) => {
      await c.query("create or replace function public.sis_email_normal(p text) returns text language sql immutable as $$ select current_user::text || ':' || p $$");
      await c.query('update rh_pessoas set email_contato = $1 where id = $2', [api.email(), p.id]);
      await c.query('alter table sis_fila_email no force row level security');
      const r = await c.query("select destino from sis_fila_email where tipo = 'aviso_troca_email' and destino like 'lida%:%'");
      throw Object.assign(new Error('desfaz'), { destino: r.rows[0]?.destino });
    }).catch((e) => e.destino);
    expect(destino).toMatch(/^lida_auth:/);
  });
});

describe('DEC-059: gestor', () => {
  it('pessoa só em pré-admissão na empresa do RH não é aceita como gestor (igual a id inexistente)', async () => {
    const pre = await a.criarPessoa(org);
    await a.criarVinculo(org, pre.id, X, { situacao: 'pre_admissao' });
    const inexistente = await enviar(rh, X, {}, { gestorPessoaId: randomUUID() });
    const r = await enviar(rh, X, {}, { gestorPessoaId: pre.id });
    expect([r.status, r.text]).toEqual([404, inexistente.text]);
  });
});

describe('DEC-060: contornos (RESIDUAL, ver Pendências 2 e 8 da OT)', () => {
  it('RESIDUAL: alias com +tag do login do RH passa (mesma caixa de correio na maioria dos provedores)', async () => {
    const alias = rh.email.replace('@', '+lida@');
    await enviar(rh, X, { emailContato: alias }).expect(201);
  });

  it('RESIDUAL: telefone do gestor sem DDD passa', async () => {
    const g = await api.entrarPortal(org, 'gestor');
    await a.dono({ org }, 'update rh_pessoas set telefone = $1 where id = $2', ['(11) 98765-4321', g.pessoa.id]);
    await enviar(rh, X, { telefone: '(11) 98765-4321' }).expect(409);
    await enviar(rh, X, { telefone: '98765-4321' }).expect(201);
  });

  it('RESIDUAL: a comparação é só dentro da organização (login de usuário do portal de outra org passa)', async () => {
    await enviar(rhB, XB, { emailContato: rh.email }).expect(201);
  });

  it('concorrência: duas transações com o mesmo contato não passam juntas', async () => {
    const repetido = api.email();
    const usuario = randomUUID();
    const t1 = await a.poolApp.connect();
    const t2 = new pg.Client({ connectionString: a.urlDono });
    await t2.connect();
    try {
      // T1 (RH pelo app): colaborador com o e-mail; trava tomada e ainda sem COMMIT.
      await t1.query('begin');
      await t1.query("select set_config('app.organizacao_id', $1, true), set_config('app.usuario_id', $2, true)", [org, rh.usuario]);
      await t1.query("insert into rh_pessoas (nome, cpf, email_contato) values ('Pessoa Fictícia', $1, $2)", [a.cpfFicticio(), repetido]);
      await t1.query('set constraints all immediate');
      // T2 (dono): conta do portal com esse e-mail de login, na mesma organização.
      await t2.query('begin');
      await t2.query("select set_config('app.organizacao_id', $1, true), set_config('app.usuario_id', $2, true)", [org, usuario]);
      await t2.query("insert into sis_usuarios (id, nome, email) values ($1, 'x', $2)", [usuario, repetido]);
      await t2.query("insert into sis_membros (usuario_id, papel) values ($1, 'gestor')", [usuario]);
      await t2.query("insert into rh_pessoas (nome, cpf, usuario_id) values ('Pessoa Fictícia', $1, $2)", [a.cpfFicticio(), usuario]);
      const segundo = t2.query('set constraints all immediate').then(() => 'passou', (e: Error) => e.message);
      await new Promise((r) => setTimeout(r, 500));
      await t1.query('commit');
      expect(await segundo).toMatch(/CONTATO_NAO_PERMITIDO/);
    } finally {
      await t2.query('rollback').catch(() => {});
      await t2.end();
      await t1.query('rollback').catch(() => {});
      t1.release();
    }
  });
});

describe('DEC-064 (OT-005b): contornos', () => {
  const recusado = { erro: 'CONTATO_NAO_PERMITIDO' };

  it('pessoa sem conta não ganha a exceção: login ou telefone de conta do portal segue 409, no cadastro e na alteração', async () => {
    const g = await api.entrarPortal(org, 'gestor');
    const foneG = `119${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
    await a.dono({ org }, 'update rh_pessoas set telefone = $1 where id = $2', [foneG, g.pessoa.id]);
    const outra = (await enviar(rh, X).expect(201)).body.pessoaId as string;
    for (const contato of [{ emailContato: g.email }, { emailContato: g.email.toUpperCase() }, { emailContato: rh.email }, { telefone: foneG }]) {
      expect((await enviar(rh, X, contato).expect(409)).body).toEqual(recusado);
      expect((await rh.c.patch(`/api/pessoas/${outra}`, contato).expect(409)).body).toEqual(recusado);
    }
  });

  it('a própria pessoa do portal não recebe o login nem o telefone de OUTRA conta', async () => {
    const g1 = await api.entrarPortal(org, 'gestor');
    const g2 = await api.entrarPortal(org, 'gestor');
    await a.criarVinculo(org, g1.pessoa.id, X);
    await rh.c.patch(`/api/pessoas/${g1.pessoa.id}`, { emailContato: g1.email }).expect(200); // DEC-064
    expect((await rh.c.patch(`/api/pessoas/${g1.pessoa.id}`, { emailContato: g2.email }).expect(409)).body).toEqual(recusado);
    // Caminho inverso: contato (que não é login) da pessoa de g1 vira o login de g2; ao mexer na filiação, a trava recusa.
    const contato = api.email();
    await rh.c.patch(`/api/pessoas/${g1.pessoa.id}`, { emailContato: contato }).expect(200);
    await a.dono({ usuario: g2.usuario }, 'update sis_usuarios set email = $1 where id = $2', [contato, g2.usuario]);
    await expect(a.dono({ org }, "update sis_membros set papel = 'rh' where usuario_id = $1", [g2.usuario])).rejects.toThrow(/CONTATO_NAO_PERMITIDO/);
  });

  it('RESIDUAL (B2 ampliado): RH no escopo, direto no banco pelo lida_app, religa a conta de um gestor a outra pessoa', async () => {
    const g = await api.entrarPortal(org, 'gestor');
    await a.criarVinculo(org, g.pessoa.id, X);
    const q = await a.criarPessoa(org);
    await a.criarVinculo(org, q.id, X);
    const r = await a.como(a.poolApp, { org, usuario: rh.usuario }, async (c) => {
      await c.query('update rh_pessoas set usuario_id = null where id = $1', [g.pessoa.id]);
      await c.query('update rh_pessoas set usuario_id = $1, email_contato = $2 where id = $3', [g.usuario, g.email, q.id]);
      await c.query('set constraints all immediate');
      return 'passou';
    }).catch((e: Error) => e.message);
    // Não há rota da API que mexa em usuario_id; registrado para o desenho da R7/R6.
    expect(r).toBe('passou');
  });
});

describe('DEC-062: contornos do desligamento', () => {
  it('renovar a sessão depois do desligamento não devolve acesso', async () => {
    const s = await api.entrarPortal(org, 'gestor');
    const v = await a.criarVinculo(org, s.pessoa.id, X);
    await desligar(v);
    // Sem passar antes pelo /eu (que revoga a sessão).
    const r = await s.c.post('/api/auth/renovar');
    await s.c.get('/api/auth/eu').expect(401);
    expect((await a.dono({ usuario: s.usuario }, 'select count(*)::int as n from sis_sessoes where usuario_id = $1 and revogada_em is null', [s.usuario])).rows[0].n).toBe(0);
    // ACHADO B6: a renovação em si ainda responde 200 (o token novo cai no uso seguinte, sem dado).
    expect(r.status).toBe(200);
  });

  it('desligado que ganha novo vínculo em pré-admissão continua sem acesso ao portal', async () => {
    const s = await api.entrarPortal(org, 'rh');
    const v = await a.criarVinculo(org, s.pessoa.id, X);
    await desligar(v);
    await a.criarVinculo(org, s.pessoa.id, Y, { situacao: 'pre_admissao' });
    await api.zerarLimites();
    await api.cliente().post('/api/auth/login', { email: s.email, senha: api.SENHA }).expect(401);
  });
});

describe('migrações da OT-005 e OT-005b: volta e ida com avisos na fila', () => {
  const pasta = path.resolve(import.meta.dirname, '../prisma/migrations/20261210000001_ot005');
  const pastaB = path.resolve(import.meta.dirname, '../prisma/migrations/20261214000001_ot005b');
  const CATALOGO = `
    select 'coluna ' || table_name || '.' || column_name || ' ' || is_nullable as x from information_schema.columns where table_schema = 'public'
    union all select 'funcao ' || oid::regprocedure::text || ' ' || prosecdef || ' ' || md5(replace(prosrc, chr(13), '')) from pg_proc where pronamespace = 'public'::regnamespace
    union all select 'gatilho ' || pg_get_triggerdef(oid) from pg_trigger where not tgisinternal
    union all select 'restricao ' || conname || ' ' || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace
    order by 1`;

  it('a volta deixa o catálogo anterior e apaga só os avisos; a ida da OT-005b apaga o telefone já gravado', async () => {
    const c = new pg.Client({ connectionString: a.urlDono.replace(/\/lida_test$/, '/lida_dev') });
    await c.connect();
    try {
      const foto = async () => (await c.query(CATALOGO)).rows.map((r) => r.x ?? Object.values(r)[0]);
      const depois = await foto();
      // Dados: organização, conta do portal com pessoa, troca de contato (aviso só ao e-mail) e um código comum.
      const o = randomUUID(), u = randomUUID();
      await c.query('begin');
      await c.query("select set_config('app.organizacao_id', $1, true), set_config('app.usuario_id', $2, true)", [o, u]);
      await c.query("insert into sis_organizacoes (id, nome) values ($1, 'Org fictícia')", [o]);
      await c.query("insert into sis_usuarios (id, nome, email) values ($1, 'x', $2)", [u, api.email()]);
      await c.query("insert into sis_membros (usuario_id, papel) values ($1, 'gestor')", [u]);
      await c.query('alter table sis_fila_email no force row level security');
      await c.query("insert into rh_pessoas (nome, cpf, usuario_id, email_contato, telefone) values ('Pessoa Fictícia', $1, $2, $3, '11912345678')", [a.cpfFicticio(), u, api.email()]);
      await c.query("update rh_pessoas set email_contato = $1, telefone = '11987654321' where usuario_id = $2", [api.email(), u]);
      await c.query("insert into sis_fila_email (usuario_id, destino, tipo) values ($1, 'x@exemplo.test', 'codigo')", [u]);
      await c.query('commit');
      const contar = async () => (await c.query("select tipo, count(*)::int as n from sis_fila_email where usuario_id = $1 or usuario_id is null group by tipo order by tipo", [u])).rows;
      await c.query('alter table sis_fila_email no force row level security');
      const filaAntes = await contar();
      await c.query('alter table sis_fila_email force row level security');
      expect(filaAntes.map((r) => r.tipo)).toEqual(['aviso_troca_email', 'codigo'].sort());
      const sql = (dir: string, f: string) => c.query(readFileSync(path.join(dir, f), 'utf8'));
      const lerFila = async () => {
        await c.query('alter table sis_fila_email no force row level security');
        const r = await contar();
        await c.query('alter table sis_fila_email force row level security');
        return r;
      };
      const tipos = async () => (await lerFila()).map((r) => r.tipo);
      // A linha que o gatilho da OT-005 gravava (depois da volta, ele só grava após o donos-auth).
      const gravarAvisoTelefone = async (fone: string) => {
        await c.query('alter table sis_fila_email no force row level security');
        await c.query("insert into sis_fila_email (destino, tipo, pego_em) values ($1, 'aviso_troca_telefone', 'infinity')", [fone]);
        await c.query('alter table sis_fila_email force row level security');
      };

      // M2: no estado da OT-005 o número é gravado; a ida da OT-005b o apaga.
      await sql(pastaB, 'down.sql');
      // Revisor (OT-005b): a volta da OT-005b tem de devolver exatamente o catálogo da OT-005.
      const soOt005 = await foto();
      await gravarAvisoTelefone('11911112222');
      expect(await tipos()).toContain('aviso_troca_telefone');
      await sql(pastaB, 'migration.sql');
      expect(await tipos()).not.toContain('aviso_troca_telefone');
      expect(await tipos()).toContain('aviso_troca_email');
      expect(await foto()).toEqual(depois);

      // Volta das duas, com os dois tipos de aviso na fila.
      await sql(pastaB, 'down.sql');
      await gravarAvisoTelefone('11933334444');
      expect(await tipos()).toContain('aviso_troca_telefone');
      await sql(pasta, 'down.sql');
      const antes = await foto();
      expect(antes).not.toEqual(depois);
      expect(antes.some((l: string) => l.includes('rh_avisar_troca_contato'))).toBe(false);
      expect(await lerFila()).toEqual([{ tipo: 'codigo', n: 1 }]);

      await sql(pasta, 'migration.sql');
      expect(await foto()).toEqual(soOt005);
      await sql(pastaB, 'migration.sql');
      expect(await lerFila()).toEqual([{ tipo: 'codigo', n: 1 }]);
      expect(await foto()).toEqual(depois);
    } finally {
      await c.query('rollback').catch(() => {});
      await c.end();
    }
  });
});
