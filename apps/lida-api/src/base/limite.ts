// Janela fixa no Postgres, numa instrução só, com o relógio do banco. Se o banco falhar, a rota falha (failClosed).
import { hmac } from './cripto.ts';
import { comEscopo } from './db.ts';
import { ErroHttp } from './http.ts';

export async function limitar(nome: string, identidade: string, maximo: number, segundos: number) {
  const chave = hmac('rl', `${nome}:${identidade}`);
  const linhas = await comEscopo({}, (tx) => tx.$queryRaw<{ contagem: number }[]>`
    insert into sis_limites_requisicao as l (chave, janela_inicio, contagem) values (${chave}, now(), 1)
    on conflict (chave) do update set
      contagem = case when l.janela_inicio < now() - make_interval(secs => ${segundos}) then 1 else l.contagem + 1 end,
      janela_inicio = case when l.janela_inicio < now() - make_interval(secs => ${segundos}) then now() else l.janela_inicio end
    returning contagem`);
  if (linhas[0].contagem > maximo) throw new ErroHttp(429, 'MUITAS_TENTATIVAS');
}
