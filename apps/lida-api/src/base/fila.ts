import { canalAtual } from '../conectores/canal-codigo/contrato.ts';
import { decifrar } from './cripto.ts';
import { comEscopo } from './db.ts';

// Sem canal configurado (não há fornecedor escolhido), os itens ficam na fila.
export async function processarFila() {
  const canal = canalAtual();
  if (!canal) return;
  const itens = await comEscopo({}, (tx) => tx.$queryRaw<{ id: string; destino: string; tipo: 'codigo' | 'confirmacao_2fa'; secret_enc: string }[]>`
    select * from sis_fila_pegar()`);
  for (const item of itens) {
    let enviado = true;
    try {
      await canal.enviar(item.destino, { tipo: item.tipo, segredo: decifrar(item.secret_enc) });
    } catch {
      enviado = false;
    }
    await comEscopo({}, (tx) => tx.$executeRaw`select sis_fila_concluir(${item.id}::uuid, ${enviado})`);
  }
}
