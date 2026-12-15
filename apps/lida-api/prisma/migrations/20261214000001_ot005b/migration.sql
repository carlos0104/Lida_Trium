-- OT-005b: a própria pessoa pode repetir o contato (DEC-064) e o telefone antigo deixa de ser guardado (M2, LGPD).
-- Volta: down.sql ao lado. Depois de aplicar: npm run db:donos-auth e npm run db:check.
-- Apaga da fila os avisos de telefone já gravados (o número não volta).
DO $$ BEGIN
  IF current_user <> 'lida_dono' THEN RAISE EXCEPTION 'migração só como lida_dono (conectado: %)', current_user; END IF;
END $$;

-- ===== DEC-064 =====
CREATE OR REPLACE FUNCTION public.rh_contato_em_conflito(p_pessoa uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp
AS $$
  WITH portal AS (
    SELECT m.organizacao_id, m.usuario_id, public.sis_email_normal(u.email) AS login
      FROM public.sis_membros m JOIN public.sis_usuarios u ON u.id = m.usuario_id
     WHERE m.papel IN ('admin','rh','gestor')
  ), x AS (
    SELECT p.id, p.organizacao_id, public.sis_email_normal(p.email_contato) AS email, public.sis_telefone_normal(p.telefone) AS fone,
           eu.usuario_id IS NOT NULL AS do_portal, eu.login, p.usuario_id
      FROM public.rh_pessoas p
      LEFT JOIN portal eu ON eu.organizacao_id = p.organizacao_id AND eu.usuario_id = p.usuario_id
     WHERE p.id = p_pessoa
  )
  SELECT EXISTS (SELECT 1 FROM x JOIN portal c ON c.organizacao_id = x.organizacao_id AND c.login = x.email
                  -- DEC-064: o login da própria conta não conta contra a própria pessoa.
                  AND c.usuario_id IS DISTINCT FROM x.usuario_id)
      OR EXISTS (
           SELECT 1 FROM x
             JOIN public.rh_pessoas o ON o.organizacao_id = x.organizacao_id AND o.id <> x.id
             LEFT JOIN portal po ON po.organizacao_id = o.organizacao_id AND po.usuario_id = o.usuario_id
            WHERE ((x.do_portal OR po.usuario_id IS NOT NULL)
                   AND (public.sis_email_normal(o.email_contato) = x.email OR public.sis_telefone_normal(o.telefone) = x.fone))
               OR (x.do_portal AND public.sis_email_normal(o.email_contato) = x.login))
$$;

-- ===== M2: nenhum número antigo na fila =====
-- A função do aviso é do lida_auth: o lida_dono não a altera, mas, dono do schema, apaga e cria de novo.
DROP TRIGGER avisar_troca ON public.rh_pessoas;
DROP FUNCTION public.rh_avisar_troca_contato();

ALTER TABLE public.sis_fila_email NO FORCE ROW LEVEL SECURITY;
DELETE FROM public.sis_fila_email WHERE tipo = 'aviso_troca_telefone';
ALTER TABLE public.sis_fila_email FORCE ROW LEVEL SECURITY;
ALTER TABLE public.sis_fila_email DROP CONSTRAINT sis_fila_email_usuario_check;
ALTER TABLE public.sis_fila_email DROP CONSTRAINT sis_fila_email_tipo_check;
ALTER TABLE public.sis_fila_email ADD CONSTRAINT sis_fila_email_tipo_check
  CHECK (tipo IN ('codigo','confirmacao_2fa','aviso_troca_email'));
ALTER TABLE public.sis_fila_email ADD CONSTRAINT sis_fila_email_usuario_check
  CHECK (usuario_id IS NOT NULL OR tipo = 'aviso_troca_email');

-- O destino sai só da linha antiga.
CREATE FUNCTION public.rh_avisar_troca_contato() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF public.sis_email_normal(OLD.email_contato) IS NOT NULL
     AND public.sis_email_normal(NEW.email_contato) IS DISTINCT FROM public.sis_email_normal(OLD.email_contato) THEN
    INSERT INTO public.sis_fila_email (destino, tipo) VALUES (public.sis_email_normal(OLD.email_contato), 'aviso_troca_email');
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.rh_avisar_troca_contato() FROM PUBLIC;
CREATE TRIGGER avisar_troca AFTER UPDATE OF email_contato ON public.rh_pessoas
  FOR EACH ROW EXECUTE FUNCTION public.rh_avisar_troca_contato();

-- Não há canal de SMS: fica só o registro de que o aviso não saiu, na organização e na pessoa, sem o número.
-- Roda como quem alterou (não é SECURITY DEFINER).
CREATE FUNCTION public.rh_registrar_telefone_sem_aviso() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF public.sis_telefone_normal(OLD.telefone) IS NOT NULL
     AND public.sis_telefone_normal(NEW.telefone) IS DISTINCT FROM public.sis_telefone_normal(OLD.telefone) THEN
    INSERT INTO public.sis_auditoria (organizacao_id, ator_id, acao, tabela, registro_id, pessoa_id, campos)
    VALUES (NEW.organizacao_id, public.sis_usuario_atual(), 'aviso_telefone_nao_enviado_sem_canal', 'rh_pessoas', NEW.id, NEW.id, '{telefone}');
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER telefone_sem_aviso AFTER UPDATE OF telefone ON public.rh_pessoas
  FOR EACH ROW EXECUTE FUNCTION public.rh_registrar_telefone_sem_aviso();
