// P10 (provisório): bcrypt custo 12, num lugar só. Mudou o custo, o login regrava o hash.
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

export const custoSenha = 12;
export const gerarHash = (senha: string) => bcrypt.hash(senha, custoSenha);
export const hashFicticio = bcrypt.hashSync(randomBytes(16).toString('hex'), custoSenha);
