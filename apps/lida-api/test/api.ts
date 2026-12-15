// Cliente da API para os testes e atalhos de credencial.
import request from 'supertest';
import { criarApp } from '../src/app.ts';
import { hmac } from '../src/base/cripto.ts';
import { cifrar } from '../src/base/cripto.ts';
import { processarFila } from '../src/base/fila.ts';
import { gerarHash } from '../src/base/senha.ts';
import { codigoDoPasso, novoSegredo, passoAtual } from '../src/base/totp.ts';
import { definirCanal } from '../src/conectores/canal-codigo/contrato.ts';
import { caixa, canalFalso } from '../src/conectores/canal-codigo/falso.ts';
import * as a from './ajuda.ts';

definirCanal(canalFalso);
export const app = criarApp();
export const SENHA = 'senha-ficticia-1234';
export const zerarLimites = () => a.poolDono.query('delete from sis_limites_requisicao');
export const email = () => `u${Math.random().toString(36).slice(2, 10)}@exemplo.test`;

export function cliente() {
  const c = request.agent(app);
  const csrf = (t: request.Test) => t.set('x-requested-with', 'lida-web');
  return {
    get: (url: string) => c.get(url),
    post: (url: string, corpo: object = {}) => csrf(c.post(url)).send(corpo),
    patch: (url: string, corpo: object = {}) => csrf(c.patch(url)).send(corpo),
    delete: (url: string) => csrf(c.delete(url)),
  };
}

export async function credencialPortal(usuario: string, { totp = true } = {}) {
  const segredo = novoSegredo();
  await a.dono({ usuario },
    'insert into sis_credenciais (usuario_id, senha_hash, totp_segredo_cifrado, totp_ativo_em) values ($1, $2, $3, $4)',
    [usuario, await gerarHash(SENHA), totp ? cifrar(segredo) : null, totp ? new Date() : null]);
  return segredo;
}

export async function credencialColaborador(usuario: string, cpf: string, destino: string | null) {
  await a.dono({ usuario }, 'insert into sis_credenciais (usuario_id, cpf_hmac, destino_codigo) values ($1, $2, $3)', [usuario, hmac('cpf', cpf), destino]);
}

// Portal já com 2FA: cria filiação, credencial e entra.
export async function entrarPortal(org: string, papel: 'admin' | 'rh' | 'gestor') {
  const endereco = email();
  const u = await a.criarUsuario(org, papel, endereco);
  const segredo = await credencialPortal(u.usuario);
  const c = cliente();
  await zerarLimites();
  await c.post('/api/auth/login', { email: endereco, senha: SENHA }).expect(200);
  await c.post('/api/auth/mfa/verificar', { codigo: codigoDoPasso(segredo, passoAtual()) }).expect(200);
  return { c, email: endereco, segredo, ...u };
}

export async function ultimaMensagem(destino: string) {
  await processarFila();
  return caixa.filter((m) => m.destino === destino).at(-1);
}

export async function entrarColaborador(cpf: string, destino: string) {
  const c = cliente();
  await zerarLimites();
  await c.post('/api/auth/codigo', { cpf }).expect(202);
  const m = await ultimaMensagem(destino);
  await c.post('/api/auth/codigo/entrar', { cpf, codigo: m!.segredo }).expect(200);
  return c;
}
