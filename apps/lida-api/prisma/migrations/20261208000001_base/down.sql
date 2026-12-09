-- Volta da migração base. Apaga os dados dessas tabelas: fora do local, pg_dump antes.
DROP TABLE public.rh_eventos, public.rh_historico, public.rh_alocacoes, public.rh_vinculos, public.rh_locais,
  public.rh_pessoas, public.rh_cargos, public.sis_membro_empresas, public.rh_empresas, public.sis_auditoria,
  public.sis_membros, public.sis_usuarios, public.sis_organizacoes CASCADE;
DROP FUNCTION public.rh_guarda_pessoa(), public.rh_guarda_vinculo(), public.sis_guarda_escopo(), public.sis_guarda_membros(),
  public.rh_rh_da_empresa(uuid), public.sis_papel_atual(), public.sis_recusar_alteracao(),
  public.sis_hoje(), public.sis_usuario_atual(), public.sis_organizacao_atual();
