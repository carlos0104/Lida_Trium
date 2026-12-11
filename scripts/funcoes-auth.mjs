// Funções SECURITY DEFINER que passam a ser do lida_auth (ADR-002 §3; revisão 1, seção 6).
// O lida_dono não consegue fazer essa troca sem ser membro do lida_auth (provado na OT-002), e
// filiação é proibida. Por isso quem troca o dono é o administrador do cluster, só nesta lista.

// Lista fixa: assinatura com schema + md5 do corpo e das opções, como revisados (A2).
// Mudou a função na migração: o hash muda aqui no mesmo commit e passa pela revisão da trilha E.
export const FUNCOES_AUTH = [
  { assinatura: 'public.rh_avisar_troca_contato()', md5: '30c8548f5ba5e93b953ec2a87680ee8d' },
  { assinatura: 'public.sis_conferir_codigo(text, text)', md5: '9d357f59cf4dfbc43e52bb1931f22cc2' },
  { assinatura: 'public.sis_criar_confirmacao_2fa(text, text)', md5: 'eb5fab9cfe2a6cb3188d95d5a48c4e31' },
  { assinatura: 'public.sis_emitir_codigo(text, text, text)', md5: 'cd944c1b4ea4f5c9c9038862712b8f62' },
  { assinatura: 'public.sis_fila_concluir(uuid, boolean)', md5: '1737e3f0402b2a2dc6b4da75a53a0544' },
  { assinatura: 'public.sis_fila_pegar()', md5: 'dec2e061749f1e877500af540428a884' },
  { assinatura: 'public.sis_usar_confirmacao_2fa(text, boolean)', md5: '69bc293c7aede246d1090722185ff5e0' },
  { assinatura: 'public.sis_usuario_por_email(text)', md5: '5ee6a43878c2b1c861a6233841644f27' },
  { assinatura: 'public.sis_vincular_acesso(text, text, text)', md5: '7210bfced233be4786085550e4b8923a' },
];

// Mesmo cálculo no passo do administrador e no db:check.
export const SQL_HASH = "md5(replace(p.prosrc, chr(13), '') || coalesce(p.proconfig::text, ''))";

// c: conexão do administrador no banco alvo. Tudo ou nada. Função que ainda não existe é só avisada.
export async function passarDonoParaAuth(c, lista = FUNCOES_AUTH) {
  const resultado = [];
  await c.query('begin');
  try {
    // Sessão de superusuário: nada do schema public no caminho, e os nomes saem sempre qualificados.
    await c.query('set local search_path = pg_catalog');
    for (const { assinatura, md5 } of lista) {
      if (!assinatura.startsWith('public.')) throw new Error(`${assinatura}: só funções do schema public.`);
      const { rows } = await c.query(
        `select p.oid::regprocedure::text as nome, p.prosecdef, p.prokind, pg_get_userbyid(p.proowner) as dono, ${SQL_HASH} as hash
           from pg_proc p where p.oid = to_regprocedure($1)`,
        [assinatura],
      );
      const f = rows[0];
      if (!f) { resultado.push(`${assinatura}: ainda não existe`); continue; }
      if (f.prokind !== 'f') throw new Error(`${assinatura}: só função; procedure não entra na lista.`);
      if (!f.prosecdef) throw new Error(`${assinatura}: não é SECURITY DEFINER.`);
      if (f.hash !== md5) throw new Error(`${assinatura}: o corpo no banco (${f.hash}) não é o revisado (${md5}).`);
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
