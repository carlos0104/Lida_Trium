// Funções SECURITY DEFINER que passam a ser do lida_auth (ADR-002 §3; revisão 1, seção 6).
// O lida_dono não consegue fazer essa troca sem ser membro do lida_auth (provado na OT-002), e
// filiação é proibida. Por isso quem troca o dono é o administrador do cluster, só nesta lista.

// Lista fixa, com schema e tipos: 'public.nome(text, uuid)'. Vazia até a migração criar a primeira função.
// Toda inclusão entra no mesmo commit da migração que cria a função e passa pela revisão da trilha E.
export const FUNCOES_AUTH = [];

// c: conexão do administrador no banco alvo. Tudo ou nada. Função que ainda não existe é só avisada.
export async function passarDonoParaAuth(c, lista = FUNCOES_AUTH) {
  const resultado = [];
  await c.query('begin');
  try {
    // Sessão de superusuário: nada do schema public no caminho, e os nomes saem sempre qualificados.
    await c.query('set local search_path = pg_catalog');
    for (const assinatura of lista) {
      if (!assinatura.startsWith('public.')) throw new Error(`${assinatura}: só funções do schema public.`);
      const { rows } = await c.query(
        `select p.oid::regprocedure::text as nome, p.prosecdef, p.prokind, pg_get_userbyid(p.proowner) as dono
           from pg_proc p where p.oid = to_regprocedure($1)`,
        [assinatura],
      );
      const f = rows[0];
      if (!f) { resultado.push(`${assinatura}: ainda não existe`); continue; }
      if (f.prokind !== 'f') throw new Error(`${assinatura}: só função; procedure não entra na lista.`);
      if (!f.prosecdef) throw new Error(`${assinatura}: não é SECURITY DEFINER.`);
      if (f.dono === 'lida_auth') { resultado.push(`${assinatura}: já é do lida_auth`); continue; }
      if (f.dono !== 'lida_dono') throw new Error(`${assinatura}: dono inesperado (${f.dono}).`);
      await c.query(`ALTER FUNCTION ${f.nome} OWNER TO lida_auth`);
      resultado.push(`${assinatura}: dono passou de lida_dono para lida_auth`);
    }
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  }
  return resultado;
}
