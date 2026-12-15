import { z } from 'zod';
import { naoEncontrado } from '../base/http.ts';

const digito = (base: string, pesos: number[]) => {
  const resto = pesos.reduce((s, p, i) => s + p * Number(base[i]), 0) % 11;
  return resto < 2 ? 0 : 11 - resto;
};
const valido = (v: string, tamanho: number, p1: number[], p2: number[]) =>
  v.length === tamanho && /^\d+$/.test(v) && !/^(\d)\1+$/.test(v)
  && digito(v, p1) === Number(v[tamanho - 2]) && digito(v, p2) === Number(v[tamanho - 1]);

export const cpfZ = z.string().refine((v) => valido(v, 11, [10, 9, 8, 7, 6, 5, 4, 3, 2], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]), 'CPF');
export const cnpjZ = z.string().refine((v) => valido(v, 14, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]), 'CNPJ');
export const dataZ = z.iso.date().transform((d) => new Date(d));
export const texto = z.string().trim().min(1).max(500);

// Id malformado responde como id inexistente.
export function idDaRota(valor: unknown) {
  const r = z.uuid().safeParse(valor);
  if (!r.success) throw naoEncontrado();
  return r.data;
}
