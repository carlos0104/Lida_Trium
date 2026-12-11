// ADR-002 §4, testes 5, 10, 11, 12, 15, 17 e 18 (parte de login).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lerChaves } from '../src/base/env.ts';
import { desconectar } from '../src/base/db.ts';
import { codigoDoPasso, passoAtual } from '../src/base/totp.ts';
import { caixa } from '../src/conectores/canal-codigo/falso.ts';
import * as a from './ajuda.ts';
import * as api from './api.ts';

let org: string;
let empresa: string;
beforeAll(async () => {
  org = await a.criarOrganizacao();
  empresa = await a.criarEmpresa(org);
});
beforeEach(api.zerarLimites);
afterAll(async () => { await desconectar(); await a.poolApp.end(); await a.poolDono.end(); });

const totpDe = (segredo: string, desvio = 0) => codigoDoPasso(segredo, passoAtual() + desvio);
const cookiesDe = (r: { headers: Record<string, unknown> }) => (r.headers['set-cookie'] as string[]).map((x) => x.split(';')[0]);

async function usuarioPortal(opcoes?: { totp: boolean }) {
  const endereco = api.email();
  const u = await a.criarUsuario(org, 'rh', endereco);
  const segredo = await api.credencialPortal(u.usuario, opcoes);
  return { ...u, email: endereco, segredo };
}
const login = (c: ReturnType<typeof api.cliente>, email: string, senha = api.SENHA) => c.post('/api/auth/login', { email, senha });

async function colaborador(extra: Parameters<typeof a.criarVinculo>[3] = {}, comEmail = true) {
  const u = await a.criarUsuario(org, 'colaborador');
  const p = await a.criarPessoa(org, u.usuario);
  await a.criarVinculo(org, p.id, empresa, extra);
  const destino = comEmail ? api.email() : null;
  await api.credencialColaborador(u.usuario, p.cpf, destino);
  return { ...u, cpf: p.cpf, destino: destino! };
}
async function pedirCodigo(c: { cpf: string; destino: string }) {
  await api.zerarLimites();
  await api.cliente().post('/api/auth/codigo', { cpf: c.cpf }).expect(202);
  return (await api.ultimaMensagem(c.destino))!.segredo;
}
const entrar = (cpf: string, codigo: string) => api.cliente().post('/api/auth/codigo/entrar', { cpf, codigo });
const errado = (codigo: string) => (codigo === '000000' ? '111111' : '000000');

describe('portal', () => {
  it('escrita sem o cabeçalho é 403', async () => {
    const request = (await import('supertest')).default;
    await request(api.app).post('/api/auth/login').send({}).expect(403);
  });

  it('conta inexistente e senha errada respondem igual', async () => {
    const u = await usuarioPortal();
    const x = await login(api.cliente(), u.email, 'errada-errada').expect(401);
    const y = await login(api.cliente(), api.email()).expect(401);
    expect(x.body).toEqual(y.body);
  });

  it('colaborador não entra pelo portal', async () => {
    const endereco = api.email();
    const u = await a.criarUsuario(org, 'colaborador', endereco);
    await api.credencialPortal(u.usuario);
    await login(api.cliente(), endereco).expect(401);
  });

  it('primeiro acesso: 428 sem 2FA, cadastro só com o link do e-mail', async () => {
    const u = await usuarioPortal({ totp: false });
    const c = api.cliente();
    const r = await login(c, u.email).expect(200);
    expect(r.body).toEqual({ mfa: 'cadastrar' });
    expect(cookiesDe(r).length).toBe(2);
    expect((r.headers['set-cookie'] as unknown as string[]).every((x) => /HttpOnly/.test(x) && /SameSite=Lax/.test(x))).toBe(true);
    await c.get('/api/auth/eu').expect(428);
    await c.post('/api/auth/mfa/iniciar', { token: 'inventado' }).expect(403);
    await c.post('/api/auth/mfa/link').expect(202);
    const token = (await api.ultimaMensagem(u.email))!.segredo;
    const { body } = await c.post('/api/auth/mfa/iniciar', { token }).expect(200);
    const ativado = await c.post('/api/auth/mfa/ativar', { token, codigo: totpDe(body.segredo) }).expect(200);
    expect(ativado.body.codigosRecuperacao).toHaveLength(10);
    await c.get('/api/auth/eu').expect(200, { papel: 'rh', tipo: 'portal', pessoaId: u.pessoa.id });
    // R5: o segredo sai da fila no envio.
    await expect(a.app({}, 'select * from sis_fila_email')).rejects.toThrow(/permission denied/);

    // Código de recuperação: uso único.
    const outro = api.cliente();
    await login(outro, u.email).expect(200);
    const codigoRecuperacao = ativado.body.codigosRecuperacao[0];
    await outro.post('/api/auth/mfa/verificar', { codigoRecuperacao }).expect(200);
    await outro.post('/api/auth/mfa/verificar', { codigoRecuperacao }).expect(401);
  });

  it('o mesmo código TOTP não vale duas vezes', async () => {
    const u = await usuarioPortal();
    const codigo = totpDe(u.segredo);
    const c1 = api.cliente();
    await login(c1, u.email).expect(200);
    await c1.post('/api/auth/mfa/verificar', { codigo }).expect(200);
    const c2 = api.cliente();
    await login(c2, u.email).expect(200);
    await c2.post('/api/auth/mfa/verificar', { codigo }).expect(401);
    await c2.get('/api/auth/eu').expect(428);
  });

  it('sair revoga no servidor: o cookie antigo não volta', async () => {
    const s = await api.entrarPortal(org, 'rh');
    const r = await s.c.post('/api/auth/renovar').expect(200);
    const cookies = cookiesDe(r);
    await s.c.post('/api/auth/sair').expect(200);
    const request = (await import('supertest')).default;
    await request(api.app).get('/api/auth/eu').set('Cookie', cookies).expect(401);
  });

  it('refresh reutilizado derruba todas as sessões, e a rotação não estende o prazo', async () => {
    const s = await api.entrarPortal(org, 'rh');
    const prazo = async () => (await a.dono({ usuario: s.usuario }, 'select expira_absoluto_em::text as p, expira_absoluto_em - criada_em as d from sis_sessoes')).rows[0];
    const antes = await prazo();
    expect(antes.d).toMatchObject({ hours: 8 });
    const primeiro = cookiesDe(await s.c.post('/api/auth/renovar').expect(200));
    await s.c.post('/api/auth/renovar').expect(200);
    expect((await prazo()).p).toBe(antes.p);
    const request = (await import('supertest')).default;
    await request(api.app).post('/api/auth/renovar').set('x-requested-with', 'lida-web').set('Cookie', primeiro).expect(401);
    await s.c.get('/api/auth/eu').expect(401);
  });

  it('depois do prazo absoluto nada vale', async () => {
    const s = await api.entrarPortal(org, 'rh');
    await a.dono({ usuario: s.usuario }, "update sis_sessoes set expira_absoluto_em = now() - interval '1 second'");
    await s.c.get('/api/auth/eu').expect(401);
    await s.c.post('/api/auth/renovar').expect(401);
  });

  it('filiação desativada perde o portal na requisição seguinte', async () => {
    const s = await api.entrarPortal(org, 'gestor');
    await s.c.get('/api/auth/eu').expect(200);
    await a.dono({ org }, 'update sis_membros set ativo = false where id = $1', [s.membro]);
    await s.c.get('/api/auth/eu').expect(401);
  });

  it('limite de login', async () => {
    const endereco = api.email();
    for (let i = 0; i < 10; i++) await login(api.cliente(), endereco).expect(401);
    await login(api.cliente(), endereco).expect(429);
  });
});

describe('colaborador', () => {
  it('pedido de código responde igual com ou sem conta, e só envia a quem tem e-mail', async () => {
    const com = await colaborador();
    const sem = await colaborador({}, false);
    const antes = caixa.length;
    const respostas = [];
    for (const cpf of [com.cpf, sem.cpf, a.cpfFicticio()]) respostas.push(await api.cliente().post('/api/auth/codigo', { cpf }).expect(202));
    expect(new Set(respostas.map((r) => r.text)).size).toBe(1);
    await api.ultimaMensagem(com.destino);
    expect(caixa.length - antes).toBe(1);
  });

  it('entra com o código, uma vez só; sessão de 30 dias e papel de colaborador', async () => {
    const col = await colaborador();
    const codigo = await pedirCodigo(col);
    const c = api.cliente();
    await c.post('/api/auth/codigo/entrar', { cpf: col.cpf, codigo }).expect(200);
    expect((await c.get('/api/auth/eu').expect(200)).body).toMatchObject({ papel: 'colaborador', tipo: 'colaborador' });
    await entrar(col.cpf, codigo).expect(401);
    const s = await a.dono({ usuario: col.usuario }, 'select expira_absoluto_em - criada_em as d from sis_sessoes');
    expect(s.rows[0].d).toMatchObject({ days: 30 });
  });

  it('na 5ª tentativa errada o código morre, inclusive o certo', async () => {
    const col = await colaborador();
    const codigo = await pedirCodigo(col);
    for (let i = 0; i < 5; i++) await entrar(col.cpf, errado(codigo)).expect(401);
    await entrar(col.cpf, codigo).expect(401);
  });

  it('tentativas em paralelo não passam do limite', async () => {
    const col = await colaborador();
    const codigo = await pedirCodigo(col);
    await Promise.all(Array.from({ length: 8 }, () => entrar(col.cpf, errado(codigo))));
    await entrar(col.cpf, codigo).expect(401);
  });

  it('código novo invalida o anterior; código de um não vale para outro; vencido é recusado', async () => {
    const x = await colaborador();
    const y = await colaborador();
    const velho = await pedirCodigo(x);
    const novo = await pedirCodigo(x);
    if (velho !== novo) await entrar(x.cpf, velho).expect(401);
    await entrar(y.cpf, novo).expect(401);
    // Só o dono consegue mexer no relógio do código, desligando a RLS dentro da transação.
    await a.dono({}, `alter table sis_codigos_acesso no force row level security;
      update sis_codigos_acesso set expira_em = now() - interval '1 second';
      alter table sis_codigos_acesso force row level security`);
    await entrar(x.cpf, novo).expect(401);
  });

  it('limite de pedido por CPF', async () => {
    const cpf = a.cpfFicticio();
    for (let i = 0; i < 3; i++) await api.cliente().post('/api/auth/codigo', { cpf }).expect(202);
    await api.cliente().post('/api/auth/codigo', { cpf }).expect(429);
  });

  it('DEC-062: não entra já no dia do desligamento, nem depois; data futura entra até a véspera', async () => {
    const hoje = (await a.poolDono.query('select sis_hoje()::text as h, (sis_hoje() - 1)::text as o, (sis_hoje() + 1)::text as f')).rows[0];
    for (const fim of [hoje.h, hoje.o]) {
      const x = await colaborador({ situacao: 'desligado', fim });
      await entrar(x.cpf, await pedirCodigo(x)).expect(401);
    }
    const futuro = await colaborador({ situacao: 'desligado', fim: hoje.f });
    await entrar(futuro.cpf, await pedirCodigo(futuro)).expect(200);
  });

  it('desligado perde o acesso na requisição seguinte', async () => {
    const col = await colaborador();
    const c = await api.entrarColaborador(col.cpf, col.destino);
    await c.get('/api/auth/eu').expect(200);
    await a.dono({ org }, "update rh_vinculos set situacao = 'desligado', fim = sis_hoje() where pessoa_id in (select id from rh_pessoas where usuario_id = $1)", [col.usuario]);
    await c.get('/api/auth/eu').expect(401);
  });
});

describe('banco e ambiente', () => {
  it('lida_app não lê código, fila nem credencial dos outros, e só RH cria acesso', async () => {
    const u = await usuarioPortal();
    const outro = await usuarioPortal();
    const esc = { org, usuario: u.usuario };
    expect((await a.app(esc, 'select * from sis_credenciais where usuario_id = $1', [outro.usuario])).rows).toEqual([]);
    expect((await a.app({}, 'select * from sis_credenciais')).rows).toEqual([]);
    for (const t of ['sis_codigos_acesso', 'sis_confirmacoes_2fa', 'sis_fila_email']) {
      await expect(a.app(esc, `select * from ${t}`)).rejects.toThrow(/permission denied/);
    }
    await expect(a.app(esc, 'update sis_credenciais set cpf_hmac = $1', ['x'])).rejects.toThrow(/permission denied/);
    const col = await a.criarUsuario(org, 'colaborador');
    await expect(a.app({ org, usuario: col.usuario }, "select sis_vincular_acesso('x', 'y', 'z')")).rejects.toThrow(/só RH/);
  });

  it('A3: dentro das funções do lida_auth toda tabela tem schema', async () => {
    const f = await a.poolDono.query("select proname, prosrc from pg_proc where proowner = 'lida_auth'::regrole");
    expect(f.rowCount).toBe(9);
    for (const { proname, prosrc } of f.rows) {
      expect(prosrc.match(/(?<![.\w])(sis|rh)_(usuarios|credenciais|membros|codigos|confirmacoes|fila_email|organizac|usuario_atual|organizacao_atual)\w*/g), proname).toBeNull();
    }
  });

  it('recusa chave ausente, curta ou repetida', () => {
    const boas = Object.fromEntries(['JWT_SECRET', 'JWT_REFRESH_SECRET', 'AUTH_SECRETS_KEY', 'AUTH_HMAC_KEY', 'LIDA_DADOS_KEY'].map((n) => [n, n.padEnd(40, 'x')]));
    expect(() => lerChaves(boas)).not.toThrow();
    expect(() => lerChaves({ ...boas, AUTH_HMAC_KEY: undefined })).toThrow(/AUTH_HMAC_KEY/);
    expect(() => lerChaves({ ...boas, JWT_SECRET: 'curta' })).toThrow(/32/);
    expect(() => lerChaves({ ...boas, JWT_SECRET: boas.AUTH_HMAC_KEY })).toThrow(/repetidas/);
  });
});
