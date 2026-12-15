import type { Tx } from './db.ts';

export type Registro = {
  organizacaoId?: string | null;
  atorId?: string | null;
  acao: string;
  tabela?: string;
  registroId?: string;
  pessoaId?: string;
  campos?: string[]; // nomes dos campos, nunca os valores
  ip?: string | null;
  dispositivo?: string | null;
};

// Insert sem RETURNING (quem grava nem sempre pode ler). Se falhar, a transação inteira falha:
// o dado sensível não sai sem o registro (auditStrict).
export async function auditar(tx: Tx, r: Registro) {
  await tx.$executeRaw`
    insert into sis_auditoria (organizacao_id, ator_id, acao, tabela, registro_id, pessoa_id, campos, ip, dispositivo)
    values (${r.organizacaoId ?? null}::uuid, ${r.atorId ?? null}::uuid, ${r.acao}, ${r.tabela ?? null},
            ${r.registroId ?? null}::uuid, ${r.pessoaId ?? null}::uuid, ${r.campos ?? []}::text[], ${r.ip ?? null}, ${r.dispositivo ?? null})`;
}
