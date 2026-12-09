-- OT-004 fatia 3: salário em tabela própria, cifrado na aplicação, imutável e com segunda trava (revisão 1, seção 3).
-- Volta: down.sql ao lado (fora do local, pg_dump de rh_salarios antes: D12).
DO $$ BEGIN
  IF current_user <> 'lida_dono' THEN RAISE EXCEPTION 'migração só como lida_dono (conectado: %)', current_user; END IF;
END $$;

CREATE TABLE public.rh_salarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacao_id uuid NOT NULL DEFAULT public.sis_organizacao_atual(),
  vinculo_id uuid NOT NULL,
  vigencia_inicio date NOT NULL,
  valor_cifrado text NOT NULL CHECK (valor_cifrado LIKE 'v%:%:%:%'),
  origem text,
  corrige_id uuid,
  criado_por uuid,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacao_id, id),
  FOREIGN KEY (organizacao_id, vinculo_id) REFERENCES public.rh_vinculos (organizacao_id, id),
  FOREIGN KEY (organizacao_id, corrige_id) REFERENCES public.rh_salarios (organizacao_id, id)
);
CREATE INDEX ON public.rh_salarios (organizacao_id, vinculo_id, vigencia_inicio);

-- SECURITY INVOKER: leem com a RLS de quem chama e não leem rh_salarios (sem ciclo, D9).
CREATE FUNCTION public.rh_pode_ver_salario(p_vinculo uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp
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

-- Só RH com a empresa no escopo, nunca no próprio vínculo.
CREATE FUNCTION public.rh_pode_gravar_salario(p_vinculo uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.rh_vinculos v
      JOIN public.rh_pessoas p ON p.organizacao_id = v.organizacao_id AND p.id = v.pessoa_id
     WHERE v.id = p_vinculo AND public.rh_rh_da_empresa(v.empresa_id)
       AND p.usuario_id IS DISTINCT FROM public.sis_usuario_atual())
$$;

ALTER TABLE public.rh_salarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rh_salarios FORCE ROW LEVEL SECURITY;
CREATE POLICY isolamento_organizacao_leitura ON public.rh_salarios FOR SELECT
  USING (organizacao_id = (SELECT public.sis_organizacao_atual()));
CREATE POLICY isolamento_organizacao_insercao ON public.rh_salarios FOR INSERT
  WITH CHECK (organizacao_id = (SELECT public.sis_organizacao_atual()));
CREATE POLICY trava_leitura ON public.rh_salarios AS RESTRICTIVE FOR SELECT USING (public.rh_pode_ver_salario(vinculo_id));
CREATE POLICY trava_insercao ON public.rh_salarios AS RESTRICTIVE FOR INSERT WITH CHECK (public.rh_pode_gravar_salario(vinculo_id));
GRANT SELECT, INSERT ON public.rh_salarios TO lida_app;

CREATE TRIGGER imutavel BEFORE UPDATE OR DELETE ON public.rh_salarios FOR EACH ROW EXECUTE FUNCTION public.sis_recusar_alteracao();
CREATE TRIGGER sem_truncate BEFORE TRUNCATE ON public.rh_salarios FOR EACH STATEMENT EXECUTE FUNCTION public.sis_recusar_alteracao();
