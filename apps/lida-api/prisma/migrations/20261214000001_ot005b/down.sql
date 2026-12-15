-- ATENÇÃO: desfazer a OT-005b REABRE o M2 (LGPD): o telefone antigo volta a ser gravado na fila, sem prazo e sem
-- ligação com organização ou pessoa. Usar somente com o aval do Carlos.
-- Volta da OT-005b. Os avisos de telefone apagados na ida não voltam (era o objetivo).
-- Os registros de auditoria ficam. A função do aviso volta como do lida_dono, com o corpo da OT-005.
-- Para a troca de contato voltar a funcionar: scripts/funcoes-auth.mjs do commit anterior e npm run db:donos-auth.
DROP TRIGGER telefone_sem_aviso ON public.rh_pessoas;
DROP FUNCTION public.rh_registrar_telefone_sem_aviso();
DROP TRIGGER avisar_troca ON public.rh_pessoas;
DROP FUNCTION public.rh_avisar_troca_contato();

ALTER TABLE public.sis_fila_email DROP CONSTRAINT sis_fila_email_usuario_check;
ALTER TABLE public.sis_fila_email DROP CONSTRAINT sis_fila_email_tipo_check;
ALTER TABLE public.sis_fila_email ADD CONSTRAINT sis_fila_email_tipo_check
  CHECK (tipo IN ('codigo','confirmacao_2fa','aviso_troca_email','aviso_troca_telefone'));
ALTER TABLE public.sis_fila_email ADD CONSTRAINT sis_fila_email_usuario_check
  CHECK (usuario_id IS NOT NULL OR tipo IN ('aviso_troca_email','aviso_troca_telefone'));

-- O destino sai só da linha antiga. Não há canal de SMS: o aviso ao telefone fica retido
-- (pego_em = 'infinity', que sis_fila_pegar nunca pega), sem constar como enviado nem como falha.
CREATE FUNCTION public.rh_avisar_troca_contato() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF public.sis_email_normal(OLD.email_contato) IS NOT NULL
     AND public.sis_email_normal(NEW.email_contato) IS DISTINCT FROM public.sis_email_normal(OLD.email_contato) THEN
    INSERT INTO public.sis_fila_email (destino, tipo) VALUES (public.sis_email_normal(OLD.email_contato), 'aviso_troca_email');
  END IF;
  IF public.sis_telefone_normal(OLD.telefone) IS NOT NULL
     AND public.sis_telefone_normal(NEW.telefone) IS DISTINCT FROM public.sis_telefone_normal(OLD.telefone) THEN
    INSERT INTO public.sis_fila_email (destino, tipo, pego_em) VALUES (OLD.telefone, 'aviso_troca_telefone', 'infinity');
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.rh_avisar_troca_contato() FROM PUBLIC;
CREATE TRIGGER avisar_troca AFTER UPDATE OF email_contato, telefone ON public.rh_pessoas
  FOR EACH ROW EXECUTE FUNCTION public.rh_avisar_troca_contato();

CREATE OR REPLACE FUNCTION public.rh_contato_em_conflito(p_pessoa uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp
AS $$
  WITH portal AS (
    SELECT m.organizacao_id, m.usuario_id, public.sis_email_normal(u.email) AS login
      FROM public.sis_membros m JOIN public.sis_usuarios u ON u.id = m.usuario_id
     WHERE m.papel IN ('admin','rh','gestor')
  ), x AS (
    SELECT p.id, p.organizacao_id, public.sis_email_normal(p.email_contato) AS email, public.sis_telefone_normal(p.telefone) AS fone,
           eu.usuario_id IS NOT NULL AS do_portal, eu.login
      FROM public.rh_pessoas p
      LEFT JOIN portal eu ON eu.organizacao_id = p.organizacao_id AND eu.usuario_id = p.usuario_id
     WHERE p.id = p_pessoa
  )
  SELECT EXISTS (SELECT 1 FROM x JOIN portal c ON c.organizacao_id = x.organizacao_id AND c.login = x.email)
      OR EXISTS (
           SELECT 1 FROM x
             JOIN public.rh_pessoas o ON o.organizacao_id = x.organizacao_id AND o.id <> x.id
             LEFT JOIN portal po ON po.organizacao_id = o.organizacao_id AND po.usuario_id = o.usuario_id
            WHERE ((x.do_portal OR po.usuario_id IS NOT NULL)
                   AND (public.sis_email_normal(o.email_contato) = x.email OR public.sis_telefone_normal(o.telefone) = x.fone))
               OR (x.do_portal AND public.sis_email_normal(o.email_contato) = x.login))
$$;
