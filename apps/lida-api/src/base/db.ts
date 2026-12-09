// Única porta para o banco. Toda operação roda numa transação com o escopo gravado só nela
// (set_config(..., true)), então a conexão volta limpa para o pool. ADR-002 §3.
// O PrismaClient não é exportado: não há como consultar sem passar por aqui.
import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export type Tx = Prisma.TransactionClient;
export type Escopo = { organizacaoId?: string; usuarioId?: string };

export function comEscopo<T>(escopo: Escopo, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`select set_config('app.organizacao_id', ${escopo.organizacaoId ?? ''}, true),
                                set_config('app.usuario_id', ${escopo.usuarioId ?? ''}, true)`;
    return fn(tx);
  });
}

export const desconectar = () => prisma.$disconnect();
