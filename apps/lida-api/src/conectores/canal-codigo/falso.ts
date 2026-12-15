// Caixa em memória, só em teste (R2). Nunca registra o código nem o destino em log (R5).
import type { CanalCodigo, Mensagem } from './contrato.ts';

if (process.env.NODE_ENV !== 'test') throw new Error('O canal falso só existe em teste.');

export const caixa: (Mensagem & { destino: string })[] = [];
export const canalFalso: CanalCodigo = {
  async enviar(destino, mensagem) {
    caixa.push({ destino, ...mensagem });
  },
};
