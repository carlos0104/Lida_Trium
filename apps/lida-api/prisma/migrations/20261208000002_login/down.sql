-- Volta da migração de login. Apaga sessões e credenciais: fora do local, pg_dump antes.
-- O lida_dono é dono do schema, então apaga também as funções que já são do lida_auth.
DROP FUNCTION public.sis_usuario_por_email(text), public.sis_emitir_codigo(text,text,text), public.sis_conferir_codigo(text,text),
  public.sis_vincular_acesso(text,text,text), public.sis_criar_confirmacao_2fa(text,text),
  public.sis_usar_confirmacao_2fa(text,boolean), public.sis_fila_pegar(), public.sis_fila_concluir(uuid,boolean);
DROP TABLE public.sis_fila_email, public.sis_limites_requisicao, public.sis_confirmacoes_2fa,
  public.sis_codigos_recuperacao_2fa, public.sis_codigos_acesso, public.sis_sessoes, public.sis_credenciais;
DROP POLICY auth_le ON public.sis_usuarios;
DROP POLICY auth_cria ON public.sis_usuarios;
DROP POLICY auth_le ON public.sis_membros;
REVOKE ALL ON public.sis_usuarios, public.sis_membros FROM lida_auth;
