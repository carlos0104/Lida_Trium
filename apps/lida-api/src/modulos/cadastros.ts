// Empresas (REQ-NUC-001), locais e obras (002) e cargos (003).
import { Router } from 'express';
import { z } from 'zod';
import { auditar } from '../base/auditoria.ts';
import { comEscopo, type Tx } from '../base/db.ts';
import { ErroHttp, naoEncontrado } from '../base/http.ts';
import { exigir, type Ator } from '../base/sessao.ts';
import { empresasDoRh, exigirPapel, hoje } from './escopo.ts';
import { cnpjZ, dataZ, idDaRota, texto } from './validacao.ts';

export const rotasCadastros = Router();

const registrar = (tx: Tx, a: Ator, acao: string, tabela: string, registroId: string, campos: string[] = []) =>
  auditar(tx, { organizacaoId: a.organizacaoId, atorId: a.usuarioId, acao, tabela, registroId, campos, ip: a.ip, dispositivo: a.dispositivo });

// ===== Empresas =====
const empresaZ = z.strictObject({
  razaoSocial: texto,
  nomeFantasia: texto.nullish(),
  endereco: texto.nullish(),
  signatarioContrato: texto.nullish(),
});
const empresaDados = (d: Partial<z.infer<typeof empresaZ>>) => ({
  razao_social: d.razaoSocial, nome_fantasia: d.nomeFantasia, endereco: d.endereco, signatario_contrato: d.signatarioContrato,
});

// Quem cria empresa é o administrador (o escopo do RH é dado depois).
rotasCadastros.post('/empresas', ...exigir('admin'), async (req, res) => {
  const d = empresaZ.extend({ cnpj: cnpjZ }).parse(req.body);
  const a = req.ator!;
  const e = await comEscopo(a, async (tx) => {
    const nova = await tx.rh_empresas.create({ data: { ...empresaDados(d), cnpj: d.cnpj, razao_social: d.razaoSocial } });
    await registrar(tx, a, 'criar', 'rh_empresas', nova.id);
    return nova;
  });
  res.status(201).json(e);
});

const empresasVisiveis = async (tx: Tx, a: Ator) => (a.papel === 'admin' ? {} : { id: { in: await empresasDoRh(tx, a) } });

rotasCadastros.get('/empresas', ...exigir('admin', 'rh'), async (req, res) => {
  const a = req.ator!;
  res.json(await comEscopo(a, async (tx) => tx.rh_empresas.findMany({ where: await empresasVisiveis(tx, a), orderBy: { razao_social: 'asc' } })));
});

rotasCadastros.patch('/empresas/:id', ...exigir('admin', 'rh'), async (req, res) => {
  const id = idDaRota(req.params.id);
  const d = empresaZ.partial().extend({ situacao: z.enum(['ativa', 'inativa', 'aguardando_inativacao']).optional() }).parse(req.body);
  const a = req.ator!;
  const e = await comEscopo(a, async (tx) => {
    if (!(await tx.rh_empresas.findFirst({ where: { AND: [{ id }, await empresasVisiveis(tx, a)] } }))) throw naoEncontrado();
    if (d.situacao === 'inativa') {
      const ativos = await tx.rh_vinculos.findMany({ where: { empresa_id: id, situacao: { not: 'desligado' } }, select: { id: true } });
      // CA2: não inativa com vínculo ativo; devolve a lista.
      if (ativos.length) throw new ErroHttp(409, 'EMPRESA_COM_VINCULOS', { vinculos: ativos.map((v) => v.id) });
    }
    const nova = await tx.rh_empresas.update({
      where: { id },
      data: { ...empresaDados(d), situacao: d.situacao, ...(d.situacao ? { data_inativacao: d.situacao === 'inativa' ? await hoje(tx) : null } : {}) },
    });
    await registrar(tx, a, 'alterar', 'rh_empresas', id, Object.keys(d));
    return nova;
  });
  res.json(e);
});

// ===== Locais e obras =====
const localZ = z.strictObject({
  nome: texto,
  cliente: texto.nullish(),
  cidade: texto.nullish(),
  uf: z.string().regex(/^[A-Z]{2}$/).nullish(),
  inicio: dataZ.nullish(),
  previsaoFim: dataZ.nullish(),
  situacao: z.enum(['planejada', 'ativa', 'encerrada']).optional(),
  responsavelPessoaId: z.uuid().nullish(),
});
const localDados = (d: Partial<z.infer<typeof localZ>>) => ({
  nome: d.nome, cliente: d.cliente, cidade: d.cidade, uf: d.uf, inicio: d.inicio,
  previsao_fim: d.previsaoFim, situacao: d.situacao, responsavel_pessoa_id: d.responsavelPessoaId,
});
// O responsável precisa ser alguém que o RH já enxerga.
async function conferirResponsavel(tx: Tx, empresas: string[], pessoaId?: string | null) {
  if (pessoaId && !(await tx.rh_vinculos.findFirst({ where: { pessoa_id: pessoaId, empresa_id: { in: empresas } } }))) throw naoEncontrado();
}

rotasCadastros.post('/locais', ...exigir('rh'), async (req, res) => {
  const d = localZ.extend({ empresaId: z.uuid(), tipo: z.enum(['unidade', 'obra']) }).parse(req.body);
  const a = req.ator!;
  const local = await comEscopo(a, async (tx) => {
    const empresas = await empresasDoRh(tx, a);
    if (!empresas.includes(d.empresaId)) throw naoEncontrado();
    await conferirResponsavel(tx, empresas, d.responsavelPessoaId);
    const novo = await tx.rh_locais.create({ data: { ...localDados(d), nome: d.nome, empresa_id: d.empresaId, tipo: d.tipo } });
    await registrar(tx, a, 'criar', 'rh_locais', novo.id);
    return novo;
  });
  res.status(201).json(local);
});

rotasCadastros.get('/locais', ...exigir('admin', 'rh'), async (req, res) => {
  const a = req.ator!;
  res.json(await comEscopo(a, async (tx) =>
    tx.rh_locais.findMany({ where: a.papel === 'admin' ? {} : { empresa_id: { in: await empresasDoRh(tx, a) } }, orderBy: { nome: 'asc' } })));
});

rotasCadastros.patch('/locais/:id', ...exigir('admin', 'rh'), async (req, res) => {
  const id = idDaRota(req.params.id);
  const d = localZ.partial().parse(req.body);
  const a = req.ator!;
  const resposta = await comEscopo(a, async (tx) => {
    const empresas = await empresasDoRh(tx, a);
    const atual = await tx.rh_locais.findFirst({ where: { id, ...(a.papel === 'admin' ? {} : { empresa_id: { in: empresas } }) } });
    if (!atual) throw naoEncontrado();
    exigirPapel(a, 'rh');
    await conferirResponsavel(tx, empresas, d.responsavelPessoaId);
    const novo = await tx.rh_locais.update({ where: { id }, data: localDados(d) });
    await registrar(tx, a, 'alterar', 'rh_locais', id, Object.keys(d));
    if (d.situacao !== 'encerrada') return novo;
    // CA3: encerrar obra com gente alocada gera aviso.
    const dia = await hoje(tx);
    const principais = await tx.rh_vinculos.count({ where: { local_id: id, situacao: { not: 'desligado' } } });
    const temporarias = await tx.rh_alocacoes.count({ where: { local_id: id, fim: { gte: dia } } });
    return { ...novo, aviso: principais + temporarias ? { principais, temporarias } : null };
  });
  res.json(resposta);
});

// ===== Cargos =====
const cargoZ = z.strictObject({
  nome: texto,
  cbo: texto.nullish(),
  descricao: texto.nullish(),
  requisitos: z.record(z.string(), z.array(texto)).optional(),
});

rotasCadastros.post('/cargos', ...exigir('rh'), async (req, res) => {
  const d = cargoZ.parse(req.body);
  const a = req.ator!;
  const cargo = await comEscopo(a, async (tx) => {
    const novo = await tx.rh_cargos.create({ data: d });
    await registrar(tx, a, 'criar', 'rh_cargos', novo.id);
    return novo;
  });
  res.status(201).json(cargo);
});

rotasCadastros.get('/cargos', ...exigir('admin', 'rh', 'gestor'), async (req, res) => {
  res.json(await comEscopo(req.ator!, (tx) => tx.rh_cargos.findMany({ orderBy: { nome: 'asc' } })));
});

rotasCadastros.patch('/cargos/:id', ...exigir('rh'), async (req, res) => {
  const id = idDaRota(req.params.id);
  const d = cargoZ.partial().parse(req.body);
  const a = req.ator!;
  const cargo = await comEscopo(a, async (tx) => {
    if (!(await tx.rh_cargos.findFirst({ where: { id } }))) throw naoEncontrado();
    const novo = await tx.rh_cargos.update({ where: { id }, data: d });
    await registrar(tx, a, 'alterar', 'rh_cargos', id, Object.keys(d));
    return novo;
  });
  res.json(cargo);
});
