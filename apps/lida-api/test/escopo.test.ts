// Negativos pela API e pela URL (OT-004 fatia 3; ADR-002 testes 7, 8 e 22) e critérios de aceite do núcleo.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { desconectar } from '../src/base/db.ts';
import * as a from './ajuda.ts';
import * as api from './api.ts';

type Sessao = Awaited<ReturnType<typeof api.entrarPortal>>;
type Cliente = Sessao['c'];

let org: string;
let X: string; // empresa do RH
let Y: string; // empresa de outro RH
let rh: Sessao, rhY: Sessao, admin: Sessao, gestor: Sessao, responsavelObra: Sessao & { pessoaId: string };
let obra: string;
let equipe: { pessoaId: string; vinculoId: string; cpf: string; email: string };
let fora: { pessoaId: string; vinculoId: string };
let daY: { pessoaId: string; vinculoId: string; cpf: string };
let colaborador: Cliente;
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

async function cadastrar(quem: Sessao, empresaId: string, extra: Record<string, unknown> = {}, cpf = a.cpfFicticio()) {
  const email = api.email();
  const r = await quem.c.post('/api/pessoas', {
    pessoa: { nome: 'Pessoa Fictícia', cpf, emailContato: email, endereco: 'Rua Inventada, 1' },
    vinculo: { empresaId, tipo: 'CLT', inicio: '2024-01-01', situacao: 'ativo', ...extra },
  }).expect(201);
  return { ...(r.body as { pessoaId: string; vinculoId: string }), cpf, email };
}

// Portal ligado a uma pessoa (gestor). O vínculo da conta com a pessoa é feito por seed na Entrega 1.
async function gestorComPessoa() {
  const s = await api.entrarPortal(org, 'gestor');
  const p = await a.criarPessoa(org, s.usuario);
  await a.criarVinculo(org, p.id, X);
  return { ...s, pessoaId: p.id };
}

let gestorPessoa: string;
beforeAll(async () => {
  org = await a.criarOrganizacao();
  admin = await api.entrarPortal(org, 'admin');
  rh = await api.entrarPortal(org, 'rh');
  rhY = await api.entrarPortal(org, 'rh');
  X = await a.criarEmpresa(org, rh);
  Y = await a.criarEmpresa(org, rhY);

  const g = await gestorComPessoa();
  const r = await gestorComPessoa();
  gestor = g;
  responsavelObra = r;
  gestorPessoa = g.pessoaId;

  obra = (await rh.c.post('/api/locais', { empresaId: X, tipo: 'obra', nome: 'Obra Fictícia', responsavelPessoaId: r.pessoaId }).expect(201)).body.id;
  equipe = await cadastrar(rh, X, { gestorPessoaId: gestorPessoa, localId: obra });
  fora = await cadastrar(rh, X, { localId: obra });
  daY = await cadastrar(rhY, Y);
  for (const v of [equipe.vinculoId, fora.vinculoId]) {
    await rh.c.post(`/api/vinculos/${v}/salarios`, { valor: '3210.00', vigenciaInicio: '2024-01-01' }).expect(201);
  }
  colaborador = await api.entrarColaborador(equipe.cpf, equipe.email);
});
afterAll(async () => { await desconectar(); await a.poolApp.end(); await a.poolDono.end(); });

const rotasDaPessoa = (p: { pessoaId: string; vinculoId: string }) => [
  `/api/pessoas/${p.pessoaId}`,
  `/api/pessoas/${p.pessoaId}/historico`,
  `/api/vinculos/${p.vinculoId}`,
  `/api/vinculos/${p.vinculoId}/salarios`,
];
const inexistente = () => ({ pessoaId: randomUUID(), vinculoId: randomUUID() });

// Fora do escopo: 404 em tudo, com o mesmo corpo de um id inventado.
async function naoVe(c: Cliente, p: { pessoaId: string; vinculoId: string }) {
  const falso = rotasDaPessoa(inexistente());
  for (const [i, url] of rotasDaPessoa(p).entries()) {
    const real = await c.get(url);
    const nada = await c.get(falso[i]);
    expect([url, real.status, real.text]).toEqual([url, 404, nada.text]);
  }
  await c.patch(`/api/pessoas/${p.pessoaId}`, { nome: 'x' }).expect(404);
  await c.patch(`/api/vinculos/${p.vinculoId}`, { vigencia: hoje(), situacao: 'afastado' }).expect(404);
  await c.post(`/api/vinculos/${p.vinculoId}/salarios`, { valor: '1.00', vigenciaInicio: hoje() }).expect(404);
  await c.post(`/api/vinculos/${p.vinculoId}/alocacoes`, { localId: obra, inicio: hoje(), fim: hoje() }).expect(404);
  await c.delete(`/api/pessoas/${p.pessoaId}`).expect(404);
}
const ids = async (c: Cliente) => (await c.get('/api/pessoas').expect(200)).body.map((p: { id: string }) => p.id);

describe('gestor', () => {
  it('vê a equipe, inclusive salário, sem dados pessoais', async () => {
    expect(await ids(gestor.c)).toEqual([equipe.pessoaId]);
    const p = (await gestor.c.get(`/api/pessoas/${equipe.pessoaId}`).expect(200)).body;
    expect(Object.keys(p).sort()).toEqual(['id', 'nome', 'vinculos']);
    const s = (await gestor.c.get(`/api/vinculos/${equipe.vinculoId}/salarios`).expect(200)).body;
    expect(s[0].valor).toBe('3210.00');
  });

  it('fora da equipe é 404 pela API e pela URL', async () => {
    await naoVe(gestor.c, fora);
    await naoVe(gestor.c, daY);
    await gestor.c.get('/api/vinculos/nao-e-uuid/salarios').expect(404);
    expect((await gestor.c.get('/api/quadro').expect(200)).body).toEqual({ CLT: 1, PJ: 0 });
  });

  it('responsável pela obra que não é gestor do vínculo não vê ninguém', async () => {
    expect(await ids(responsavelObra.c)).toEqual([]);
    await naoVe(responsavelObra.c, equipe);
    await naoVe(responsavelObra.c, fora);
  });

  it('não grava salário nem altera vínculo, nem da própria equipe', async () => {
    await gestor.c.post(`/api/vinculos/${equipe.vinculoId}/salarios`, { valor: '9.00', vigenciaInicio: hoje() }).expect(403);
    await gestor.c.patch(`/api/vinculos/${equipe.vinculoId}`, { vigencia: hoje(), situacao: 'afastado' }).expect(403);
    await gestor.c.post('/api/pessoas', {}).expect(403);
  });

  it('segue vendo quem muda de obra e perde o acesso na troca de gestor', async () => {
    const p = await cadastrar(rh, X, { gestorPessoaId: gestorPessoa });
    await rh.c.patch(`/api/vinculos/${p.vinculoId}`, { vigencia: hoje(), localId: obra }).expect(200);
    await gestor.c.get(`/api/pessoas/${p.pessoaId}`).expect(200);
    await rh.c.patch(`/api/vinculos/${p.vinculoId}`, { vigencia: hoje(), gestorPessoaId: responsavelObra.pessoaId }).expect(200);
    await naoVe(gestor.c, p);
  });

  it('gestor desligado perde o portal', async () => {
    const g = await gestorComPessoa();
    const v = (await a.dono({ org }, 'select id from rh_vinculos where pessoa_id = $1', [g.pessoaId])).rows[0].id;
    await rh.c.patch(`/api/vinculos/${v}`, { vigencia: hoje(), situacao: 'em_desligamento' }).expect(200);
    await rh.c.patch(`/api/vinculos/${v}`, { vigencia: hoje(), situacao: 'desligado', fim: hoje() }).expect(200);
    await g.c.get('/api/pessoas').expect(401);
  });
});

describe('colaborador', () => {
  it('vê só a si mesmo, com o próprio salário', async () => {
    expect((await colaborador.get('/api/auth/eu').expect(200)).body.pessoaId).toBe(equipe.pessoaId);
    expect((await colaborador.get(`/api/pessoas/${equipe.pessoaId}`).expect(200)).body.cpf).toBe(equipe.cpf);
    await colaborador.get(`/api/vinculos/${equipe.vinculoId}/salarios`).expect(200);
  });

  it('outra pessoa é 404; lista, quadro e cadastros são 403', async () => {
    await naoVe(colaborador, fora);
    await naoVe(colaborador, daY);
    for (const url of ['/api/pessoas', '/api/quadro', '/api/empresas', '/api/locais', '/api/cargos']) await colaborador.get(url).expect(403);
  });

  it('titular não grava o próprio salário nem altera o próprio vínculo', async () => {
    await colaborador.post(`/api/vinculos/${equipe.vinculoId}/salarios`, { valor: '99999.00', vigenciaInicio: hoje() }).expect(403);
    await colaborador.patch(`/api/vinculos/${equipe.vinculoId}`, { vigencia: hoje(), situacao: 'afastado' }).expect(403);
  });
});

describe('RH e administrador', () => {
  it('RH de outra empresa recebe 404 e não lista nada dela', async () => {
    await naoVe(rhY.c, equipe);
    await naoVe(rh.c, daY);
    expect(await ids(rhY.c)).toEqual([daY.pessoaId]);
    expect(await ids(rh.c)).not.toContain(daY.pessoaId);
    await rhY.c.patch(`/api/locais/${obra}`, { nome: 'x' }).expect(404);
    await rh.c.patch(`/api/empresas/${Y}`, { nomeFantasia: 'x' }).expect(404);
    await rh.c.post('/api/pessoas', { pessoa: { nome: 'x', cpf: a.cpfFicticio() }, vinculo: { empresaId: Y, tipo: 'CLT', inicio: hoje(), situacao: 'ativo' } }).expect(404);
  });

  it('CPF de pessoa fora do escopo não é reaproveitado nem revelado', async () => {
    const r = await rh.c.post('/api/pessoas', {
      pessoa: { nome: 'Outro Nome', cpf: daY.cpf }, vinculo: { empresaId: X, tipo: 'CLT', inicio: hoje(), situacao: 'ativo' },
    }).expect(409);
    expect(r.body).toEqual({ erro: 'CPF_JA_CADASTRADO' });
  });

  it('administrador sem papel de RH não lê pessoa nem salário', async () => {
    await naoVe(admin.c, equipe);
    await admin.c.get('/api/pessoas').expect(403);
  });
});

describe('segunda trava do salário no banco (where esquecido)', () => {
  const lidos = async (usuario: string) =>
    (await a.app({ org, usuario }, 'select vinculo_id from rh_salarios')).rows.map((r) => r.vinculo_id).sort();
  const usuarioDe = async (pessoaId: string) => (await a.dono({ org }, 'select usuario_id from rh_pessoas where id = $1', [pessoaId])).rows[0].usuario_id;

  it('cada um lê só o seu alcance; admin e responsável pela obra leem zero', async () => {
    expect(await lidos(gestor.usuario)).toEqual([equipe.vinculoId]);
    expect(await lidos(await usuarioDe(equipe.pessoaId))).toEqual([equipe.vinculoId]);
    expect(await lidos(rh.usuario)).toEqual([equipe.vinculoId, fora.vinculoId].sort());
    for (const u of [rhY.usuario, admin.usuario, responsavelObra.usuario]) expect(await lidos(u)).toEqual([]);
  });

  it('titular, gestor, admin e RH de fora não inserem; ninguém altera nem apaga', async () => {
    const sql = "insert into rh_salarios (vinculo_id, vigencia_inicio, valor_cifrado) values ($1, '2025-01-01', 'v1:a:b:c')";
    for (const u of [await usuarioDe(equipe.pessoaId), gestor.usuario, admin.usuario, rhY.usuario]) {
      await expect(a.app({ org, usuario: u }, sql, [equipe.vinculoId])).rejects.toThrow(/row-level security/);
    }
    await a.app({ org, usuario: rh.usuario }, `${sql} returning id`, [equipe.vinculoId]); // sem recursão
    await expect(a.app({ org, usuario: rh.usuario }, 'delete from rh_salarios')).rejects.toThrow(/permission denied/);
    await expect(a.dono({ org }, 'truncate rh_salarios cascade')).rejects.toThrow(/imutável/);
  });

  it('o valor está cifrado e não aparece no histórico nem na auditoria', async () => {
    const cru = await a.app({ org, usuario: rh.usuario }, 'select valor_cifrado from rh_salarios');
    expect(cru.rows.every((r) => !r.valor_cifrado.includes('3210'))).toBe(true);
    for (const t of ['rh_historico', 'sis_auditoria']) {
      const tudo = await a.app({ org, usuario: rh.usuario }, `select * from ${t}`);
      expect(JSON.stringify(tudo.rows)).not.toContain('3210.00');
    }
  });
});

describe('critérios de aceite do núcleo', () => {
  it('NUC-001: CNPJ inválido ou repetido é recusado e empresa com vínculo não inativa', async () => {
    await admin.c.post('/api/empresas', { cnpj: '11111111111111', razaoSocial: 'x' }).expect(400);
    const cnpj = a.cnpjFicticio();
    await admin.c.post('/api/empresas', { cnpj, razaoSocial: 'Nova' }).expect(201);
    await admin.c.post('/api/empresas', { cnpj, razaoSocial: 'Nova' }).expect(409);
    const r = await admin.c.patch(`/api/empresas/${X}`, { situacao: 'inativa' }).expect(409);
    expect(r.body.detalhe.vinculos).toContain(equipe.vinculoId);
    await rh.c.post('/api/empresas', { cnpj: a.cnpjFicticio(), razaoSocial: 'x' }).expect(403);
  });

  it('NUC-002: encerrar obra avisa e a encerrada não recebe alocação', async () => {
    const o = (await rh.c.post('/api/locais', { empresaId: X, tipo: 'obra', nome: 'Outra obra' }).expect(201)).body.id;
    await rh.c.post(`/api/vinculos/${fora.vinculoId}/alocacoes`, { localId: o, inicio: '2025-01-01', fim: '2099-01-01' }).expect(201);
    const r = await rh.c.patch(`/api/locais/${o}`, { situacao: 'encerrada' }).expect(200);
    expect(r.body.aviso).toEqual({ principais: 0, temporarias: 1 });
    await rh.c.post(`/api/vinculos/${fora.vinculoId}/alocacoes`, { localId: o, inicio: hoje(), fim: hoje() }).expect(409);
  });

  it('NUC-004 e 005: recontratação reaproveita a pessoa; histórico e eventos a cada mudança', async () => {
    const p = await cadastrar(rh, X);
    const v = `/api/vinculos/${p.vinculoId}`;
    await rh.c.patch(v, { vigencia: hoje(), situacao: 'desligado', fim: hoje() }).expect(409); // pula etapa
    await rh.c.patch(v, { vigencia: '2099-01-01', situacao: 'afastado' }).expect(409);
    await rh.c.patch(v, { vigencia: hoje(), situacao: 'afastado' }).expect(200);
    await rh.c.patch(v, { vigencia: hoje(), situacao: 'ativo' }).expect(200);
    await rh.c.patch(v, { vigencia: hoje(), situacao: 'em_desligamento' }).expect(200);
    await rh.c.patch(v, { vigencia: hoje(), situacao: 'desligado', fim: hoje() }).expect(200);
    const de = await cadastrar(rh, X, {}, p.cpf);
    expect(de.pessoaId).toBe(p.pessoaId);
    expect(de.vinculoId).not.toBe(p.vinculoId);
    const h = (await rh.c.get(`/api/pessoas/${p.pessoaId}/historico`).expect(200)).body.movimentacoes;
    expect(h.filter((m: { campo: string }) => m.campo === 'situacao')).toHaveLength(4);
    expect(h.every((m: { autor_id: string }) => m.autor_id === rh.usuario)).toBe(true);
    const eventos = await a.app({ org, usuario: rh.usuario }, 'select tipo from rh_eventos where vinculo_id = $1 order by criado_em', [p.vinculoId]);
    expect(eventos.rows.map((e) => e.tipo.split('.')[1])).toEqual(['admitido', 'afastado', 'alterado', 'alterado', 'desligado']);
  });

  it('N6: adiantamento não muda depois de registrado', async () => {
    const p = await cadastrar(rh, X, { adiantamento: true });
    await expect(a.app({ org, usuario: rh.usuario }, 'update rh_vinculos set adiantamento = false where id = $1', [p.vinculoId])).rejects.toThrow(/adiantamento/);
  });
});
