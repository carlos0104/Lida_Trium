// REQ-NUC-007 e 008; ADR-002 testes 9, 12, 16 e 18.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { desconectar } from '../src/base/db.ts';
import * as a from './ajuda.ts';
import * as api from './api.ts';

let org: string;
let empresa: string;
let rh: Awaited<ReturnType<typeof api.entrarPortal>>;
let rhFora: typeof rh;
let colaborador: ReturnType<typeof api.cliente>;
let pessoa: { pessoaId: string; vinculoId: string };
let outra: { pessoaId: string; vinculoId: string };
const cpf = a.cpfFicticio();
const email = api.email();

async function cadastrar(dados: { cpf: string; emailContato: string }) {
  const r = await rh.c.post('/api/pessoas', {
    pessoa: { nome: 'Pessoa Fictícia', ...dados },
    vinculo: { empresaId: empresa, tipo: 'CLT', inicio: '2024-01-01', situacao: 'ativo' },
  }).expect(201);
  await rh.c.post(`/api/vinculos/${r.body.vinculoId}/salarios`, { valor: '4567.00', vigenciaInicio: '2024-01-01' }).expect(201);
  return r.body as { pessoaId: string; vinculoId: string };
}

beforeAll(async () => {
  org = await a.criarOrganizacao();
  rh = await api.entrarPortal(org, 'rh');
  rhFora = await api.entrarPortal(org, 'rh');
  empresa = await a.criarEmpresa(org, rh);
  await a.criarEmpresa(org, rhFora);
  pessoa = await cadastrar({ cpf, emailContato: email });
  outra = await cadastrar({ cpf: a.cpfFicticio(), emailContato: api.email() });
  colaborador = await api.entrarColaborador(cpf, email);
});
afterAll(async () => { await desconectar(); await a.poolApp.end(); await a.poolDono.end(); });

describe('auditoria', () => {
  it('o RH responde quem viu o salário da pessoa, sem o valor', async () => {
    await colaborador.get(`/api/vinculos/${pessoa.vinculoId}/salarios`).expect(200);
    const linhas = (await rh.c.get(`/api/pessoas/${pessoa.pessoaId}/auditoria`).expect(200)).body;
    const vistas = linhas.filter((l: { acao: string }) => l.acao === 'ver_salario');
    expect(vistas).toHaveLength(1);
    expect(vistas[0].quem).toBeTruthy();
    expect(JSON.stringify(linhas)).not.toContain('4567');
  });

  it('colaborador não consulta auditoria; RH de outra empresa recebe 404', async () => {
    await colaborador.get(`/api/pessoas/${pessoa.pessoaId}/auditoria`).expect(403);
    await colaborador.get(`/api/pessoas/${outra.pessoaId}/auditoria`).expect(404);
    await rhFora.c.get(`/api/pessoas/${pessoa.pessoaId}/auditoria`).expect(404);
  });

  it('se o registro de auditoria falhar, o salário não é entregue', async () => {
    await a.poolDono.query("alter table sis_auditoria add constraint falha_de_teste check (acao <> 'ver_salario') not valid");
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const r = await rh.c.get(`/api/vinculos/${pessoa.vinculoId}/salarios`).expect(500);
      expect(r.text).not.toContain('4567');
      // O log do erro não leva dado nenhum da requisição.
      expect(JSON.stringify(log.mock.calls)).not.toMatch(new RegExp(`4567|${cpf}|${pessoa.vinculoId}`));
    } finally {
      log.mockRestore();
      await a.poolDono.query('alter table sis_auditoria drop constraint falha_de_teste');
    }
  });
});

describe('exportação dos próprios dados', () => {
  it('o titular exporta só o que é dele, e fica registrado', async () => {
    const r = await colaborador.get('/api/eu/exportacao').expect(200);
    expect(r.body.pessoa.cpf).toBe(cpf);
    expect(r.body.salarios).toEqual([expect.objectContaining({ vinculoId: pessoa.vinculoId, valor: '4567.00' })]);
    expect(r.text).not.toContain(outra.pessoaId);
    expect(r.text).not.toContain(rh.usuario);
    const log = await a.app({ org, usuario: rh.usuario }, "select * from sis_auditoria where acao = 'exportar_dados' and pessoa_id = $1", [pessoa.pessoaId]);
    expect(log.rowCount).toBe(1);
  });

  it('no portal exige 2FA recente', async () => {
    const g = await api.entrarPortal(org, 'gestor');
    const p = await a.criarPessoa(org, g.usuario);
    await a.criarVinculo(org, p.id, empresa);
    await g.c.get('/api/eu/exportacao').expect(200);
    await a.dono({ usuario: g.usuario }, "update sis_sessoes set mfa_em = now() - interval '16 minutes'");
    await g.c.get('/api/eu/exportacao').expect(403);
  });

  it('erro de validação não devolve o que foi enviado', async () => {
    const r = await api.cliente().post('/api/auth/codigo', { cpf: 'cpf-invalido-123' }).expect(400);
    expect(r.body).toEqual({ erro: 'DADOS_INVALIDOS' });
  });
});

describe('estrutura do código', () => {
  const src = path.resolve(import.meta.dirname, '../src');
  const arquivos = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
  const ler = (f: string) => readFileSync(path.join(src, f), 'utf8');

  it('base/ não importa modulos/', () => {
    for (const f of arquivos.filter((x) => x.startsWith('base'))) expect(ler(f), f).not.toMatch(/from '\.\.\/modulos/);
  });

  it('o escopo nunca é gravado na sessão, e só db.ts cria o PrismaClient', () => {
    for (const f of arquivos) {
      expect(ler(f), f).not.toMatch(/set_config\([^)]*,\s*false\)|SET app\./i);
      if (!f.endsWith('db.ts')) expect(ler(f), f).not.toMatch(/new PrismaClient/);
    }
  });

  it('toda rota tem portão, fora as de entrada', () => {
    const PUBLICAS = ["'/login'", "'/codigo'", "'/codigo/entrar'", "'/renovar'"];
    let rotas = 0;
    for (const f of arquivos) {
      for (const linha of ler(f).split('\n').filter((l) => /^rotas\w+\.(get|post|patch|put|delete)\(/.test(l))) {
        rotas++;
        if (!PUBLICAS.some((p) => linha.includes(`(${p},`))) expect(linha, f).toMatch(/exigir\(|autenticar/);
      }
    }
    expect(rotas).toBeGreaterThan(20);
  });

  it('o canal falso se recusa a carregar fora de teste', () => {
    expect(ler(path.join('conectores', 'canal-codigo', 'falso.ts'))).toMatch(/NODE_ENV !== 'test'\) throw/);
    const outros = arquivos.filter((f) => !f.endsWith('falso.ts'));
    for (const f of outros) expect(ler(f), f).not.toMatch(/falso\.ts/);
  });
});
