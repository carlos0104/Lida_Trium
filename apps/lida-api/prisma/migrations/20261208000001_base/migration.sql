-- OT-004 fatia 1: base (sis_) e núcleo de RH (rh_). ADR-002 §3 + revisão 1 (seções 3 e 4).
-- Volta: down.sql ao lado (testada). Roda só como lida_dono (S4).
DO $$ BEGIN
  IF current_user <> 'lida_dono' THEN RAISE EXCEPTION 'migração só como lida_dono (conectado: %)', current_user; END IF;
END $$;

CREATE FUNCTION public.sis_organizacao_atual() RETURNS uuid LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT nullif(current_setting('app.organizacao_id', true), '')::uuid $$;
CREATE FUNCTION public.sis_usuario_atual() RETURNS uuid LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT nullif(current_setting('app.usuario_id', true), '')::uuid $$;
-- Data de hoje no fuso do P14 (provisório, revisão 1 seção 11).
CREATE FUNCTION public.sis_hoje() RETURNS date LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date $$;

-- ===== base =====
CREATE TABLE public.sis_organizacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.sis_usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  email text UNIQUE CHECK (email = lower(email)),
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.sis_membros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual() REFERENCES public.sis_organizacoes(id),
  usuario_id uuid NOT NULL REFERENCES public.sis_usuarios(id),
  papel text NOT NULL CHECK (papel IN ('admin','rh','gestor','colaborador')),
  ativo boolean NOT NULL DEFAULT true,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, id),
  UNIQUE (organizacao_id, usuario_id)
);
CREATE INDEX ON public.sis_membros (usuario_id);

CREATE TABLE public.sis_auditoria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid,
  ator_id uuid,
  acao text NOT NULL,
  tabela text,
  registro_id uuid,
  pessoa_id uuid,
  campos text[] NOT NULL DEFAULT '{}',
  ip text,
  dispositivo text,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.sis_auditoria (organizacao_id, pessoa_id, criado_em);

-- ===== RH =====
CREATE TABLE public.rh_empresas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual() REFERENCES public.sis_organizacoes(id),
  cnpj text NOT NULL CHECK (cnpj ~ '^[0-9]{14}$'),
  razao_social text NOT NULL,
  nome_fantasia text,
  endereco text,
  situacao text NOT NULL DEFAULT 'ativa' CHECK (situacao IN ('ativa','inativa','aguardando_inativacao')),
  contabilidade_id uuid,
  data_inativacao date,
  signatario_contrato text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, id),
  UNIQUE (organizacao_id, cnpj)
);

-- Escopo de empresas do membro (RH).
CREATE TABLE public.sis_membro_empresas (
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual(),
  membro_id uuid NOT NULL,
  empresa_id uuid NOT NULL,
  PRIMARY KEY (organizacao_id, membro_id, empresa_id),
  FOREIGN KEY (organizacao_id, membro_id) REFERENCES public.sis_membros (organizacao_id, id),
  FOREIGN KEY (organizacao_id, empresa_id) REFERENCES public.rh_empresas (organizacao_id, id)
);
CREATE INDEX ON public.sis_membro_empresas (organizacao_id, empresa_id);

CREATE TABLE public.rh_cargos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual() REFERENCES public.sis_organizacoes(id),
  nome text NOT NULL,
  cbo text,
  descricao text,
  requisitos jsonb NOT NULL DEFAULT '{}',
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, id),
  UNIQUE (organizacao_id, nome)
);

CREATE TABLE public.rh_pessoas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual() REFERENCES public.sis_organizacoes(id),
  identificador_global uuid NOT NULL DEFAULT gen_random_uuid(),
  usuario_id uuid,
  nome text NOT NULL,
  cpf text NOT NULL CHECK (cpf ~ '^[0-9]{11}$'),
  nascimento date,
  email_contato text,
  telefone text,
  endereco text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, id),
  UNIQUE (organizacao_id, cpf),
  UNIQUE (organizacao_id, usuario_id),
  -- D7: usuário da pessoa precisa ter filiação na mesma organização.
  FOREIGN KEY (organizacao_id, usuario_id) REFERENCES public.sis_membros (organizacao_id, usuario_id)
);

CREATE TABLE public.rh_locais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual(),
  empresa_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('unidade','obra')),
  nome text NOT NULL,
  cliente text,
  cidade text,
  uf text CHECK (uf ~ '^[A-Z]{2}$'),
  inicio date,
  previsao_fim date,
  situacao text NOT NULL DEFAULT 'ativa' CHECK (situacao IN ('planejada','ativa','encerrada')),
  responsavel_pessoa_id uuid,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, id),
  FOREIGN KEY (organizacao_id, empresa_id) REFERENCES public.rh_empresas (organizacao_id, id),
  FOREIGN KEY (organizacao_id, responsavel_pessoa_id) REFERENCES public.rh_pessoas (organizacao_id, id)
);
CREATE INDEX ON public.rh_locais (organizacao_id, empresa_id);
CREATE INDEX ON public.rh_locais (organizacao_id, responsavel_pessoa_id);

CREATE TABLE public.rh_vinculos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual(),
  pessoa_id uuid NOT NULL,
  empresa_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('CLT','PJ')),
  cargo_id uuid,
  local_id uuid,
  gestor_pessoa_id uuid,
  inicio date NOT NULL,
  fim date,
  situacao text NOT NULL DEFAULT 'pre_admissao'
    CHECK (situacao IN ('pre_admissao','ativo','afastado','em_desligamento','desligado')),
  adiantamento boolean,
  cnpj_prestador text CHECK (cnpj_prestador ~ '^[0-9]{14}$'),
  contrato text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, id),
  CHECK (gestor_pessoa_id <> pessoa_id),
  CHECK (fim IS NULL OR fim >= inicio),
  CHECK (situacao <> 'desligado' OR fim IS NOT NULL),
  CHECK (tipo = 'PJ' OR (cnpj_prestador IS NULL AND contrato IS NULL)),
  FOREIGN KEY (organizacao_id, pessoa_id) REFERENCES public.rh_pessoas (organizacao_id, id),
  FOREIGN KEY (organizacao_id, empresa_id) REFERENCES public.rh_empresas (organizacao_id, id),
  FOREIGN KEY (organizacao_id, cargo_id) REFERENCES public.rh_cargos (organizacao_id, id),
  FOREIGN KEY (organizacao_id, local_id) REFERENCES public.rh_locais (organizacao_id, id),
  FOREIGN KEY (organizacao_id, gestor_pessoa_id) REFERENCES public.rh_pessoas (organizacao_id, id)
);
CREATE INDEX ON public.rh_vinculos (organizacao_id, pessoa_id);
CREATE INDEX ON public.rh_vinculos (organizacao_id, empresa_id);
CREATE INDEX ON public.rh_vinculos (organizacao_id, gestor_pessoa_id);
CREATE INDEX ON public.rh_vinculos (organizacao_id, local_id);
CREATE INDEX ON public.rh_vinculos (organizacao_id, cargo_id);

CREATE TABLE public.rh_alocacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual(),
  vinculo_id uuid NOT NULL,
  local_id uuid NOT NULL,
  inicio date NOT NULL,
  fim date NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CHECK (fim >= inicio),
  UNIQUE (organizacao_id, id),
  FOREIGN KEY (organizacao_id, vinculo_id) REFERENCES public.rh_vinculos (organizacao_id, id),
  FOREIGN KEY (organizacao_id, local_id) REFERENCES public.rh_locais (organizacao_id, id)
);
CREATE INDEX ON public.rh_alocacoes (organizacao_id, vinculo_id);
CREATE INDEX ON public.rh_alocacoes (organizacao_id, local_id);

-- Histórico imutável (REQ-NUC-005). Salário entra sem valor.
CREATE TABLE public.rh_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual(),
  vinculo_id uuid NOT NULL,
  campo text NOT NULL CHECK (campo IN ('vinculo','empresa','cargo','salario','local','gestor','situacao')),
  vigencia date NOT NULL,
  valor_anterior text,
  valor_novo text,
  autor_id uuid,
  solicitacao_origem_id uuid,
  corrige_id uuid,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, id),
  CHECK (campo <> 'salario' OR valor_anterior IS NULL),
  FOREIGN KEY (organizacao_id, vinculo_id) REFERENCES public.rh_vinculos (organizacao_id, id),
  FOREIGN KEY (organizacao_id, corrige_id) REFERENCES public.rh_historico (organizacao_id, id)
);
CREATE INDEX ON public.rh_historico (organizacao_id, vinculo_id, vigencia);

-- Eventos de domínio (REQ-NUC-004), só dados mínimos.
CREATE TABLE public.rh_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual(),
  tipo text NOT NULL CHECK (tipo IN ('colaborador.admitido','colaborador.alterado','colaborador.afastado','colaborador.desligado')),
  vinculo_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organizacao_id, vinculo_id) REFERENCES public.rh_vinculos (organizacao_id, id)
);
CREATE INDEX ON public.rh_eventos (organizacao_id, vinculo_id);

-- ===== RLS =====
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['sis_organizacoes','sis_usuarios','sis_membros','sis_membro_empresas','sis_auditoria',
    'rh_empresas','rh_cargos','rh_pessoas','rh_locais','rh_vinculos','rh_alocacoes','rh_historico','rh_eventos']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
  -- Política padrão, leitura e escrita.
  FOREACH t IN ARRAY ARRAY['sis_membro_empresas','rh_empresas','rh_cargos','rh_pessoas','rh_locais','rh_vinculos','rh_alocacoes']
  LOOP
    EXECUTE format('CREATE POLICY isolamento_organizacao ON public.%I FOR ALL
      USING (organizacao_id = (SELECT public.sis_organizacao_atual()))
      WITH CHECK (organizacao_id = (SELECT public.sis_organizacao_atual()))', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO lida_app', t);
  END LOOP;
  -- Imutáveis: só ler e inserir.
  FOREACH t IN ARRAY ARRAY['rh_historico','rh_eventos']
  LOOP
    EXECUTE format('CREATE POLICY isolamento_organizacao_leitura ON public.%I FOR SELECT
      USING (organizacao_id = (SELECT public.sis_organizacao_atual()))', t);
    EXECUTE format('CREATE POLICY isolamento_organizacao_insercao ON public.%I FOR INSERT
      WITH CHECK (organizacao_id = (SELECT public.sis_organizacao_atual()))', t);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO lida_app', t);
  END LOOP;
END $$;

CREATE POLICY isolamento_membro ON public.sis_membros FOR ALL
  USING (organizacao_id = (SELECT public.sis_organizacao_atual()) OR usuario_id = (SELECT public.sis_usuario_atual()))
  WITH CHECK (organizacao_id = (SELECT public.sis_organizacao_atual()));

CREATE POLICY organizacao_visivel ON public.sis_organizacoes FOR SELECT
  USING (id = (SELECT public.sis_organizacao_atual())
         OR id IN (SELECT m.organizacao_id FROM public.sis_membros m
                    WHERE m.usuario_id = (SELECT public.sis_usuario_atual()) AND m.ativo));
-- Criar organização: só migração e seed (lida_dono), com o escopo da própria organização nova.
CREATE POLICY organizacao_criacao ON public.sis_organizacoes FOR INSERT TO lida_dono
  WITH CHECK (id = (SELECT public.sis_organizacao_atual()));

CREATE POLICY usuario_visivel ON public.sis_usuarios FOR ALL
  USING (id = (SELECT public.sis_usuario_atual())
         OR id IN (SELECT m.usuario_id FROM public.sis_membros m
                    WHERE m.organizacao_id = (SELECT public.sis_organizacao_atual())))
  WITH CHECK (id = (SELECT public.sis_usuario_atual()));

-- Auditoria: inserir e ler. Sem UPDATE/DELETE.
CREATE POLICY auditoria_insercao ON public.sis_auditoria FOR INSERT WITH CHECK (
  (organizacao_id = (SELECT public.sis_organizacao_atual())
     AND (ator_id IS NULL OR ator_id = (SELECT public.sis_usuario_atual())))
  OR (organizacao_id IS NULL AND ator_id IS NULL AND acao IN ('login_falhou','codigo_enviado','codigo_falhou','mfa_bloqueado'))
);
CREATE POLICY auditoria_leitura ON public.sis_auditoria FOR SELECT USING (
  organizacao_id = (SELECT public.sis_organizacao_atual()) AND (
    ator_id = (SELECT public.sis_usuario_atual())
    OR EXISTS (SELECT 1 FROM public.sis_membros m
                WHERE m.organizacao_id = (SELECT public.sis_organizacao_atual())
                  AND m.usuario_id = (SELECT public.sis_usuario_atual()) AND m.ativo AND m.papel IN ('rh','admin'))
  )
);

GRANT SELECT ON public.sis_organizacoes TO lida_app;
GRANT SELECT ON public.sis_usuarios TO lida_app;
GRANT UPDATE (nome) ON public.sis_usuarios TO lida_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sis_membros TO lida_app;
GRANT SELECT, INSERT ON public.sis_auditoria TO lida_app;

-- ===== imutabilidade =====
CREATE FUNCTION public.sis_recusar_alteracao() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$ BEGIN RAISE EXCEPTION 'registro imutável: % em % recusado', TG_OP, TG_TABLE_NAME USING ERRCODE = '42501'; END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['sis_auditoria','rh_historico','rh_eventos']
  LOOP
    EXECUTE format('CREATE TRIGGER imutavel BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.sis_recusar_alteracao()', t);
    EXECUTE format('CREATE TRIGGER sem_truncate BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.sis_recusar_alteracao()', t);
  END LOOP;
END $$;

-- ===== quem pode mexer em filiação, escopo, vínculo e pessoa =====
-- Todas SECURITY INVOKER. Migração e seed passam só por current_user = lida_dono.
CREATE FUNCTION public.sis_papel_atual() RETURNS text LANGUAGE sql STABLE SET search_path = public, pg_temp
AS $$ SELECT m.papel FROM public.sis_membros m
       WHERE m.organizacao_id = public.sis_organizacao_atual() AND m.usuario_id = public.sis_usuario_atual() AND m.ativo $$;

CREATE FUNCTION public.rh_rh_da_empresa(p_empresa uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp
AS $$ SELECT EXISTS (
        SELECT 1 FROM public.sis_membros m
          JOIN public.sis_membro_empresas e ON e.organizacao_id = m.organizacao_id AND e.membro_id = m.id
         WHERE m.organizacao_id = public.sis_organizacao_atual() AND m.usuario_id = public.sis_usuario_atual()
           AND m.ativo AND m.papel = 'rh' AND e.empresa_id = p_empresa) $$;

CREATE FUNCTION public.sis_guarda_membros() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
DECLARE
  papel text;
  linha public.sis_membros;
BEGIN
  IF current_user = 'lida_dono' THEN RETURN coalesce(NEW, OLD); END IF;
  linha := coalesce(NEW, OLD);
  IF linha.organizacao_id IS DISTINCT FROM public.sis_organizacao_atual() THEN
    RAISE EXCEPTION 'filiação de outra organização' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.usuario_id <> OLD.usuario_id OR NEW.organizacao_id <> OLD.organizacao_id) THEN
    RAISE EXCEPTION 'filiação não troca de usuário nem de organização' USING ERRCODE = '42501';
  END IF;
  IF linha.usuario_id = public.sis_usuario_atual() THEN
    RAISE EXCEPTION 'ninguém altera a própria filiação' USING ERRCODE = '42501';
  END IF;
  -- Serializa as mudanças da organização: dois admins não se rebaixam ao mesmo tempo.
  PERFORM pg_advisory_xact_lock(hashtext('membros:' || linha.organizacao_id::text));
  papel := public.sis_papel_atual();
  IF papel IS DISTINCT FROM 'admin' THEN
    IF NOT (papel = 'rh' AND (
         (TG_OP = 'INSERT' AND NEW.papel IN ('colaborador','gestor'))
         OR (TG_OP = 'UPDATE' AND OLD.papel IN ('colaborador','gestor') AND NEW.papel = OLD.papel AND NOT NEW.ativo))) THEN
      RAISE EXCEPTION 'só administrador altera esta filiação' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF TG_OP <> 'INSERT' AND OLD.papel = 'admin' AND OLD.ativo
     AND (TG_OP = 'DELETE' OR NEW.papel <> 'admin' OR NOT NEW.ativo)
     AND NOT EXISTS (SELECT 1 FROM public.sis_membros m
                      WHERE m.organizacao_id = OLD.organizacao_id AND m.id <> OLD.id AND m.papel = 'admin' AND m.ativo) THEN
    RAISE EXCEPTION 'não se remove o último administrador' USING ERRCODE = '42501';
  END IF;
  RETURN coalesce(NEW, OLD);
END $$;
CREATE TRIGGER guarda BEFORE INSERT OR UPDATE OR DELETE ON public.sis_membros
  FOR EACH ROW EXECUTE FUNCTION public.sis_guarda_membros();

CREATE FUNCTION public.sis_guarda_escopo() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user = 'lida_dono' THEN RETURN coalesce(NEW, OLD); END IF;
  IF public.sis_papel_atual() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'só administrador altera escopo' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.sis_membros m
              WHERE m.usuario_id = public.sis_usuario_atual()
                AND m.id IN (CASE WHEN TG_OP = 'INSERT' THEN NEW.membro_id ELSE OLD.membro_id END,
                             CASE WHEN TG_OP = 'DELETE' THEN OLD.membro_id ELSE NEW.membro_id END)) THEN
    RAISE EXCEPTION 'ninguém altera o próprio escopo' USING ERRCODE = '42501';
  END IF;
  RETURN coalesce(NEW, OLD);
END $$;
CREATE TRIGGER guarda BEFORE INSERT OR UPDATE OR DELETE ON public.sis_membro_empresas
  FOR EACH ROW EXECUTE FUNCTION public.sis_guarda_escopo();

-- D2: gestor, empresa, pessoa e situação do vínculo; usuario_id da pessoa.
CREATE FUNCTION public.rh_guarda_vinculo() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
AS $$
DECLARE
  admin boolean;
BEGIN
  IF current_user = 'lida_dono' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.gestor_pessoa_id IS NOT DISTINCT FROM OLD.gestor_pessoa_id
     AND NEW.empresa_id = OLD.empresa_id AND NEW.pessoa_id = OLD.pessoa_id AND NEW.situacao = OLD.situacao
     AND NEW.inicio = OLD.inicio AND NEW.fim IS NOT DISTINCT FROM OLD.fim
     AND NEW.organizacao_id = OLD.organizacao_id AND NEW.adiantamento IS NOT DISTINCT FROM OLD.adiantamento THEN
    RETURN NEW;
  END IF;
  -- N6: a opção de adiantamento é registrada na admissão e não muda depois.
  IF TG_OP = 'UPDATE' AND OLD.adiantamento IS NOT NULL AND NEW.adiantamento IS DISTINCT FROM OLD.adiantamento THEN
    RAISE EXCEPTION 'adiantamento não muda depois de registrado' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.rh_pessoas p WHERE p.usuario_id = public.sis_usuario_atual()
              AND p.id IN (NEW.pessoa_id, CASE WHEN TG_OP = 'UPDATE' THEN OLD.pessoa_id ELSE NEW.pessoa_id END)) THEN
    RAISE EXCEPTION 'ninguém altera o próprio vínculo' USING ERRCODE = '42501';
  END IF;
  admin := public.sis_papel_atual() IS NOT DISTINCT FROM 'admin';
  IF NOT admin AND NOT (public.rh_rh_da_empresa(NEW.empresa_id)
       AND (TG_OP = 'INSERT' OR public.rh_rh_da_empresa(OLD.empresa_id))) THEN
    RAISE EXCEPTION 'só RH da empresa ou administrador altera este vínculo' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guarda BEFORE INSERT OR UPDATE ON public.rh_vinculos
  FOR EACH ROW EXECUTE FUNCTION public.rh_guarda_vinculo();

CREATE FUNCTION public.rh_guarda_pessoa() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp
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
CREATE TRIGGER guarda BEFORE INSERT OR UPDATE ON public.rh_pessoas
  FOR EACH ROW EXECUTE FUNCTION public.rh_guarda_pessoa();
