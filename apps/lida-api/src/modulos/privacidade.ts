// Quem viu e alterou os dados de uma pessoa (REQ-NUC-007) e exportação pelo titular (REQ-NUC-008).
import { Router } from 'express';
import { auditar } from '../base/auditoria.ts';
import { decifrar } from '../base/cripto.ts';
import { comEscopo } from '../base/db.ts';
import { chaves } from '../base/env.ts';
import { ErroHttp, naoEncontrado } from '../base/http.ts';
import { exigir, type Ator } from '../base/sessao.ts';
import { exigirPapel, pessoaVisivel } from './escopo.ts';
import { idDaRota } from './validacao.ts';

export const rotasPrivacidade = Router();

rotasPrivacidade.get('/pessoas/:id/auditoria', ...exigir('admin', 'rh', 'gestor', 'colaborador'), async (req, res) => {
  const id = idDaRota(req.params.id);
  const a = req.ator!;
  const lista = await comEscopo(a, async (tx) => {
    const { vinculos } = await pessoaVisivel(tx, a, id);
    exigirPapel(a, 'rh');
    // Só o que diz respeito à pessoa e aos vínculos que este RH enxerga.
    const vinculoIds = vinculos.map((v) => v.id);
    const salarios = await tx.rh_salarios.findMany({ where: { vinculo_id: { in: vinculoIds } }, select: { id: true } });
    const alocacoes = await tx.rh_alocacoes.findMany({ where: { vinculo_id: { in: vinculoIds } }, select: { id: true } });
    const registros = [id, ...vinculoIds, ...salarios.map((s) => s.id), ...alocacoes.map((x) => x.id)];
    const linhas = await tx.sis_auditoria.findMany({ where: { pessoa_id: id, registro_id: { in: registros } }, orderBy: { criado_em: 'asc' } });
    const atores = await tx.sis_usuarios.findMany({ where: { id: { in: linhas.flatMap((l) => l.ator_id ?? []) } }, select: { id: true, nome: true } });
    return linhas.map((l) => ({
      quando: l.criado_em, quemId: l.ator_id, quem: atores.find((u) => u.id === l.ator_id)?.nome ?? null,
      acao: l.acao, tabela: l.tabela, campos: l.campos, ip: l.ip, dispositivo: l.dispositivo,
    }));
  });
  res.json(lista);
});

// No portal, exportar os dados pede 2FA conferido há menos de 15 minutos (ADR-002 §2).
function exigirMfaRecente(a: Ator) {
  if (a.tipo === 'portal' && (!a.mfaEm || Date.now() - a.mfaEm.getTime() > 15 * 60_000)) throw new ErroHttp(403, 'MFA_NAO_RECENTE');
}

// Só os dados do próprio titular: não há parâmetro de pessoa.
rotasPrivacidade.get('/eu/exportacao', ...exigir('admin', 'rh', 'gestor', 'colaborador'), async (req, res) => {
  const a = req.ator!;
  exigirMfaRecente(a);
  if (!a.pessoaId) throw naoEncontrado();
  const pessoaId = a.pessoaId;
  const dados = await comEscopo(a, async (tx) => {
    await auditar(tx, {
      organizacaoId: a.organizacaoId, atorId: a.usuarioId, acao: 'exportar_dados', tabela: 'rh_pessoas',
      registroId: pessoaId, pessoaId, ip: a.ip, dispositivo: a.dispositivo,
    });
    const p = await tx.rh_pessoas.findUniqueOrThrow({ where: { id: pessoaId } });
    const vinculos = await tx.rh_vinculos.findMany({
      where: { pessoa_id: pessoaId, situacao: { not: 'pre_admissao' } }, orderBy: { inicio: 'asc' },
    });
    const ids = vinculos.map((v) => v.id);
    const salarios = await tx.rh_salarios.findMany({ where: { vinculo_id: { in: ids } }, orderBy: { vigencia_inicio: 'asc' } });
    return {
      pessoa: {
        nome: p.nome, cpf: p.cpf, nascimento: p.nascimento, emailContato: p.email_contato, telefone: p.telefone,
        endereco: p.endereco, identificadorGlobal: p.identificador_global,
      },
      vinculos: vinculos.map(({ organizacao_id, gestor_pessoa_id, ...v }) => v),
      movimentacoes: (await tx.rh_historico.findMany({ where: { vinculo_id: { in: ids } }, orderBy: { vigencia: 'asc' } }))
        // Ids de outras pessoas (autor, gestor) não são dado do titular.
        .map((m) => ({ vinculoId: m.vinculo_id, campo: m.campo, vigencia: m.vigencia, ...(m.campo === 'gestor' ? {} : { anterior: m.valor_anterior, novo: m.valor_novo }) })),
      alocacoes: (await tx.rh_alocacoes.findMany({ where: { vinculo_id: { in: ids } } })).map(({ organizacao_id, ...x }) => x),
      salarios: salarios.map((s) => ({ vinculoId: s.vinculo_id, vigenciaInicio: s.vigencia_inicio, valor: decifrar(s.valor_cifrado, chaves.LIDA_DADOS_KEY) })),
    };
  });
  res.attachment('meus-dados.json').json(dados);
});
