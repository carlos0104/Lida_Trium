// Uma regra só para listagem, rota :id, exportação e contagem (ADR-002 §3; revisão 1, seção 4).
//  RH: vínculos das empresas do seu escopo. Gestor: só vínculos vigentes de que é o gestor (a obra não conta).
//  Colaborador: os próprios, menos o que está em pré-admissão (DEC-063). Administrador sem papel de RH não vê pessoas (P8, caminho mais restritivo).
import type { Prisma } from '@prisma/client';
import type { Tx } from '../base/db.ts';
import { ErroHttp, naoEncontrado } from '../base/http.ts';
import type { Ator, Papel } from '../base/sessao.ts';

export const hoje = async (tx: Tx) => new Date((await tx.$queryRaw<{ h: string }[]>`select sis_hoje()::text as h`)[0].h);

export async function empresasDoRh(tx: Tx, ator: Ator) {
  if (ator.papel !== 'rh') return [];
  return (await tx.sis_membro_empresas.findMany({ where: { membro_id: ator.membroId } })).map((e) => e.empresa_id);
}

const NENHUM: Prisma.rh_vinculosWhereInput = { id: { in: [] } };

export async function filtroVinculos(tx: Tx, ator: Ator): Promise<Prisma.rh_vinculosWhereInput> {
  if (ator.papel === 'rh') return { empresa_id: { in: await empresasDoRh(tx, ator) } };
  if (!ator.pessoaId) return NENHUM;
  if (ator.papel === 'colaborador') return { pessoa_id: ator.pessoaId, situacao: { not: 'pre_admissao' } };
  if (ator.papel === 'gestor') {
    return {
      gestor_pessoa_id: ator.pessoaId,
      situacao: { not: 'pre_admissao' },
      OR: [{ fim: null, situacao: { not: 'desligado' } }, { fim: { gt: await hoje(tx) } }],
    };
  }
  return NENHUM;
}

export async function vinculoVisivel(tx: Tx, ator: Ator, id: string) {
  const v = await tx.rh_vinculos.findFirst({ where: { AND: [{ id }, await filtroVinculos(tx, ator)] } });
  if (!v) throw naoEncontrado();
  return v;
}

export async function pessoaVisivel(tx: Tx, ator: Ator, id: string) {
  const vinculos = await tx.rh_vinculos.findMany({
    where: { AND: [{ pessoa_id: id }, await filtroVinculos(tx, ator)] },
    orderBy: { inicio: 'asc' },
  });
  if (!vinculos.length) throw naoEncontrado();
  const pessoa = await tx.rh_pessoas.findUniqueOrThrow({ where: { id } });
  return { pessoa, vinculos };
}

// Sempre depois da visibilidade: quem não vê recebe 404; quem vê e não pode, 403.
export function exigirPapel(ator: Ator, ...papeis: Papel[]) {
  if (!papeis.includes(ator.papel)) throw new ErroHttp(403, 'SEM_PERMISSAO');
}
