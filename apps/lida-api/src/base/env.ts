// Chaves fora do banco, separadas, com pelo menos 32 bytes (ADR-002, R4; P15 provisório para os dados).
const NOMES = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'AUTH_SECRETS_KEY', 'AUTH_HMAC_KEY', 'LIDA_DADOS_KEY'] as const;
export type Chaves = Record<(typeof NOMES)[number], string>;

export function lerChaves(ambiente: Record<string, string | undefined>): Chaves {
  const chaves = {} as Chaves;
  for (const nome of NOMES) {
    const valor = ambiente[nome] ?? '';
    if (Buffer.byteLength(valor) < 32) throw new Error(`${nome} ausente ou com menos de 32 bytes.`);
    chaves[nome] = valor;
  }
  if (new Set(Object.values(chaves)).size !== NOMES.length) throw new Error('Chaves repetidas entre variáveis.');
  return chaves;
}

export const chaves = lerChaves(process.env);
export const emTeste = process.env.NODE_ENV === 'test';
