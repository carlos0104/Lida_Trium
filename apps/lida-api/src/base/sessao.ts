import { randomUUID } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { sha256 } from './cripto.ts';
import { comEscopo, type Tx } from './db.ts';
import { chaves } from './env.ts';
import { ErroHttp, origem } from './http.ts';

// Prazos absolutos por tipo (DEC-034).
export const DURACAO_SEGUNDOS = { portal: 8 * 3600, colaborador: 30 * 86400 } as const;
const ACESSO_SEGUNDOS = 15 * 60;

export type TipoSessao = keyof typeof DURACAO_SEGUNDOS;
export type Papel = 'admin' | 'rh' | 'gestor' | 'colaborador';
export type Ator = {
  usuarioId: string;
  organizacaoId: string;
  sessaoId: string;
  tipo: TipoSessao;
  papel: Papel; // sessão de colaborador age como colaborador, mesmo que o usuário também seja RH
  membroId: string;
  pessoaId: string | null;
  mfaEm: Date | null;
  ip: string | null;
  dispositivo: string | null;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { ator?: Ator }
  }
}

type Conteudo = { sub: string; sid: string; org: string };
const assinar = (c: Conteudo, segredo: string, segundos: number) =>
  jwt.sign({ ...c, jti: randomUUID() }, segredo, { algorithm: 'HS256', expiresIn: segundos });
const abrir = (token: string, segredo: string): Conteudo | null => {
  try {
    return jwt.verify(token, segredo, { algorithms: ['HS256'] }) as unknown as Conteudo;
  } catch {
    return null;
  }
};

const cookie = (path: string) => ({ httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path });

function gravarCookies(res: Response, c: Conteudo, refresh: string, segundosRestantes: number) {
  res.cookie('lida_at', assinar(c, chaves.JWT_SECRET, ACESSO_SEGUNDOS), { ...cookie('/'), maxAge: ACESSO_SEGUNDOS * 1000 });
  res.cookie('lida_rt', refresh, { ...cookie('/api/auth'), maxAge: segundosRestantes * 1000 });
}

export async function criarSessao(tx: Tx, req: Request, res: Response, dados: { usuarioId: string; organizacaoId: string; tipo: TipoSessao }) {
  const segundos = DURACAO_SEGUNDOS[dados.tipo];
  const c = { sub: dados.usuarioId, sid: randomUUID(), org: dados.organizacaoId };
  const refresh = assinar(c, chaves.JWT_REFRESH_SECRET, segundos);
  const { ip, dispositivo } = origem(req);
  await tx.$executeRaw`
    insert into sis_sessoes (id, usuario_id, organizacao_id, tipo, refresh_hash, expira_absoluto_em, ip, dispositivo)
    values (${c.sid}::uuid, ${c.sub}::uuid, ${c.org}::uuid, ${dados.tipo}, ${sha256(refresh)},
            now() + make_interval(secs => ${segundos}), ${ip}, ${dispositivo})`;
  gravarCookies(res, c, refresh, segundos);
}

const revogarTudo = (tx: Tx, usuarioId: string) =>
  tx.$executeRaw`update sis_sessoes set revogada_em = now() where usuario_id = ${usuarioId}::uuid and revogada_em is null`;

// Troca o refresh a cada uso, sem estender o prazo absoluto. Token antigo de volta derruba tudo.
export async function renovarSessao(req: Request, res: Response) {
  const antigo = req.cookies?.lida_rt ?? '';
  const c = abrir(antigo, chaves.JWT_REFRESH_SECRET);
  if (!c) throw new ErroHttp(401, 'NAO_AUTENTICADO');
  const escopo = { organizacaoId: c.org, usuarioId: c.sub };
  const restante = await comEscopo(escopo, async (tx) => {
    const s = await tx.sis_sessoes.findUnique({ where: { id: c.sid } });
    if (!s || s.expira_absoluto_em <= new Date()) return null;
    const segundos = Math.floor((s.expira_absoluto_em.getTime() - Date.now()) / 1000);
    const novo = assinar({ sub: c.sub, sid: c.sid, org: c.org }, chaves.JWT_REFRESH_SECRET, segundos);
    const trocou = await tx.$executeRaw`
      update sis_sessoes set refresh_hash = ${sha256(novo)}
       where id = ${c.sid}::uuid and refresh_hash = ${sha256(antigo)} and revogada_em is null and expira_absoluto_em > now()`;
    if (!trocou) {
      await revogarTudo(tx, c.sub);
      return null;
    }
    return { novo, segundos };
  });
  if (!restante) throw new ErroHttp(401, 'NAO_AUTENTICADO');
  gravarCookies(res, { sub: c.sub, sid: c.sid, org: c.org }, restante.novo, restante.segundos);
}

export async function encerrarSessao(ator: Ator, res: Response) {
  await comEscopo(ator, (tx) => tx.$executeRaw`update sis_sessoes set revogada_em = now() where id = ${ator.sessaoId}::uuid`);
  res.clearCookie('lida_at', cookie('/'));
  res.clearCookie('lida_rt', cookie('/api/auth'));
}

// Vínculo que dá acesso de colaborador: já não vale no dia do desligamento (DEC-062). Pré-admissão não entra.
// "Hoje" é sis_hoje(), no fuso America/Sao_Paulo.
export async function pessoaComAcesso(tx: Tx, usuarioId: string) {
  const r = await tx.$queryRaw<{ id: string }[]>`
    select p.id from rh_pessoas p
     where p.usuario_id = ${usuarioId}::uuid and exists (
       select 1 from rh_vinculos v where v.pessoa_id = p.id and v.situacao <> 'pre_admissao'
          and ((v.fim is null and v.situacao <> 'desligado') or v.fim > sis_hoje()))`;
  return r[0]?.id ?? null;
}

// Portal: a conta precisa de pessoa ligada (DEC-058). Quem foi desligado e não tem outro vínculo em vigor
// não entra, qualquer que seja o papel (DEC-062). Pessoa sem desligamento nenhum entra.
export async function pessoaDoPortal(tx: Tx, usuarioId: string) {
  const r = await tx.$queryRaw<{ id: string }[]>`
    select p.id from rh_pessoas p
     where p.usuario_id = ${usuarioId}::uuid and (
       exists (select 1 from rh_vinculos v where v.pessoa_id = p.id and v.situacao <> 'pre_admissao'
                  and ((v.fim is null and v.situacao <> 'desligado') or v.fim > sis_hoje()))
       or not exists (select 1 from rh_vinculos v where v.pessoa_id = p.id
                  and (v.fim <= sis_hoje() or (v.fim is null and v.situacao = 'desligado'))))`;
  return r[0]?.id ?? null;
}

// Usuário, sessão, filiação e vínculo são relidos do banco a cada requisição.
export const autenticar: RequestHandler = async (req, _res, next) => {
  const c = abrir(req.cookies?.lida_at ?? '', chaves.JWT_SECRET);
  if (!c) throw new ErroHttp(401, 'NAO_AUTENTICADO');
  const ator = await comEscopo({ organizacaoId: c.org, usuarioId: c.sub }, async (tx) => {
    const s = await tx.sis_sessoes.findUnique({ where: { id: c.sid } });
    if (!s || s.revogada_em || s.expira_absoluto_em <= new Date() || s.organizacao_id !== c.org) return null;
    const m = await tx.sis_membros.findFirst({ where: { organizacao_id: c.org, usuario_id: c.sub } });
    if (!m) return null;
    const tipo = s.tipo as TipoSessao;
    const pessoaId = tipo === 'colaborador' ? await pessoaComAcesso(tx, c.sub)
      : m.ativo && m.papel !== 'colaborador' ? await pessoaDoPortal(tx, c.sub) : null;
    if (!pessoaId) {
      // Sessão aberta cai de vez: não volta a valer numa recontratação.
      await tx.$executeRaw`update sis_sessoes set revogada_em = now() where id = ${s.id}::uuid`;
      return null;
    }
    return {
      usuarioId: c.sub, organizacaoId: c.org, sessaoId: s.id, tipo, membroId: m.id, pessoaId, mfaEm: s.mfa_em,
      papel: (tipo === 'colaborador' ? 'colaborador' : m.papel) as Papel, ...origem(req),
    };
  });
  if (!ator) throw new ErroHttp(401, 'NAO_AUTENTICADO');
  req.ator = ator;
  next();
};

// Portão de toda rota de negócio: papel certo e, no portal, 2FA já conferido.
export const exigir = (...papeis: Papel[]): RequestHandler[] => [
  autenticar,
  (req, _res, next) => {
    const a = req.ator!;
    if (a.tipo === 'portal' && !a.mfaEm) throw new ErroHttp(428, 'MFA_PENDENTE');
    if (!papeis.includes(a.papel)) throw new ErroHttp(403, 'SEM_PERMISSAO');
    next();
  },
];
