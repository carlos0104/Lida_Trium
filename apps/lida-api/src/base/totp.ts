// TOTP (RFC 6238): SHA-1, 6 dígitos, 30 s, o padrão dos apps autenticadores.
import { createHmac, randomBytes } from 'node:crypto';

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function novoSegredo() {
  return Array.from(randomBytes(32), (b) => ALFABETO[b % 32]).join('');
}

function bytesDe(base32: string) {
  const bits = [...base32].map((c) => ALFABETO.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
}

export function codigoDoPasso(segredo: string, passo: number) {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(passo));
  const h = createHmac('sha1', bytesDe(segredo)).update(contador).digest();
  const inicio = h[h.length - 1] & 15;
  return String((h.readUInt32BE(inicio) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

export const passoAtual = () => Math.floor(Date.now() / 30_000);

// Devolve o passo que bateu (para recusar reuso) ou null. Aceita um passo de folga.
export function passoDoCodigo(segredo: string, codigo: string) {
  const agora = passoAtual();
  return [agora, agora - 1, agora + 1].find((p) => codigoDoPasso(segredo, p) === codigo) ?? null;
}
