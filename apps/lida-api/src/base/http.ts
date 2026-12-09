import type { ErrorRequestHandler, Request, RequestHandler } from 'express';
import { ZodError } from 'zod';

export class ErroHttp extends Error {
  constructor(public status: number, public codigo: string, public detalhe?: unknown) {
    super(codigo);
  }
}
// Fora do escopo e inexistente respondem exatamente igual (R15).
export const naoEncontrado = () => new ErroHttp(404, 'NAO_ENCONTRADO');

export const origem = (req: Request) => ({ ip: req.ip ?? null, dispositivo: (req.get('user-agent') ?? '').slice(0, 200) || null });

export const exigirCsrf: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.get('x-requested-with') === 'lida-web') return next();
  next(new ErroHttp(403, 'CSRF'));
};

// Nunca devolve a entrada, o erro do zod nem o meta do Prisma, e o log leva só o tipo do erro (R14).
export const tratarErros: ErrorRequestHandler = (erro, _req, res, _next) => {
  if (erro instanceof ErroHttp) return void res.status(erro.status).json({ erro: erro.codigo, ...(erro.detalhe ? { detalhe: erro.detalhe } : {}) });
  if (erro instanceof ZodError || erro?.type === 'entity.parse.failed') return void res.status(400).json({ erro: 'DADOS_INVALIDOS' });
  if (erro?.code === 'P2002') return void res.status(409).json({ erro: 'JA_EXISTE' });
  console.error('erro interno', erro?.name, erro?.code ?? '');
  res.status(500).json({ erro: 'ERRO_INTERNO' });
};
