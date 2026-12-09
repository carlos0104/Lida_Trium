// ADR-002 §4, testes 2, 3, 5, 6 e 9, e as travas D2/D7 da revisão 1. Tudo direto no banco.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as a from './ajuda.ts';

type Mundo = Awaited<ReturnType<typeof mundo>>;
async function mundo() {
  const org = await a.criarOrganizacao();
  const admin = await a.criarUsuario(org, 'admin');
  const rh = await a.criarUsuario(org, 'rh');
  const gestor = await a.criarUsuario(org, 'gestor');
  const colaborador = await a.criarUsuario(org, 'colaborador');
  const empresa = await a.criarEmpresa(org, rh);
  const pGestor = await a.criarPessoa(org, gestor.usuario);
  const pColab = await a.criarPessoa(org, colaborador.usuario);
  const vinculo = await a.criarVinculo(org, pColab.id, empresa, { gestor: pGestor.id });
  await a.dono({ org }, "insert into rh_historico (vinculo_id, campo, vigencia, valor_novo) values ($1, 'situacao', '2020-01-01', 'ativo')", [vinculo]);
  await a.dono({ org }, "insert into sis_auditoria (organizacao_id, acao) values ($1, 'teste')", [org]);
  return { org, admin, rh, gestor, colaborador, empresa, pGestor, pColab, vinculo };
}

let A: Mundo;
let B: Mundo;
beforeAll(async () => { A = await mundo(); B = await mundo(); });
afterAll(async () => { await a.poolApp.end(); await a.poolDono.end(); });

const NEGOCIO = ['sis_organizacoes', 'sis_usuarios', 'sis_membros', 'sis_membro_empresas', 'sis_auditoria',
  'rh_empresas', 'rh_cargos', 'rh_pessoas', 'rh_locais', 'rh_vinculos', 'rh_alocacoes', 'rh_historico', 'rh_eventos'];
const doRh = () => ({ org: A.org, usuario: A.rh.usuario });

describe('isolamento por organização', () => {
  it('sem escopo: 0 linhas, mesmo na conexão que acabou de servir o tenant A', async () => {
    await a.app(doRh(), 'select * from rh_pessoas');
    for (const t of NEGOCIO) expect((await a.app({}, `select * from ${t}`)).rows, t).toEqual([]);
    await expect(a.app({}, "insert into rh_cargos (nome) values ('x')")).rejects.toThrow();
  });

  it('A não lê B, com where esquecido ou por id', async () => {
    for (const t of ['rh_empresas', 'rh_pessoas', 'rh_vinculos', 'rh_historico', 'sis_auditoria', 'sis_membros']) {
      const linhas = (await a.app(doRh(), `select organizacao_id from ${t}`)).rows;
      expect(linhas.length, t).toBeGreaterThan(0);
      expect(linhas.every((l) => l.organizacao_id === A.org), t).toBe(true);
    }
    expect((await a.app(doRh(), 'select * from rh_pessoas where id = $1', [B.pColab.id])).rows).toEqual([]);
    expect((await a.app(doRh(), 'select * from sis_organizacoes where id = $1', [B.org])).rows).toEqual([]);
    expect((await a.app(doRh(), 'select * from sis_usuarios where id = $1', [B.rh.usuario])).rows).toEqual([]);
  });

  it('A não escreve em B: insert recusado, update e delete não acham linha', async () => {
    await expect(a.app(doRh(), "insert into rh_cargos (organizacao_id, nome) values ($1, 'x')", [B.org])).rejects.toThrow(/row-level security/);
    expect((await a.app(doRh(), "update rh_pessoas set nome = 'x' where id = $1", [B.pColab.id])).rowCount).toBe(0);
    expect((await a.app(doRh(), 'delete from rh_alocacoes where organizacao_id = $1', [B.org])).rowCount).toBe(0);
  });

  it('FK composta recusa apontar para registro de outro tenant', async () => {
    await expect(a.dono({ org: A.org }, "insert into rh_vinculos (pessoa_id, empresa_id, tipo, inicio) values ($1, $2, 'CLT', '2020-01-01')", [B.pColab.id, A.empresa]))
      .rejects.toThrow(/foreign key/);
  });
});

describe('filiação, escopo e vínculo (gatilhos)', () => {
  const recusa = /only|só|ninguém|último|permission|row-level/i;

  it('ninguém se promove; colaborador e RH não criam RH nem admin', async () => {
    const colab = { org: A.org, usuario: A.colaborador.usuario };
    await expect(a.app(colab, "update sis_membros set papel = 'rh' where id = $1", [A.colaborador.membro])).rejects.toThrow(recusa);
    await expect(a.app(colab, "update sis_membros set papel = 'admin' where id = $1", [A.rh.membro])).rejects.toThrow(recusa);
    await expect(a.app(doRh(), "update sis_membros set papel = 'admin' where id = $1", [A.gestor.membro])).rejects.toThrow(recusa);
    await expect(a.app({ org: A.org, usuario: A.admin.usuario }, "update sis_membros set papel = 'rh' where id = $1", [A.admin.membro])).rejects.toThrow(recusa);
  });

  it('só administrador muda escopo, e nunca o próprio', async () => {
    const sql = 'insert into sis_membro_empresas (membro_id, empresa_id) values ($1, $2)';
    await expect(a.app(doRh(), sql, [A.gestor.membro, A.empresa])).rejects.toThrow(recusa);
    await expect(a.app({ org: A.org, usuario: A.admin.usuario }, sql, [A.admin.membro, A.empresa])).rejects.toThrow(recusa);
  });

  it('D2: gestor e colaborador não trocam gestor nem usuário; RH fora do escopo também não', async () => {
    const outroRh = await a.criarUsuario(A.org, 'rh');
    for (const usuario of [A.gestor.usuario, A.colaborador.usuario, outroRh.usuario]) {
      await expect(a.app({ org: A.org, usuario }, "update rh_vinculos set situacao = 'afastado' where id = $1", [A.vinculo])).rejects.toThrow(recusa);
    }
    await expect(a.app({ org: A.org, usuario: A.gestor.usuario }, 'update rh_pessoas set usuario_id = null where id = $1', [A.pColab.id])).rejects.toThrow(recusa);
  });

  it('RH no escopo altera o vínculo de outra pessoa, mas não o próprio', async () => {
    expect((await a.app(doRh(), "update rh_vinculos set situacao = 'afastado' where id = $1", [A.vinculo])).rowCount).toBe(1);
    const pRh = await a.criarPessoa(A.org, A.rh.usuario);
    const proprio = await a.criarVinculo(A.org, pRh.id, A.empresa);
    await expect(a.app(doRh(), "update rh_vinculos set situacao = 'afastado' where id = $1", [proprio])).rejects.toThrow(recusa);
  });
});

describe('auditoria e histórico imutáveis', () => {
  it('UPDATE, DELETE e TRUNCATE falham para o lida_app e para o lida_dono', async () => {
    for (const t of ['sis_auditoria', 'rh_historico']) {
      await expect(a.app(doRh(), `delete from ${t}`)).rejects.toThrow(/permission denied/);
      await expect(a.dono({ org: A.org }, `truncate ${t} cascade`)).rejects.toThrow(/imutável/);
    }
    await expect(a.app(doRh(), "update rh_historico set valor_novo = 'x'")).rejects.toThrow(/permission denied/);
    // O dono não tem política de UPDATE (RLS forçada): nenhuma linha muda.
    expect((await a.dono({ org: A.org }, "update rh_historico set valor_novo = 'x'")).rowCount).toBe(0);
  });

  it('não se forja auditoria de outra organização nem de outro ator', async () => {
    const sql = "insert into sis_auditoria (organizacao_id, ator_id, acao) values ($1, $2, 'teste')";
    await expect(a.app(doRh(), sql, [B.org, A.rh.usuario])).rejects.toThrow(/row-level/);
    await expect(a.app(doRh(), sql, [A.org, A.admin.usuario])).rejects.toThrow(/row-level/);
    await expect(a.app({}, sql, [null, null])).rejects.toThrow(/row-level/);
    await a.app({}, "insert into sis_auditoria (acao) values ('login_falhou')");
  });

  it('colaborador não lê a auditoria da organização', async () => {
    expect((await a.app({ org: A.org, usuario: A.colaborador.usuario }, 'select * from sis_auditoria')).rows).toEqual([]);
  });
});
