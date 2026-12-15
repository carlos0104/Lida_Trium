-- OT-005: conta do portal ligada à pessoa (DEC-058), contato (DEC-060), desligamento (DEC-062) e R4/R5 (DEC-063).
-- Volta: down.sql ao lado. Depois de aplicar: npm run db:donos-auth e npm run db:check.
-- Antes de aplicar em banco com dados: toda conta admin/rh/gestor precisa já ter pessoa (senão ela não entra).
DO $$ BEGIN
  IF current_user <> 'lida_dono' THEN RAISE EXCEPTION 'migração só como lida_dono (conectado: %)', current_user; END IF;
END $$;

-- ===== contato normalizado =====
CREATE FUNCTION public.sis_email_normal(p text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$ SELECT nullif(regexp_replace(lower(p), '\s', '', 'g'), '') $$;
-- Só dígitos, sem zeros à esquerda e sem o 55 do país (12 ou 13 dígitos).
CREATE FUNCTION public.sis_telefone_normal(p text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$ SELECT nullif(CASE WHEN length(d) IN (12, 13) AND d LIKE '55%' THEN substr(d, 3) ELSE d END, '')
          FROM (SELECT ltrim(regexp_replace(p, '[^0-9]', '', 'g'), '0') AS d) x $$;

-- Contato desta pessoa colide com o de usuário do portal, ou o dela (sendo do portal) com o de outra pessoa.
CREATE FUNCTION public.rh_contato_em_conflito(p_pessoa uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp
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

-- ===== travas conferidas no fim da transação (a pessoa nasce depois da filiação) =====
CREATE FUNCTION public.rh_conferir_pessoa_portal(p_org uuid, p_usuario uuid, p_pessoa uuid) RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE v_pessoa uuid := p_pessoa;
BEGIN
  -- Serializa: duas transações não passam juntas com o mesmo contato.
  PERFORM pg_advisory_xact_lock(hashtext('contato:' || p_org::text));
  IF EXISTS (SELECT 1 FROM public.sis_membros m
              WHERE m.organizacao_id = p_org AND m.usuario_id = p_usuario AND m.papel IN ('admin','rh','gestor')) THEN
    SELECT p.id INTO v_pessoa FROM public.rh_pessoas p WHERE p.organizacao_id = p_org AND p.usuario_id = p_usuario;
    IF v_pessoa IS NULL THEN
      RAISE EXCEPTION 'conta do portal sem pessoa ligada' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF v_pessoa IS NOT NULL AND public.rh_contato_em_conflito(v_pessoa) THEN
    RAISE EXCEPTION 'CONTATO_NAO_PERMITIDO' USING ERRCODE = '23514';
  END IF;
END $$;

CREATE FUNCTION public.sis_portal_ligado_membro() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$ BEGIN
  IF NEW.papel IN ('admin','rh','gestor') THEN
    PERFORM public.rh_conferir_pessoa_portal(NEW.organizacao_id, NEW.usuario_id, NULL);
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER portal_ligado AFTER INSERT OR UPDATE OF papel, usuario_id, organizacao_id ON public.sis_membros
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.sis_portal_ligado_membro();

CREATE FUNCTION public.sis_portal_ligado_pessoa() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$ BEGIN
  -- Quem era ligado não pode ficar sem pessoa.
  IF TG_OP <> 'INSERT' AND OLD.usuario_id IS NOT NULL THEN
    PERFORM public.rh_conferir_pessoa_portal(OLD.organizacao_id, OLD.usuario_id, NULL);
  END IF;
  IF TG_OP <> 'DELETE' THEN
    PERFORM public.rh_conferir_pessoa_portal(NEW.organizacao_id, NEW.usuario_id, NEW.id);
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER portal_ligado AFTER INSERT OR DELETE OR UPDATE OF usuario_id, organizacao_id, email_contato, telefone ON public.rh_pessoas
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.sis_portal_ligado_pessoa();

-- ===== aviso ao contato antigo =====
ALTER TABLE public.sis_fila_email ALTER COLUMN usuario_id DROP NOT NULL;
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

-- ===== ninguém altera o próprio cadastro (R5), e o CPF não muda pela aplicação (DEC-058) =====
CREATE OR REPLACE FUNCTION public.rh_guarda_pessoa() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
DECLARE
  papel text;
BEGIN
  IF current_user = 'lida_dono' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.usuario_id = public.sis_usuario_atual() THEN
    RAISE EXCEPTION 'ninguém altera o próprio cadastro' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.cpf <> OLD.cpf THEN
    RAISE EXCEPTION 'só a migração altera o CPF' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.usuario_id IS NOT DISTINCT FROM OLD.usuario_id AND NEW.organizacao_id = OLD.organizacao_id THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' AND NEW.usuario_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.usuario_id = public.sis_usuario_atual() THEN
    RAISE EXCEPTION 'ninguém altera o acesso da própria pessoa' USING ERRCODE = '42501';
  END IF;
  papel := public.sis_papel_atual();
  IF papel IS DISTINCT FROM 'admin' AND NOT (papel IS NOT DISTINCT FROM 'rh' AND NOT EXISTS (
       SELECT 1 FROM public.rh_vinculos v WHERE v.pessoa_id = NEW.id AND NOT public.rh_rh_da_empresa(v.empresa_id))) THEN
    RAISE EXCEPTION 'só RH no escopo ou administrador define o acesso da pessoa' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

-- ===== salário: titular não vê pré-admissão (R4); gestor perde no dia do desligamento (DEC-062) =====
CREATE OR REPLACE FUNCTION public.rh_pode_ver_salario(p_vinculo uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.rh_vinculos v
      JOIN public.rh_pessoas p ON p.organizacao_id = v.organizacao_id AND p.id = v.pessoa_id
     WHERE v.id = p_vinculo AND (
       (p.usuario_id = public.sis_usuario_atual() AND v.situacao <> 'pre_admissao')
       OR public.rh_rh_da_empresa(v.empresa_id)
       OR (v.situacao <> 'pre_admissao' AND ((v.fim IS NULL AND v.situacao <> 'desligado') OR v.fim > public.sis_hoje())
           AND EXISTS (
             SELECT 1 FROM public.rh_pessoas g
               JOIN public.sis_membros m ON m.organizacao_id = g.organizacao_id AND m.usuario_id = g.usuario_id
              WHERE g.id = v.gestor_pessoa_id AND g.usuario_id = public.sis_usuario_atual() AND m.ativo AND m.papel = 'gestor'))))
$$;
