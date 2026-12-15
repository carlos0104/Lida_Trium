import cookieParser from 'cookie-parser';
import express from 'express';
import { rotasAuth } from './base/auth-rotas.ts';
import { exigirCsrf, naoEncontrado, tratarErros } from './base/http.ts';
import { rotasCadastros } from './modulos/cadastros.ts';
import { rotasPessoas } from './modulos/pessoas.ts';
import { rotasPrivacidade } from './modulos/privacidade.ts';

export function criarApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }), cookieParser(), exigirCsrf);
  app.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api/auth', rotasAuth);
  app.use('/api', rotasCadastros, rotasPessoas, rotasPrivacidade);
  app.use(() => { throw naoEncontrado(); });
  app.use(tratarErros);
  return app;
}
