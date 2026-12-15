// Pessoas, vínculos, histórico e salário (REQ-NUC-004 e 005).
import type { rh_pessoas, rh_vinculos } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { auditar } from '../base/auditoria.ts';
import { cifrar, decifrar, hmac } from '../base/cripto.ts';
import { comEscopo, type Tx } from '../base/db.ts';
import { chaves } from '../base/env.ts';
import { ErroHttp, naoEncontrado } from '../base/http.ts';
import { exigir, type Ator, type Papel } from '../base/sessao.ts';
import { empresasDoRh, exigirPapel, filtroVinculos, hoje, pessoaVisivel, vinculoVisivel } from './escopo.ts';
import { cnpjZ, cpfZ, dataZ, idDaRota, texto } from './validacao.ts';

export const rotasPessoas = Router();
const TODOS: Papel[] = ['admin', 'rh', 'gestor', 'colaborador'];

// O que cada um vê. Ao gestor, o mínimo (o PRD não lista campos pessoais para ele).
function verPessoa(a: Ator, p: rh_pessoas) {
  if (a.papel === 'gestor' && p.id !== a.pessoaId) return { id: p.id, nome: p.nome };
  return { id: p.id, nome: p.nome, cpf: p.cpf, nascimento: p.nascimento, emailContato: p.email_contato, telefone: p.telefone, endereco: p.endereco };
}
function verVinculo(a: Ator, v: rh_vinculos) {
  const basico = {
    id: v.id, pessoaId: v.pessoa_id, empresaId: v.empresa_id, tipo: v.tipo, cargoId: v.cargo_id, localId: v.local_id,
    gestorPessoaId: v.gestor_pessoa_id, inicio: v.inicio, fim: v.fim, situacao: v.situacao,
  };
  return a.papel === 'gestor' ? basico : { ...basico, adiantamento: v.adiantamento, cnpjPrestador: v.cnpj_prestador, contrato: v.contrato };
}

const registrar = (tx: Tx, a: Ator, acao: string, tabela: string, registroId: string, pessoaId: string, campos: string[] = []) =>
  auditar(tx, { organizacaoId: a.organizacaoId, atorId: a.usuarioId, acao, tabela, registroId, pessoaId, campos, ip: a.ip, dispositivo: a.dispositivo });

const historico = (tx: Tx, a: Ator, vinculoId: string, campo: string, vigencia: Date, anterior: string | null, novo: string | null) =>
  tx.rh_historico.create({
    data: { vinculo_id: vinculoId, campo, vigencia, valor_anterior: anterior, valor_novo: novo, autor_id: a.usuarioId },
  });

const evento = (tx: Tx, vinculoId: string, tipo: 'admitido' | 'alterado' | 'afastado' | 'desligado') =>
  tx.rh_eventos.create({ data: { vinculo_id: vinculoId, tipo: `colaborador.${tipo}` } });

// ===== Lista e quadro =====
const filtroZ = z.object({ empresa: z.uuid().optional(), local: z.uuid().optional() });

rotasPessoas.get('/pessoas', ...exigir('rh', 'gestor'), async (req, res) => {
  const f = filtroZ.parse(req.query);
  const a = req.ator!;
  const lista = await comEscopo(a, async (tx) => {
    const vinculos = await tx.rh_vinculos.findMany({ where: { AND: [await filtroVinculos(tx, a), { empresa_id: f.empresa, local_id: f.local }] } });
    const pessoas = await tx.rh_pessoas.findMany({ where: { id: { in: vinculos.map((v) => v.pessoa_id) } }, orderBy: { nome: 'asc' } });
    return pessoas.map((p) => ({ id: p.id, nome: p.nome, vinculos: vinculos.filter((v) => v.pessoa_id === p.id).map((v) => verVinculo(a, v)) }));
  });
  res.json(lista);
});

// CA1: CLT e PJ separados, só do que a pessoa logada enxerga.
rotasPessoas.get('/quadro', ...exigir('rh', 'gestor'), async (req, res) => {
  const f = filtroZ.parse(req.query);
  const a = req.ator!;
  const quadro = await comEscopo(a, async (tx) => {
    const vinculos = await tx.rh_vinculos.findMany({
      where: { AND: [await filtroVinculos(tx, a), { empresa_id: f.empresa, local_id: f.local, situacao: { notIn: ['pre_admissao', 'desligado'] } }] },
      select: { tipo: true },
    });
    return { CLT: vinculos.filter((v) => v.tipo === 'CLT').length, PJ: vinculos.filter((v) => v.tipo === 'PJ').length };
  });
  res.json(quadro);
});

rotasPessoas.get('/pessoas/:id', ...exigir(...TODOS), async (req, res) => {
  const id = idDaRota(req.params.id);
  const a = req.ator!;
  const resposta = await comEscopo(a, async (tx) => {
    const { pessoa, vinculos } = await pessoaVisivel(tx, a, id);
    await registrar(tx, a, 'ver_pessoa', 'rh_pessoas', id, id);
    return { ...verPessoa(a, pessoa), vinculos: vinculos.map((v) => verVinculo(a, v)) };
  });
  res.json(resposta);
});

// ===== Cadastro =====
const vinculoZ = z.strictObject({
  empresaId: z.uuid(),
  tipo: z.enum(['CLT', 'PJ']),
  cargoId: z.uuid().nullish(),
  localId: z.uuid().nullish(),
  gestorPessoaId: z.uuid().nullish(),
  inicio: dataZ,
  situacao: z.enum(['pre_admissao', 'ativo']),
  adiantamento: z.boolean().nullish(),
  cnpjPrestador: cnpjZ.nullish(),
  contrato: texto.nullish(),
});
const pessoaZ = z.strictObject({
  nome: texto,
  cpf: cpfZ,
  nascimento: dataZ.nullish(),
  emailContato: z.email().max(200).nullish(),
  telefone: texto.nullish(),
  endereco: texto.nullish(),
});

async function conferirDestinos(tx: Tx, a: Ator, localId?: string | null, cargoId?: string | null, gestorId?: string | null) {
  if (localId) {
    const local = await tx.rh_locais.findFirst({ where: { id: localId, empresa_id: { in: await empresasDoRh(tx, a) } } });
    if (!local) throw naoEncontrado();
    if (local.situacao === 'encerrada') throw new ErroHttp(409, 'LOCAL_ENCERRADO');
  }
  if (cargoId && !(await tx.rh_cargos.findFirst({ where: { id: cargoId } }))) throw naoEncontrado();
  // DEC-059: o gestor é de empresa do escopo do RH. Fora dele, igual a id inexistente.
  if (gestorId && !(await tx.rh_vinculos.findFirst({
    where: { pessoa_id: gestorId, empresa_id: { in: await empresasDoRh(tx, a) }, situacao: { notIn: ['pre_admissao', 'desligado'] } },
  }))) throw naoEncontrado();
}

// Cria a pessoa e o vínculo. CPF já cadastrado e visível: reaproveita a pessoa (recontratação, CA2).
rotasPessoas.post('/pessoas', ...exigir('rh'), async (req, res) => {
  const d = z.strictObject({ pessoa: pessoaZ, vinculo: vinculoZ }).parse(req.body);
  const v = d.vinculo;
  const a = req.ator!;
  const criado = await comEscopo(a, async (tx) => {
    if (!(await empresasDoRh(tx, a)).includes(v.empresaId)) throw naoEncontrado();
    const empresa = await tx.rh_empresas.findUniqueOrThrow({ where: { id: v.empresaId } });
    if (empresa.situacao === 'inativa') throw new ErroHttp(409, 'EMPRESA_INATIVA');
    await conferirDestinos(tx, a, v.localId, v.cargoId, v.gestorPessoaId);

    let pessoa = await tx.rh_pessoas.findFirst({ where: { cpf: d.pessoa.cpf } });
    if (pessoa) {
      // Fora do escopo: não revela de quem é nem reaproveita.
      const visivel = await tx.rh_vinculos.findFirst({ where: { AND: [{ pessoa_id: pessoa.id }, await filtroVinculos(tx, a)] } });
      if (!visivel) throw new ErroHttp(409, 'CPF_JA_CADASTRADO');
      if (pessoa.id === a.pessoaId) throw new ErroHttp(403, 'SEM_PERMISSAO');
    } else {
      pessoa = await tx.rh_pessoas.create({
        data: {
          nome: d.pessoa.nome, cpf: d.pessoa.cpf, nascimento: d.pessoa.nascimento,
          email_contato: d.pessoa.emailContato, telefone: d.pessoa.telefone, endereco: d.pessoa.endereco,
        },
      });
      await registrar(tx, a, 'criar', 'rh_pessoas', pessoa.id, pessoa.id);
    }

    const vinculo = await tx.rh_vinculos.create({
      data: {
        pessoa_id: pessoa.id, empresa_id: v.empresaId, tipo: v.tipo, cargo_id: v.cargoId, local_id: v.localId,
        gestor_pessoa_id: v.gestorPessoaId, inicio: v.inicio, situacao: v.situacao, adiantamento: v.adiantamento,
        cnpj_prestador: v.cnpjPrestador, contrato: v.contrato,
      },
    });
    await historico(tx, a, vinculo.id, 'vinculo', v.inicio, null, `${v.tipo}:${v.situacao}`);
    if (v.situacao === 'ativo') await evento(tx, vinculo.id, 'admitido');
    await registrar(tx, a, 'criar', 'rh_vinculos', vinculo.id, pessoa.id);

    // Sem e-mail não há acesso (DEC-035). Quem já tem usuário não é mexido.
    // O destino do código é o e-mail gravado na pessoa (conferido, DEC-060), nunca o só informado no pedido.
    if (!pessoa.usuario_id && pessoa.email_contato) {
      const [{ usuario }] = await tx.$queryRaw<{ usuario: string }[]>`
        select sis_vincular_acesso(${hmac('cpf', pessoa.cpf)}, ${pessoa.nome}, ${pessoa.email_contato.toLowerCase()}) as usuario`;
      if (!(await tx.sis_membros.findFirst({ where: { usuario_id: usuario, organizacao_id: a.organizacaoId } }))) {
        await tx.sis_membros.create({ data: { usuario_id: usuario, papel: 'colaborador' } });
      }
      await tx.rh_pessoas.update({ where: { id: pessoa.id }, data: { usuario_id: usuario } });
    }
    return { pessoaId: pessoa.id, vinculoId: vinculo.id };
  });
  res.status(201).json(criado);
});

// CPF não muda por aqui (é a chave do login) e o destino do código também não (R7).
rotasPessoas.patch('/pessoas/:id', ...exigir(...TODOS), async (req, res) => {
  const id = idDaRota(req.params.id);
  const a = req.ator!;
  const resposta = await comEscopo(a, async (tx) => {
    const { pessoa } = await pessoaVisivel(tx, a, id);
    exigirPapel(a, 'rh');
    if (id === a.pessoaId) throw new ErroHttp(403, 'SEM_PERMISSAO');
    const d = pessoaZ.omit({ cpf: true }).partial().parse(req.body);
    const nova = await tx.rh_pessoas.update({
      where: { id },
      data: { nome: d.nome, nascimento: d.nascimento, email_contato: d.emailContato, telefone: d.telefone, endereco: d.endereco },
    });
    await registrar(tx, a, 'alterar', 'rh_pessoas', id, id, Object.keys(d));
    // DEC-060: troca de contato tem registro próprio, só com o nome do campo. O aviso ao antigo é do banco.
    const contatos: string[] = [];
    if (d.emailContato !== undefined && d.emailContato !== pessoa.email_contato) contatos.push('emailContato');
    if (d.telefone !== undefined && d.telefone !== pessoa.telefone) contatos.push('telefone');
    if (contatos.length) await registrar(tx, a, 'trocar_contato', 'rh_pessoas', id, id, contatos);
    return verPessoa(a, nova);
  });
  res.json(resposta);
});

// ===== Vínculo =====
rotasPessoas.get('/vinculos/:id', ...exigir(...TODOS), async (req, res) => {
  const id = idDaRota(req.params.id);
  const a = req.ator!;
  res.json(await comEscopo(a, async (tx) => {
    const v = await vinculoVisivel(tx, a, id);
    await registrar(tx, a, 'ver_vinculo', 'rh_vinculos', id, v.pessoa_id);
    return verVinculo(a, v);
  }));
});

// pré-admissão → ativo ⇄ afastado; ativo → em desligamento → desligado (REQ-NUC-004).
const PROXIMAS: Record<string, string[]> = {
  pre_admissao: ['ativo'], ativo: ['afastado', 'em_desligamento'], afastado: ['ativo'], em_desligamento: ['desligado'], desligado: [],
};

rotasPessoas.patch('/vinculos/:id', ...exigir(...TODOS), async (req, res) => {
  const id = idDaRota(req.params.id);
  const a = req.ator!;
  const resposta = await comEscopo(a, async (tx) => {
    const atual = await vinculoVisivel(tx, a, id);
    exigirPapel(a, 'rh');
    if (atual.pessoa_id === a.pessoaId) throw new ErroHttp(403, 'SEM_PERMISSAO');
    const d = z.strictObject({
      vigencia: dataZ,
      cargoId: z.uuid().nullish(),
      localId: z.uuid().nullish(),
      gestorPessoaId: z.uuid().nullish(),
      situacao: z.enum(['ativo', 'afastado', 'em_desligamento', 'desligado']).optional(),
      fim: dataZ.optional(),
    }).parse(req.body);
    const dia = await hoje(tx);
    // Mudança com data futura não tem mecanismo definido: recusada.
    if (d.vigencia > dia || (d.fim && d.fim > dia)) throw new ErroHttp(409, 'DATA_FUTURA');
    if (d.situacao && d.situacao !== atual.situacao && !PROXIMAS[atual.situacao].includes(d.situacao)) throw new ErroHttp(409, 'TRANSICAO_INVALIDA');
    if ((d.situacao === 'desligado') !== Boolean(d.fim)) throw new ErroHttp(409, 'DESLIGAMENTO_EXIGE_FIM');
    if (d.gestorPessoaId === atual.pessoa_id) throw new ErroHttp(409, 'GESTOR_DE_SI');
    await conferirDestinos(tx, a, d.localId, d.cargoId, d.gestorPessoaId);

    const mudancas = ([
      ['cargo', atual.cargo_id, d.cargoId],
      ['local', atual.local_id, d.localId],
      ['gestor', atual.gestor_pessoa_id, d.gestorPessoaId],
      ['situacao', atual.situacao, d.situacao],
    ] as const).filter(([, antes, depois]) => depois !== undefined && depois !== antes);
    if (!mudancas.length) return verVinculo(a, atual);

    const novo = await tx.rh_vinculos.update({
      where: { id },
      data: { cargo_id: d.cargoId, local_id: d.localId, gestor_pessoa_id: d.gestorPessoaId, situacao: d.situacao, fim: d.fim },
    });
    for (const [campo, antes, depois] of mudancas) await historico(tx, a, id, campo, d.vigencia, antes, depois ?? null);
    const situacaoNova = mudancas.some(([c]) => c === 'situacao') ? novo.situacao : null;
    await evento(tx, id,
      situacaoNova === 'desligado' ? 'desligado'
        : situacaoNova === 'afastado' ? 'afastado'
          : situacaoNova === 'ativo' && atual.situacao === 'pre_admissao' ? 'admitido' : 'alterado');
    await registrar(tx, a, 'alterar', 'rh_vinculos', id, atual.pessoa_id, mudancas.map(([c]) => c));

    // Sem outro vínculo em aberto, o gestor ou colaborador desligado perde a filiação (R15).
    if (situacaoNova === 'desligado' && !(await tx.rh_vinculos.findFirst({ where: { pessoa_id: atual.pessoa_id, situacao: { not: 'desligado' } } }))) {
      const pessoa = await tx.rh_pessoas.findUniqueOrThrow({ where: { id: atual.pessoa_id } });
      if (pessoa.usuario_id) {
        await tx.sis_membros.updateMany({
          where: { usuario_id: pessoa.usuario_id, organizacao_id: a.organizacaoId, papel: { in: ['gestor', 'colaborador'] } },
          data: { ativo: false },
        });
      }
    }
    return verVinculo(a, novo);
  });
  res.json(resposta);
});

rotasPessoas.post('/vinculos/:id/alocacoes', ...exigir(...TODOS), async (req, res) => {
  const id = idDaRota(req.params.id);
  const a = req.ator!;
  const alocacao = await comEscopo(a, async (tx) => {
    const v = await vinculoVisivel(tx, a, id);
    exigirPapel(a, 'rh');
    const d = z.strictObject({ localId: z.uuid(), inicio: dataZ, fim: dataZ }).parse(req.body);
    if (d.fim < d.inicio) throw new ErroHttp(409, 'PERIODO_INVALIDO');
    await conferirDestinos(tx, a, d.localId);
    const nova = await tx.rh_alocacoes.create({ data: { vinculo_id: id, local_id: d.localId, inicio: d.inicio, fim: d.fim } });
    await registrar(tx, a, 'criar', 'rh_alocacoes', nova.id, v.pessoa_id);
    return nova;
  });
  res.status(201).json(alocacao);
});

// Linha do tempo: movimentações e passagens por obras (CA1 e CA2). Salário aparece sem valor.
rotasPessoas.get('/pessoas/:id/historico', ...exigir(...TODOS), async (req, res) => {
  const id = idDaRota(req.params.id);
  const a = req.ator!;
  const resposta = await comEscopo(a, async (tx) => {
    const { vinculos } = await pessoaVisivel(tx, a, id);
    const ids = vinculos.map((v) => v.id);
    await registrar(tx, a, 'ver_historico', 'rh_historico', id, id);
    return {
      movimentacoes: await tx.rh_historico.findMany({ where: { vinculo_id: { in: ids } }, orderBy: [{ vigencia: 'asc' }, { criado_em: 'asc' }] }),
      alocacoes: await tx.rh_alocacoes.findMany({ where: { vinculo_id: { in: ids } }, orderBy: { inicio: 'asc' } }),
    };
  });
  res.json(resposta);
});

// ===== Salário =====
// Ver grava a auditoria na mesma transação: sem registro, sem dado. A RLS é a segunda trava.
rotasPessoas.get('/vinculos/:id/salarios', ...exigir(...TODOS), async (req, res) => {
  const id = idDaRota(req.params.id);
  const a = req.ator!;
  const lista = await comEscopo(a, async (tx) => {
    const v = await vinculoVisivel(tx, a, id);
    await registrar(tx, a, 'ver_salario', 'rh_salarios', id, v.pessoa_id);
    const linhas = await tx.rh_salarios.findMany({ where: { vinculo_id: id }, orderBy: [{ vigencia_inicio: 'asc' }, { criado_em: 'asc' }, { id: 'asc' }] });
    return linhas.map((s) => ({
      id: s.id, vigenciaInicio: s.vigencia_inicio, corrigeId: s.corrige_id, valor: decifrar(s.valor_cifrado, chaves.LIDA_DADOS_KEY),
    }));
  });
  res.json(lista);
});

rotasPessoas.post('/vinculos/:id/salarios', ...exigir(...TODOS), async (req, res) => {
  const id = idDaRota(req.params.id);
  const a = req.ator!;
  const criado = await comEscopo(a, async (tx) => {
    const v = await vinculoVisivel(tx, a, id);
    exigirPapel(a, 'rh');
    if (v.pessoa_id === a.pessoaId) throw new ErroHttp(403, 'SEM_PERMISSAO');
    const d = z.strictObject({
      valor: z.string().regex(/^\d{1,9}\.\d{2}$/),
      vigenciaInicio: dataZ,
      corrigeId: z.uuid().optional(),
    }).parse(req.body);
    if (d.corrigeId && !(await tx.rh_salarios.findFirst({ where: { id: d.corrigeId, vinculo_id: id } }))) throw naoEncontrado();
    const novo = await tx.rh_salarios.create({
      data: {
        vinculo_id: id, vigencia_inicio: d.vigenciaInicio, corrige_id: d.corrigeId, criado_por: a.usuarioId,
        valor_cifrado: cifrar(d.valor, chaves.LIDA_DADOS_KEY),
      },
    });
    await historico(tx, a, id, 'salario', d.vigenciaInicio, null, novo.id);
    await evento(tx, id, 'alterado');
    await registrar(tx, a, 'criar', 'rh_salarios', novo.id, v.pessoa_id, ['valor']);
    return { id: novo.id };
  });
  res.status(201).json(criado);
});
