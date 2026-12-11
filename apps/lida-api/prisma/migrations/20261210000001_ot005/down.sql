-- Volta da OT-005. Apaga os avisos de troca de contato da fila: fora do local, pg_dump antes.
DROP TRIGGER portal_ligado ON public.sis_membros;
DROP TRIGGER portal_ligado ON public.rh_pessoas;
DROP TRIGGER avisar_troca ON public.rh_pessoas;
DROP FUNCTION public.sis_portal_ligado_membro(), public.sis_portal_ligado_pessoa(), public.rh_avisar_troca_contato(),
  public.rh_conferir_pessoa_portal(uuid, uuid, uuid), public.rh_contato_em_conflito(uuid),
  public.sis_email_normal(text), public.sis_telefone_normal(text);

ALTER TABLE public.sis_fila_email NO FORCE ROW LEVEL SECURITY;
DELETE FROM public.sis_fila_email WHERE tipo IN ('aviso_troca_email','aviso_troca_telefone');
ALTER TABLE public.sis_fila_email FORCE ROW LEVEL SECURITY;
ALTER TABLE public.sis_fila_email DROP CONSTRAINT sis_fila_email_usuario_check;
ALTER TABLE public.sis_fila_email DROP CONSTRAINT sis_fila_email_tipo_check;
ALTER TABLE public.sis_fila_email ADD CONSTRAINT sis_fila_email_tipo_check CHECK (tipo IN ('codigo','confirmacao_2fa'));
ALTER TABLE public.sis_fila_email ALTER COLUMN usuario_id SET NOT NULL;

CREATE OR REPLACE FUNCTION public.rh_guarda_pessoa() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
DECLARE
  papel text;
BEGIN
  IF current_user = 'lida_dono' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.usuario_id IS NOT DISTINCT FROM OLD.usuario_id AND NEW.organizacao_id = OLD.organizacao_id THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' AND NEW.usuario_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.usuario_id = public.sis_usuario_atual() OR (TG_OP = 'UPDATE' AND OLD.usuario_id = public.sis_usuario_atual()) THEN
    RAISE EXCEPTION 'ninguém altera o acesso da própria pessoa' USING ERRCODE = '42501';
  END IF;
  papel := public.sis_papel_atual();
  IF papel IS DISTINCT FROM 'admin' AND NOT (papel IS NOT DISTINCT FROM 'rh' AND NOT EXISTS (
       SELECT 1 FROM public.rh_vinculos v WHERE v.pessoa_id = NEW.id AND NOT public.rh_rh_da_empresa(v.empresa_id))) THEN
    RAISE EXCEPTION 'só RH no escopo ou administrador define o acesso da pessoa' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.rh_pode_ver_salario(p_vinculo uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.rh_vinculos v
      JOIN public.rh_pessoas p ON p.organizacao_id = v.organizacao_id AND p.id = v.pessoa_id
     WHERE v.id = p_vinculo AND (
       p.usuario_id = public.sis_usuario_atual()
       OR public.rh_rh_da_empresa(v.empresa_id)
       OR (v.situacao <> 'pre_admissao' AND ((v.fim IS NULL AND v.situacao <> 'desligado') OR v.fim >= public.sis_hoje())
           AND EXISTS (
             SELECT 1 FROM public.rh_pessoas g
               JOIN public.sis_membros m ON m.organizacao_id = g.organizacao_id AND m.usuario_id = g.usuario_id
              WHERE g.id = v.gestor_pessoa_id AND g.usuario_id = public.sis_usuario_atual() AND m.ativo AND m.papel = 'gestor'))))
$$;
