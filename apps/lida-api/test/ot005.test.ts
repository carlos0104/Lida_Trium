// OT-005 e OT-005b: DEC-058 a DEC-064 e M2 do Revisor, pela API e direto no banco. Dados fictícios.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { desconectar } from '../src/base/db.ts';
import * as a from './ajuda.ts';
import * as api from './api.ts';

type Sessao = Awaited<ReturnType<typeof api.entrarPortal>>;

let org: string;
let X: string; // empresa de rh e rh2
let Y: string; // empresa de outro RH
let rh: Sessao, rh2: Sessao, rhY: Sessao;
const dia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const fone = () => `119${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const formatado = (t: string) => `+55 (${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}`;

function enviar(quem: Sessao, empresaId: string, pessoa: Record<string, unknown> = {}, vinculo: Record<string, unknown> = {}) {
  return quem.c.post('/api/pessoas', {
    pessoa: { nome: 'Pessoa Fictícia', cpf: a.cpfFicticio(), ...pessoa },
    vinculo: { empresaId, tipo: 'CLT', inicio: '2024-01-01', situacao: 'ativo', ...vinculo },
  });
}
async function cadastrar(quem: Sessao, empresaId: string, vinculo: Record<string, unknown> = {}, pessoa: Record<string, unknown> = {}) {
  const dados = { cpf: a.cpfFicticio(), emailContato: api.email(), ...pessoa };
  const r = await enviar(quem, empresaId, dados, vinculo).expect(201);
  return { ...(r.body as { pessoaId: string; vinculoId: string }), cpf: dados.cpf, email: dados.emailContato as string };
}
async function desligar(vinculoId: string) {
  await rh.c.patch(`/api/vinculos/${vinculoId}`, { vigencia: dia(), situacao: 'em_desligamento' }).expect(200);
  await rh.c.patch(`/api/vinculos/${vinculoId}`, { vigencia: dia(), situacao: 'desligado', fim: dia() }).expect(200);
}
// A fila só é visível ao lida_auth: o dono tira o FORCE dentro da própria transação para conferir.
const fila = (destino: string) => a.como(a.poolDono, {}, async (c) => {
  await c.query('alter table sis_fila_email no force row level security');
  const r = await c.query('select tipo, secret_enc, enviado_em, falhou_em, pego_em::text as pego_em from sis_fila_email where destino = $1', [destino]);
  await c.query('alter table sis_fila_email force row level security');
  return r.rows;
});

beforeAll(async () => {
  org = await a.criarOrganizacao();
  rh = await api.entrarPortal(org, 'rh');
  rh2 = await api.entrarPortal(org, 'rh');
  rhY = await api.entrarPortal(org, 'rh');
  X = await a.criarEmpresa(org, rh, rh2);
  Y = await a.criarEmpresa(org, rhY);
});
afterAll(async () => { await desconectar(); await a.poolApp.end(); await a.poolDono.end(); });

describe('DEC-058: toda conta do portal é ligada a uma pessoa', () => {
  const semPessoa = /sem pessoa ligada/;
  const soFiliacao = (papel: string) => async () => {
    const usuario = randomUUID();
    await a.dono({ usuario }, "insert into sis_usuarios (id, nome) values ($1, 'x')", [usuario]);
    await a.dono({ org }, 'insert into sis_membros (usuario_id, papel) values ($1, $2)', [usuario, papel]);
  };

  it('o banco recusa conta do portal sem pessoa, até para o lida_dono', async () => {
    for (const papel of ['admin', 'rh', 'gestor']) await expect(soFiliacao(papel)()).rejects.toThrow(semPessoa);
    const col = await a.criarUsuario(org, 'colaborador');
    await expect(a.dono({ org }, "update sis_membros set papel = 'gestor' where id = $1", [col.membro])).rejects.toThrow(semPessoa);
    await expect(a.app({ org, usuario: rh.usuario }, "insert into sis_membros (usuario_id, papel) values ($1, 'gestor')", [randomUUID()]))
      .rejects.toThrow(/foreign key|sem pessoa/);
  });

  it('não se desliga nem se apaga a pessoa de uma conta do portal', async () => {
    const g = await a.criarUsuario(org, 'gestor');
    await expect(a.dono({ org }, 'update rh_pessoas set usuario_id = null where id = $1', [g.pessoa.id])).rejects.toThrow(semPessoa);
    await expect(a.dono({ org }, 'delete from rh_pessoas where id = $1', [g.pessoa.id])).rejects.toThrow(semPessoa);
    await expect(a.app({ org, usuario: rh.usuario }, 'delete from rh_pessoas where id = $1', [g.pessoa.id])).rejects.toThrow(semPessoa);
  });

  it('conta sem pessoa (dado antigo) não entra no portal', async () => {
    const email = api.email();
    await a.dono({}, 'alter table sis_membros disable trigger portal_ligado');
    const usuario = randomUUID();
    try {
      await a.dono({ usuario }, "insert into sis_usuarios (id, nome, email) values ($1, 'x', $2)", [usuario, email]);
      await a.dono({ org }, "insert into sis_membros (usuario_id, papel) values ($1, 'rh')", [usuario]);
    } finally {
      await a.dono({}, 'alter table sis_membros enable trigger portal_ligado');
    }
    await api.credencialPortal(usuario);
    await api.zerarLimites();
    await api.cliente().post('/api/auth/login', { email, senha: api.SENHA }).expect(401);
  });

  it('R2 pela API: o RH não cadastra a si mesmo nem grava o próprio salário', async () => {
    const eu = { cpf: rh2.pessoa.cpf, emailContato: api.email() };
    // Sem vínculo visível: o CPF já existe, não nasce outra identidade.
    expect((await enviar(rh2, X, eu).expect(409)).body).toEqual({ erro: 'CPF_JA_CADASTRADO' });
    // Com vínculo na própria empresa: 403 no cadastro e no salário.
    const v = await a.criarVinculo(org, rh2.pessoa.id, X);
    await enviar(rh2, X, eu).expect(403);
    await rh2.c.post(`/api/vinculos/${v}/salarios`, { valor: '9999.00', vigenciaInicio: dia() }).expect(403);
    await rh2.c.patch(`/api/vinculos/${v}`, { vigencia: dia(), situacao: 'afastado' }).expect(403);
  });

  it('R2 direto no banco: nem novo cadastro, nem vínculo, nem salário, nem troca do próprio CPF ou ligação', async () => {
    const meu = { org, usuario: rh.usuario };
    const v = await a.criarVinculo(org, rh.pessoa.id, X);
    await expect(a.app(meu, "insert into rh_pessoas (nome, cpf) values ('Eu', $1)", [rh.pessoa.cpf])).rejects.toThrow(/duplicate key/);
    await expect(a.app(meu, "insert into rh_vinculos (pessoa_id, empresa_id, tipo, inicio) values ($1, $2, 'PJ', '2024-01-01')", [rh.pessoa.id, X]))
      .rejects.toThrow(/próprio vínculo/);
    await expect(a.app(meu, "insert into rh_salarios (vinculo_id, vigencia_inicio, valor_cifrado) values ($1, '2025-01-01', 'v1:a:b:c')", [v]))
      .rejects.toThrow(/row-level security/);
    await expect(a.app(meu, 'update rh_pessoas set cpf = $1 where id = $2', [a.cpfFicticio(), rh.pessoa.id])).rejects.toThrow(/próprio cadastro/);
    await expect(a.app(meu, 'update rh_pessoas set usuario_id = null where id = $1', [rh.pessoa.id])).rejects.toThrow(/próprio cadastro/);
    // Outro RH também não troca o CPF (abriria um segundo cadastro com o CPF verdadeiro).
    await expect(a.app({ org, usuario: rh2.usuario }, 'update rh_pessoas set cpf = $1 where id = $2', [a.cpfFicticio(), rh.pessoa.id]))
      .rejects.toThrow(/CPF/);
  });
});

describe('DEC-059: gestor só de empresa do escopo do RH', () => {
  it('no cadastro e na alteração, fora do escopo responde igual a id inexistente', async () => {
    const deY = await cadastrar(rhY, Y);
    const deX = await cadastrar(rh, X);
    const alvo = await cadastrar(rh, X);
    const saiu = await cadastrar(rh, X);
    await desligar(saiu.vinculoId);

    const inexistente = await enviar(rh, X, {}, { gestorPessoaId: randomUUID() });
    for (const gestorPessoaId of [deY.pessoaId, saiu.pessoaId]) {
      const r = await enviar(rh, X, {}, { gestorPessoaId });
      expect([r.status, r.text]).toEqual([404, inexistente.text]);
      const p = await rh.c.patch(`/api/vinculos/${alvo.vinculoId}`, { vigencia: dia(), gestorPessoaId });
      expect([p.status, p.text]).toEqual([404, inexistente.text]);
    }
    await rh.c.patch(`/api/vinculos/${alvo.vinculoId}`, { vigencia: dia(), gestorPessoaId: deX.pessoaId }).expect(200);
  });
});

describe('DEC-063: pré-admissão (R4) e o próprio cadastro (R5)', () => {
  it('colaborador não alcança o vínculo em pré-admissão nem o salário, na API, na exportação e no banco', async () => {
    const p = await cadastrar(rh, X);
    const pre = (await enviar(rh, X, { cpf: p.cpf }, { tipo: 'PJ', situacao: 'pre_admissao' }).expect(201)).body.vinculoId as string;
    await rh.c.post(`/api/vinculos/${pre}/salarios`, { valor: '7777.00', vigenciaInicio: dia() }).expect(201);
    const colab = await api.entrarColaborador(p.cpf, p.email);
    const falso = await colab.get(`/api/vinculos/${randomUUID()}/salarios`).expect(404);
    expect((await colab.get(`/api/vinculos/${pre}/salarios`).expect(404)).text).toBe(falso.text);
    await colab.get(`/api/vinculos/${pre}`).expect(404);
    const tudo = (await colab.get(`/api/pessoas/${p.pessoaId}`).expect(200)).text
      + (await colab.get(`/api/pessoas/${p.pessoaId}/historico`).expect(200)).text
      + (await colab.get('/api/eu/exportacao').expect(200)).text;
    expect(tudo).not.toContain(pre);
    expect(tudo).not.toContain('7777');
    const usuario = (await a.dono({ org }, 'select usuario_id from rh_pessoas where id = $1', [p.pessoaId])).rows[0].usuario_id;
    expect((await a.app({ org, usuario }, 'select * from rh_salarios where vinculo_id = $1', [pre])).rows).toEqual([]);
  });

  it('RH não altera o próprio cadastro, na API e no banco; outro RH altera', async () => {
    const eu = await api.entrarPortal(org, 'rh');
    await a.dono({ org }, 'insert into sis_membro_empresas (membro_id, empresa_id) values ($1, $2)', [eu.membro, X]);
    await a.criarVinculo(org, eu.pessoa.id, X);
    await eu.c.patch(`/api/pessoas/${eu.pessoa.id}`, { endereco: 'Rua Inventada, 2' }).expect(403);
    await expect(a.app({ org, usuario: eu.usuario }, "update rh_pessoas set endereco = 'x' where id = $1", [eu.pessoa.id]))
      .rejects.toThrow(/próprio cadastro/);
    await rh.c.patch(`/api/pessoas/${eu.pessoa.id}`, { endereco: 'Rua Inventada, 3' }).expect(200);
  });
});

describe('DEC-060: contato do colaborador não é o de usuário do portal', () => {
  const recusado = { erro: 'CONTATO_NAO_PERMITIDO' };
  let gestor: Sessao;
  let emailGestor: string;
  const foneGestor = fone();
  beforeAll(async () => {
    gestor = await api.entrarPortal(org, 'gestor');
    emailGestor = api.email();
    await a.criarVinculo(org, gestor.pessoa.id, X);
    await a.dono({ org }, 'update rh_pessoas set email_contato = $1, telefone = $2 where id = $3', [emailGestor, formatado(foneGestor), gestor.pessoa.id]);
  });

  it('no cadastro: login ou contato de usuário do portal é recusado, sem gravar nada e sem dizer de quem é', async () => {
    const cpf = a.cpfFicticio();
    for (const contato of [
      { emailContato: rh.email.toUpperCase() }, { emailContato: gestor.email }, { emailContato: emailGestor.toUpperCase() },
      { telefone: foneGestor }, { telefone: `0${foneGestor}` },
    ]) {
      expect((await enviar(rh, X, { cpf, ...contato }).expect(409)).body, JSON.stringify(Object.keys(contato))).toEqual(recusado);
    }
    expect((await a.dono({ org }, 'select * from rh_pessoas where cpf = $1', [cpf])).rows).toEqual([]);
  });

  it('na alteração: login ou contato de outra pessoa do portal é recusado', async () => {
    const p = await cadastrar(rh, X);
    for (const corpo of [{ emailContato: rh.email }, { emailContato: gestor.email }, { emailContato: emailGestor }, { telefone: formatado(foneGestor) }]) {
      expect((await rh.c.patch(`/api/pessoas/${p.pessoaId}`, corpo).expect(409)).body).toEqual(recusado);
    }
    // Na pessoa do próprio gestor: o login de OUTRA conta segue barrado.
    expect((await rh.c.patch(`/api/pessoas/${gestor.pessoa.id}`, { emailContato: rh.email }).expect(409)).body).toEqual(recusado);
    expect((await rh.c.get(`/api/pessoas/${p.pessoaId}`).expect(200)).body.emailContato).toBe(p.email);
  });

  it('caminho inverso: não nasce nem se liga conta do portal com contato que colide', async () => {
    const repetido = api.email();
    const telefone = fone();
    const colab = await cadastrar(rh, X, {}, { emailContato: repetido, telefone });
    await expect(a.criarUsuario(org, 'gestor', repetido)).rejects.toThrow(/CONTATO_NAO_PERMITIDO/);
    // DEC-064: ligar a conta à pessoa cujo e-mail de contato é o próprio login passa.
    const usuario = (await a.dono({ org }, 'select usuario_id from rh_pessoas where id = $1', [colab.pessoaId])).rows[0].usuario_id;
    await a.dono({ usuario }, 'update sis_usuarios set email = $1 where id = $2', [repetido, usuario]);
    await a.dono({ org }, "update sis_membros set papel = 'gestor' where usuario_id = $1", [usuario]);
    await a.dono({ org }, "update sis_membros set papel = 'colaborador' where usuario_id = $1", [usuario]);
    await a.dono({ usuario }, 'update sis_usuarios set email = null where id = $1', [usuario]);
    // Conta nova numa pessoa cujo telefone já é de outro colaborador.
    await cadastrar(rh, X, {}, { telefone });
    await expect(a.dono({ org }, "update sis_membros set papel = 'gestor' where usuario_id = $1", [usuario])).rejects.toThrow(/CONTATO_NAO_PERMITIDO/);
  });

  it('colaboradores fora do portal podem repetir contato entre si', async () => {
    const telefone = fone();
    await cadastrar(rh, X, {}, { telefone });
    await cadastrar(rh, X, {}, { telefone });
  });

  it('recontratação não usa como destino um e-mail que só veio no pedido', async () => {
    const cpf = a.cpfFicticio();
    await enviar(rh, X, { cpf }).expect(201); // sem e-mail: sem acesso
    await enviar(rh, X, { cpf, emailContato: rh.email }, { tipo: 'PJ' }).expect(201);
    expect((await a.dono({ org }, 'select usuario_id from rh_pessoas where cpf = $1', [cpf])).rows[0].usuario_id).toBeNull();
  });

  it('troca de contato: auditoria só com o nome do campo, aviso ao e-mail antigo e nenhum telefone guardado', async () => {
    const antigo = fone();
    const p = await cadastrar(rh, X, {}, { telefone: antigo });
    const novo = { emailContato: api.email(), telefone: fone() };
    await rh.c.patch(`/api/pessoas/${p.pessoaId}`, novo).expect(200);
    const auditoria = async (acao: string) => (await a.app({ org, usuario: rh.usuario },
      'select * from sis_auditoria where acao = $1 and pessoa_id = $2', [acao, p.pessoaId])).rows;

    const trocas = await auditoria('trocar_contato');
    expect(trocas.map((t) => t.campos)).toEqual([['emailContato', 'telefone']]);
    for (const valor of [p.email, novo.emailContato, antigo, novo.telefone]) expect(JSON.stringify(trocas)).not.toContain(valor);

    const aviso = await api.ultimaMensagem(p.email);
    expect(aviso).toMatchObject({ tipo: 'aviso_troca_email', segredo: '' });
    expect(JSON.stringify(aviso)).not.toContain(novo.emailContato);

    // M2: não há canal. O número antigo não entra na fila; fica o registro, na organização e na pessoa.
    expect(await fila(antigo)).toEqual([]);
    expect(await api.ultimaMensagem(antigo)).toBeUndefined();
    const semCanal = await auditoria('aviso_telefone_nao_enviado_sem_canal');
    expect(semCanal).toMatchObject([{ organizacao_id: org, ator_id: rh.usuario, pessoa_id: p.pessoaId, campos: ['telefone'] }]);
    for (const valor of [antigo, novo.telefone]) expect(JSON.stringify(semCanal)).not.toContain(valor);
    expect((await rh.c.get(`/api/pessoas/${p.pessoaId}/auditoria`).expect(200)).text).toContain('aviso_telefone_nao_enviado_sem_canal');

    // Mesmo contato escrito de outro jeito, ou outro campo: sem registro novo.
    await rh.c.patch(`/api/pessoas/${p.pessoaId}`, { telefone: formatado(novo.telefone), endereco: 'Rua Inventada, 4' }).expect(200);
    expect(await auditoria('aviso_telefone_nao_enviado_sem_canal')).toHaveLength(1);
  });

  it('M2: a fila não aceita mais aviso de telefone, nem pelo lida_dono', async () => {
    await expect(a.como(a.poolDono, {}, async (c) => {
      await c.query('alter table sis_fila_email no force row level security');
      await c.query("insert into sis_fila_email (destino, tipo) values ('11900000000', 'aviso_troca_telefone')");
    })).rejects.toThrow(/sis_fila_email_(tipo|usuario)_check/);
  });
});

describe('DEC-064: a própria pessoa repete o contato; o de outra pessoa segue barrado', () => {
  const recusado = { erro: 'CONTATO_NAO_PERMITIDO' };
  let eu: Sessao; // RH: é a própria pessoa do teste
  const meuFone = fone();
  beforeAll(async () => {
    eu = await api.entrarPortal(org, 'rh');
    await a.dono({ org }, 'insert into sis_membro_empresas (membro_id, empresa_id) values ($1, $2)', [eu.membro, X]);
    await a.criarVinculo(org, eu.pessoa.id, X);
  });

  it('outro RH grava o login e o telefone na pessoa; a recontratação dela também passa', async () => {
    await rh.c.patch(`/api/pessoas/${eu.pessoa.id}`, { emailContato: eu.email.toUpperCase(), telefone: formatado(meuFone) }).expect(200);
    await enviar(rh, X, { cpf: eu.pessoa.cpf, emailContato: eu.email, telefone: meuFone }, { tipo: 'PJ' }).expect(201);
  });

  it('no banco: conta do portal nasce com pessoa que usa o próprio login', async () => {
    const usuario = randomUUID(), email = api.email();
    await a.como(a.poolDono, { org, usuario }, async (c) => {
      await c.query("insert into sis_usuarios (id, nome, email) values ($1, 'x', $2)", [usuario, email]);
      await c.query("insert into sis_membros (usuario_id, papel) values ($1, 'gestor')", [usuario]);
      await c.query("insert into rh_pessoas (nome, cpf, usuario_id, email_contato, telefone) values ('Pessoa Fictícia', $1, $2, $3, $4)",
        [a.cpfFicticio(), usuario, email, fone()]);
    });
  });

  it('não abre brecha: o e-mail e o telefone do RH não entram em OUTRO colaborador', async () => {
    const p = await cadastrar(rh, X);
    const cpf = a.cpfFicticio();
    for (const contato of [{ emailContato: eu.email }, { emailContato: eu.email.toUpperCase() }, { telefone: meuFone }]) {
      expect((await enviar(eu, X, { cpf, ...contato }).expect(409)).body).toEqual(recusado);
      expect((await eu.c.patch(`/api/pessoas/${p.pessoaId}`, contato).expect(409)).body).toEqual(recusado);
    }
    expect((await a.dono({ org }, 'select * from rh_pessoas where cpf = $1', [cpf])).rows).toEqual([]);
    await expect(a.app({ org, usuario: eu.usuario }, 'update rh_pessoas set email_contato = $1 where id = $2', [eu.email, p.pessoaId]))
      .rejects.toThrow(/CONTATO_NAO_PERMITIDO/);
    expect((await rh.c.get(`/api/pessoas/${p.pessoaId}`).expect(200)).body.emailContato).toBe(p.email);
  });
});

describe('DEC-062: no dia do desligamento o acesso já está bloqueado', () => {
  async function conta(papel: 'rh' | 'gestor' | 'admin') {
    const s = await api.entrarPortal(org, papel);
    const vinculoId = await a.criarVinculo(org, s.pessoa.id, X);
    return { ...s, vinculoId };
  }
  const entrar = async (s: Sessao) => {
    await api.zerarLimites();
    return api.cliente().post('/api/auth/login', { email: s.email, senha: api.SENHA });
  };

  it('RH, gestor e administrador: sessão aberta cai e não há novo login', async () => {
    for (const papel of ['rh', 'gestor', 'admin'] as const) {
      const s = await conta(papel);
      await s.c.get('/api/auth/eu').expect(200);
      await desligar(s.vinculoId);
      await s.c.get('/api/auth/eu').expect(401);
      await s.c.post('/api/auth/renovar').expect(401);
      expect((await entrar(s)).status, papel).toBe(401);
    }
  });

  it('com outro vínculo em vigor, segue entrando', async () => {
    const s = await conta('rh');
    await a.criarVinculo(org, s.pessoa.id, Y);
    await desligar(s.vinculoId);
    await s.c.get('/api/auth/eu').expect(200);
    expect((await entrar(s)).status).toBe(200);
  });

  it('colaborador perde a sessão aberta no próprio dia', async () => {
    const p = await cadastrar(rh, X);
    const colab = await api.entrarColaborador(p.cpf, p.email);
    await desligar(p.vinculoId);
    await colab.get('/api/auth/eu').expect(401);
  });

  it('o gestor deixa de ver o desligado no mesmo dia, na API e no banco', async () => {
    const g = await conta('gestor');
    const p = await cadastrar(rh, X, { gestorPessoaId: g.pessoa.id });
    await rh.c.post(`/api/vinculos/${p.vinculoId}/salarios`, { valor: '1000.00', vigenciaInicio: '2024-01-01' }).expect(201);
    await g.c.get(`/api/vinculos/${p.vinculoId}/salarios`).expect(200);
    await desligar(p.vinculoId);
    await g.c.get(`/api/vinculos/${p.vinculoId}/salarios`).expect(404);
    expect((await a.app({ org, usuario: g.usuario }, 'select * from rh_salarios where vinculo_id = $1', [p.vinculoId])).rows).toEqual([]);
  });
});
