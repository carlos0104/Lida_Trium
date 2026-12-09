import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { chaves } from './env.ts';

const chaveAes = (segredo: string) => createHash('sha256').update(segredo).digest();

// AES-256-GCM. O "v1" é a versão da chave, para poder rotacionar.
export function cifrar(texto: string, segredo = chaves.AUTH_SECRETS_KEY) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', chaveAes(segredo), iv);
  const dados = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), dados.toString('base64')].join(':');
}

export function decifrar(cifrado: string, segredo = chaves.AUTH_SECRETS_KEY) {
  const [versao, iv, tag, dados] = cifrado.split(':');
  if (versao !== 'v1') throw new Error('Versão de chave desconhecida.');
  const d = createDecipheriv('aes-256-gcm', chaveAes(segredo), Buffer.from(iv, 'base64'), { authTagLength: 16 });
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(dados, 'base64')), d.final()]).toString('utf8');
}

export const hmac = (prefixo: 'cpf' | 'codigo' | 'rl', valor: string) =>
  createHmac('sha256', chaves.AUTH_HMAC_KEY).update(`${prefixo}:${valor}`).digest('hex');
export const sha256 = (valor: string) => createHash('sha256').update(valor).digest('hex');
