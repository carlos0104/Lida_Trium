// Testes do Revisor (OT-004): lacunas de permissão não cobertas pela suíte do Dev. Dados fictícios.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { desconectar } from '../src/base/db.ts';
import * as a from './ajuda.ts';
import * as api from './api.ts';

type Sessao = Awaited<ReturnType<typeof api.entrarPortal>>;

let orgA: string, orgB: string, XA: string, XB: string, YA: string;
let rhA: Sessao, rhA2: Sessao, rhB: Sessao, gestorB: Sessao & { pessoaId: string };
let pessoaA: { pessoaId: string; vinculoId: string; cpf: string; email: string };

async function cadastrar(quem: Sessao, empresaId: string, extra: Record<string, unknown> = {}, cpf = a.cpfFicticio()) {
  const email = api.email();
  const r = await quem.c.post('/api/pessoas', {
    pessoa: { nome: 'Pessoa Fictícia', cpf, emailContato: email },
    vinculo: { empresaId, tipo: 'CLT', inicio: '2024-01-01', situacao: 'ativo', ...extra },
  });
  return { status: r.status, ...(r.body as { pessoaId: string; vinculoId: string }), cpf, email };
}

beforeAll(async () => {
  orgA = await a.criarOrganizacao();
  orgB = await a.criarOrganizacao();
  rhA = await api.entrarPortal(orgA, 'rh');
  rhA2 = await api.entrarPortal(orgA, 'rh');
  rhB = await api.entrarPortal(orgB, 'rh');
  XA = await a.criarEmpresa(orgA, rhA);
  YA = await a.criarEmpresa(orgA, rhA2);
  XB = await a.criarEmpresa(orgB, rhB);
  const g = await api.entrarPortal(orgB, 'gestor');
  const p = await a.criarPessoa(orgB, g.usuario);
  await a.criarVinculo(orgB, p.id, XB);
  gestorB = { ...g, pessoaId: p.id };
  pessoaA = await cadastrar(rhA, XA);
  await rhA.c.post(`/api/vinculos/${pessoaA.vinculoId}/salarios`, { valor: '1234.00', vigenciaInicio: '2024-01-01' }).expect(201);
});
afterAll(async () => { await desconectar(); await a.poolApp.end(); await a.poolDono.end(); });

const rotas = (p: { pessoaId: string; vinculoId: string }) => [
  `/api/pessoas/${p.pessoaId}`, `/api/pessoas/${p.pessoaId}/historico`, `/api/pessoas/${p.pessoaId}/auditoria`,
  `/api/vinculos/${p.vinculoId}`, `/api/vinculos/${p.vinculoId}/salarios`,
];

describe('tenant A × B pela API e pela URL', () => {
  it('RH, gestor e colaborador de B recebem 404 igual a id inventado em tudo de A; listas sem A', async () => {
    const pessoaB = await cadastrar(rhB, XB, { gestorPessoaId: gestorB.pessoaId });
    const colabB = await api.entrarColaborador(pessoaB.cpf, pessoaB.email);
    const falso = rotas({ pessoaId: randomUUID(), vinculoId: randomUUID() });
    for (const c of [rhB.c, gestorB.c, colabB]) {
      for (const [i, url] of rotas(pessoaA).entries()) {
        const real = await c.get(url);
        const nada = await c.get(falso[i]);
        expect([url, real.status, real.text]).toEqual([url, nada.status, nada.text]);
        expect([403, 404]).toContain(real.status);
      }
    }
    await rhB.c.post(`/api/vinculos/${pessoaA.vinculoId}/salarios`, { valor: '1.00', vigenciaInicio: '2024-02-01' }).expect(404);
    await rhB.c.patch(`/api/pessoas/${pessoaA.pessoaId}`, { nome: 'x' }).expect(404);
    const lista = (await rhB.c.get('/api/pessoas').expect(200)).body.map((p: { id: string }) => p.id);
    expect(lista).not.toContain(pessoaA.pessoaId);
    // Empresa de A usada num cadastro de B: 404, nada criado.
    expect((await cadastrar(rhB, XA)).status).toBe(404);
  });

  it('CPF de A cadastrado em B não troca o destino do código nem tira o acesso de A', async () => {
    const r = await cadastrar(rhB, XB, {}, pessoaA.cpf);
    expect(r.status).toBe(201);
    // O código continua indo para o destino cadastrado em A; o e-mail informado em B não recebe nada.
    const c = api.cliente();
    await api.zerarLimites();
    await c.post('/api/auth/codigo', { cpf: pessoaA.cpf }).expect(202);
    expect((await api.ultimaMensagem(r.email))).toBeUndefined();
    expect((await api.ultimaMensagem(pessoaA.email))?.segredo).toBeTruthy();
  });
});

describe('escopo dentro da organização', () => {
  // ACHADO R3: it.fails = comportamento atual confirmado; trocar para it quando corrigido ou decidido.
  it.fails('RH de X não põe como gestor uma pessoa que só existe em Y (fora do escopo dele)', async () => {
    const deY = await cadastrar(rhA2, YA);
    const r = await cadastrar(rhA, XA, { gestorPessoaId: deY.pessoaId });
    expect(r.status).toBe(404);
  });

  // ACHADO R5.
  it.fails('RH não altera o próprio cadastro de pessoa', async () => {
    const p = await a.criarPessoa(orgA, rhA.usuario);
    await a.criarVinculo(orgA, p.id, XA);
    const r = await rhA.c.patch(`/api/pessoas/${p.id}`, { nome: 'Outro Nome' });
    expect(r.status).toBe(403);
  });

  // ACHADO R4.
  it.fails('colaborador não alcança vínculo em pré-admissão (dúvida 3 da OT)', async () => {
    const p = await cadastrar(rhA, XA);
    const pre = await rhA.c.post('/api/pessoas', {
      pessoa: { nome: 'Pessoa Fictícia', cpf: p.cpf },
      vinculo: { empresaId: XA, tipo: 'PJ', inicio: '2024-06-01', situacao: 'pre_admissao' },
    }).expect(201);
    const colab = await api.entrarColaborador(p.cpf, p.email);
    const r = await colab.get(`/api/vinculos/${pre.body.vinculoId}`);
    expect(r.status).toBe(404);
  });
});
