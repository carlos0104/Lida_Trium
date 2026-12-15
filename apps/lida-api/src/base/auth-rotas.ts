import { randomBytes, randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { auditar } from './auditoria.ts';
import { cifrar, decifrar, hmac, sha256 } from './cripto.ts';
import { comEscopo } from './db.ts';
import { ErroHttp, origem } from './http.ts';
import { limitar } from './limite.ts';
import { custoSenha, hashFicticio } from './senha.ts';
import { autenticar, criarSessao, encerrarSessao, exigir, pessoaComAcesso, pessoaDoPortal, renovarSessao } from './sessao.ts';
import { novoSegredo, passoDoCodigo } from './totp.ts';

export const rotasAuth = Router();

const credencial = () => new ErroHttp(401, 'CREDENCIAL_INVALIDA');
const cpfZ = z.string().regex(/^\d{11}$/);
const codigoZ = z.string().regex(/^\d{6}$/);

// ===== Portal: e-mail + senha + TOTP =====
rotasAuth.post('/login', async (req, res) => {
  const { email, senha } = z.object({ email: z.email().max(200), senha: z.string().min(1).max(200) }).parse(req.body);
  await limitar('login-ip', req.ip ?? '', 10, 60);
  await limitar('login-email', email.toLowerCase(), 10, 900);

  const [achado] = await comEscopo({}, (tx) => tx.$queryRaw<{ usuario_id: string; senha_hash: string | null }[]>`
    select * from sis_usuario_por_email(${email})`);
  // Compara sempre, exista ou não a conta, para o tempo não revelar quem existe.
  const confere = await bcrypt.compare(senha, achado?.senha_hash ?? hashFicticio);
  if (!achado) throw credencial();

  const filiacao = await comEscopo({ usuarioId: achado.usuario_id }, (tx) =>
    tx.sis_membros.findFirst({
      where: { usuario_id: achado.usuario_id, ativo: true, papel: { in: ['admin', 'rh', 'gestor'] } },
      orderBy: { criado_em: 'asc' },
    }));
  const escopo = { organizacaoId: filiacao?.organizacao_id ?? '', usuarioId: achado.usuario_id };
  if (!confere || !filiacao || !(await comEscopo(escopo, (tx) => pessoaDoPortal(tx, achado.usuario_id)))) {
    await comEscopo({}, (tx) => auditar(tx, { acao: 'login_falhou', ...origem(req) }));
    throw credencial();
  }

  const totp = await comEscopo(escopo, async (tx) => {
    const c = await tx.sis_credenciais.findUnique({ where: { usuario_id: achado.usuario_id } });
    if (c?.senha_hash && bcrypt.getRounds(c.senha_hash) !== custoSenha) {
      const novo = await bcrypt.hash(senha, custoSenha);
      await tx.$executeRaw`update sis_credenciais set senha_hash = ${novo} where usuario_id = ${achado.usuario_id}::uuid`;
    }
    await criarSessao(tx, req, res, { ...escopo, tipo: 'portal' });
    await auditar(tx, { organizacaoId: escopo.organizacaoId, atorId: escopo.usuarioId, acao: 'login', ...origem(req) });
    return Boolean(c?.totp_ativo_em);
  });
  res.json({ mfa: totp ? 'verificar' : 'cadastrar' });
});

const soPortal = (tipo: string) => {
  if (tipo !== 'portal') throw new ErroHttp(403, 'SEM_PERMISSAO');
};

// R8: o cadastro do 2FA exige o link enviado ao e-mail.
rotasAuth.post('/mfa/link', autenticar, async (req, res) => {
  const a = req.ator!;
  soPortal(a.tipo);
  await limitar('mfa-link', a.usuarioId, 3, 3600);
  const token = randomBytes(32).toString('base64url');
  await comEscopo(a, (tx) => tx.$executeRaw`select sis_criar_confirmacao_2fa(${sha256(token)}, ${cifrar(token)})`);
  res.status(202).json({});
});

const linkInvalido = () => new ErroHttp(403, 'LINK_INVALIDO');

rotasAuth.post('/mfa/iniciar', autenticar, async (req, res) => {
  const a = req.ator!;
  soPortal(a.tipo);
  const { token } = z.object({ token: z.string().max(100) }).parse(req.body);
  const segredo = novoSegredo();
  await comEscopo(a, async (tx) => {
    const c = await tx.sis_credenciais.findUnique({ where: { usuario_id: a.usuarioId } });
    if (c?.totp_ativo_em) throw new ErroHttp(409, 'MFA_JA_ATIVO');
    const [{ ok }] = await tx.$queryRaw<{ ok: boolean }[]>`select sis_usar_confirmacao_2fa(${sha256(token)}, false) as ok`;
    if (!ok) throw linkInvalido();
    await tx.$executeRaw`update sis_credenciais set totp_segredo_cifrado = ${cifrar(segredo)} where usuario_id = ${a.usuarioId}::uuid`;
  });
  res.json({ segredo });
});

rotasAuth.post('/mfa/ativar', autenticar, async (req, res) => {
  const a = req.ator!;
  soPortal(a.tipo);
  const { token, codigo } = z.object({ token: z.string().max(100), codigo: codigoZ }).parse(req.body);
  await limitar('mfa', a.usuarioId, 5, 900);
  // 10 códigos de 80 bits, só o hash no banco.
  const recuperacao = Array.from({ length: 10 }, () => randomBytes(10).toString('hex'));
  await comEscopo(a, async (tx) => {
    const c = await tx.sis_credenciais.findUnique({ where: { usuario_id: a.usuarioId } });
    if (c?.totp_ativo_em || !c?.totp_segredo_cifrado) throw linkInvalido();
    const passo = passoDoCodigo(decifrar(c.totp_segredo_cifrado), codigo);
    if (passo === null) throw credencial();
    const [{ ok }] = await tx.$queryRaw<{ ok: boolean }[]>`select sis_usar_confirmacao_2fa(${sha256(token)}, true) as ok`;
    if (!ok) throw linkInvalido();
    await tx.$executeRaw`update sis_credenciais set totp_ativo_em = now(), totp_ultimo_passo = ${passo} where usuario_id = ${a.usuarioId}::uuid`;
    for (const r of recuperacao) {
      await tx.sis_codigos_recuperacao_2fa.create({ data: { usuario_id: a.usuarioId, codigo_hash: sha256(r) } });
    }
    await tx.$executeRaw`update sis_sessoes set mfa_em = now() where id = ${a.sessaoId}::uuid`;
    await auditar(tx, { organizacaoId: a.organizacaoId, atorId: a.usuarioId, acao: 'mfa_cadastrado', ip: a.ip, dispositivo: a.dispositivo });
  });
  res.json({ codigosRecuperacao: recuperacao });
});

rotasAuth.post('/mfa/verificar', autenticar, async (req, res) => {
  const a = req.ator!;
  soPortal(a.tipo);
  const dados = z.union([z.object({ codigo: codigoZ }), z.object({ codigoRecuperacao: z.string().regex(/^[0-9a-f]{20}$/) })]).parse(req.body);
  await limitar('mfa-ip', req.ip ?? '', 20, 900);
  await limitar('mfa', a.usuarioId, 5, 900);
  const ok = await comEscopo(a, async (tx) => {
    const c = await tx.sis_credenciais.findUnique({ where: { usuario_id: a.usuarioId } });
    if (!c?.totp_ativo_em || !c.totp_segredo_cifrado) return false;
    let usados: number;
    if ('codigo' in dados) {
      const passo = passoDoCodigo(decifrar(c.totp_segredo_cifrado), dados.codigo);
      // Condicional: o mesmo código (passo) não vale duas vezes.
      usados = passo === null ? 0 : await tx.$executeRaw`
        update sis_credenciais set totp_ultimo_passo = ${passo} where usuario_id = ${a.usuarioId}::uuid and totp_ultimo_passo < ${passo}`;
    } else {
      usados = await tx.$executeRaw`
        update sis_codigos_recuperacao_2fa set usado_em = now()
         where usuario_id = ${a.usuarioId}::uuid and codigo_hash = ${sha256(dados.codigoRecuperacao)} and usado_em is null`;
      if (usados) await auditar(tx, { organizacaoId: a.organizacaoId, atorId: a.usuarioId, acao: 'mfa_recuperacao_usada', ip: a.ip, dispositivo: a.dispositivo });
    }
    if (usados) await tx.$executeRaw`update sis_sessoes set mfa_em = now() where id = ${a.sessaoId}::uuid`;
    return usados > 0;
  });
  if (!ok) throw credencial();
  res.json({});
});

// ===== Colaborador: CPF + código =====
rotasAuth.post('/codigo', async (req, res) => {
  const { cpf } = z.object({ cpf: cpfZ }).parse(req.body);
  await limitar('codigo-ip', req.ip ?? '', 20, 3600);
  await limitar('codigo-cpf', cpf, 3, 900);
  const codigo = String(randomInt(1_000_000)).padStart(6, '0');
  await comEscopo({}, async (tx) => {
    await tx.$executeRaw`select sis_emitir_codigo(${hmac('cpf', cpf)}, ${hmac('codigo', codigo)}, ${cifrar(codigo)})`;
    await auditar(tx, { acao: 'codigo_enviado', ...origem(req) });
  });
  res.status(202).json({}); // igual para qualquer CPF
});

rotasAuth.post('/codigo/entrar', async (req, res) => {
  const { cpf, codigo } = z.object({ cpf: cpfZ, codigo: codigoZ }).parse(req.body);
  await limitar('entrar-ip', req.ip ?? '', 30, 3600);
  await limitar('entrar-cpf', cpf, 10, 3600);
  const [{ usuario }] = await comEscopo({}, (tx) => tx.$queryRaw<{ usuario: string | null }[]>`
    select sis_conferir_codigo(${hmac('cpf', cpf)}, ${hmac('codigo', codigo)}) as usuario`);

  let entrou = false;
  if (usuario) {
    const filiacoes = await comEscopo({ usuarioId: usuario }, (tx) =>
      tx.sis_membros.findMany({ where: { usuario_id: usuario }, orderBy: { criado_em: 'asc' } }));
    for (const f of filiacoes) {
      const escopo = { organizacaoId: f.organizacao_id, usuarioId: usuario };
      entrou = await comEscopo(escopo, async (tx) => {
        if (!(await pessoaComAcesso(tx, usuario))) return false;
        await criarSessao(tx, req, res, { ...escopo, tipo: 'colaborador' });
        await auditar(tx, { organizacaoId: f.organizacao_id, atorId: usuario, acao: 'login', ...origem(req) });
        return true;
      });
      if (entrou) break;
    }
  }
  if (!entrou) {
    await comEscopo({}, (tx) => auditar(tx, { acao: 'codigo_falhou', ...origem(req) }));
    throw credencial();
  }
  res.json({});
});

rotasAuth.post('/renovar', async (req, res) => {
  await renovarSessao(req, res);
  res.json({});
});

rotasAuth.post('/sair', autenticar, async (req, res) => {
  const a = req.ator!;
  await comEscopo(a, (tx) => auditar(tx, { organizacaoId: a.organizacaoId, atorId: a.usuarioId, acao: 'logout', ip: a.ip, dispositivo: a.dispositivo }));
  await encerrarSessao(a, res);
  res.json({});
});

rotasAuth.get('/eu', ...exigir('admin', 'rh', 'gestor', 'colaborador'), (req, res) => {
  res.json({ papel: req.ator!.papel, tipo: req.ator!.tipo, pessoaId: req.ator!.pessoaId });
});
