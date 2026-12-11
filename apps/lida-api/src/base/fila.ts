import { canalAtual, type Mensagem } from '../conectores/canal-codigo/contrato.ts';
import { decifrar } from './cripto.ts';
import { comEscopo } from './db.ts';

// Sem canal configurado (não há fornecedor escolhido), os itens ficam na fila.
export async function processarFila() {
  const canal = canalAtual();
  if (!canal) return;
  const itens = await comEscopo({}, (tx) => tx.$queryRaw<{ id: string; destino: string; tipo: Mensagem['tipo']; secret_enc: string | null }[]>`
    select * from sis_fila_pegar()`);
  for (const item of itens) {
    let enviado = true;
    try {
      await canal.enviar(item.destino, { tipo: item.tipo, segredo: item.secret_enc ? decifrar(item.secret_enc) : '' });
    } catch {
      enviado = false;
    }
    await comEscopo({}, (tx) => tx.$executeRaw`select sis_fila_concluir(${item.id}::uuid, ${enviado})`);
  }
}
