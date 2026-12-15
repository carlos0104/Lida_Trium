-- OT-004 fatia 2: credenciais, sessões, códigos, limites, fila de e-mail e funções do lida_auth.
-- Volta: down.sql ao lado. Depois de aplicar: npm run db:donos-auth e npm run db:check.
DO $$ BEGIN
  IF current_user <> 'lida_dono' THEN RAISE EXCEPTION 'migração só como lida_dono (conectado: %)', current_user; END IF;
END $$;

CREATE TABLE public.sis_credenciais (
  usuario_id uuid PRIMARY KEY REFERENCES public.sis_usuarios(id),
  senha_hash text,
  totp_segredo_cifrado text,
  totp_ativo_em timestamptz,
  totp_ultimo_passo bigint NOT NULL DEFAULT 0,
  cpf_hmac text UNIQUE,
  cpf_hmac_versao int NOT NULL DEFAULT 1,
  destino_codigo text
);
CREATE TABLE public.sis_sessoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES public.sis_usuarios(id),
  organizacao_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('portal','colaborador')),
  refresh_hash text NOT NULL,
  expira_absoluto_em timestamptz NOT NULL,
  mfa_em timestamptz,
  revogada_em timestamptz,
  ip text,
  dispositivo text,
  criada_em timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organizacao_id, usuario_id) REFERENCES public.sis_membros (organizacao_id, usuario_id)
);
CREATE INDEX ON public.sis_sessoes (usuario_id);
CREATE TABLE public.sis_codigos_acesso (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES public.sis_usuarios(id),
  codigo_hmac text NOT NULL,
  tentativas int NOT NULL DEFAULT 0,
  expira_em timestamptz NOT NULL,
  usado_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.sis_codigos_acesso (usuario_id);
CREATE TABLE public.sis_codigos_recuperacao_2fa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES public.sis_usuarios(id),
  codigo_hash text NOT NULL,
  usado_em timestamptz
);
CREATE INDEX ON public.sis_codigos_recuperacao_2fa (usuario_id);
CREATE TABLE public.sis_confirmacoes_2fa (
  token_hash text PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES public.sis_usuarios(id),
  expira_em timestamptz NOT NULL,
  usado_em timestamptz
);
CREATE TABLE public.sis_limites_requisicao (
  chave text PRIMARY KEY,
  janela_inicio timestamptz NOT NULL,
  contagem int NOT NULL
);
-- O segredo (código ou token) só existe cifrado e some no envio ou na falha (R5).
CREATE TABLE public.sis_fila_email (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES public.sis_usuarios(id),
  destino text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('codigo','confirmacao_2fa')),
  secret_enc text,
  pego_em timestamptz,
  enviado_em timestamptz,
  falhou_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CHECK ((enviado_em IS NULL AND falhou_em IS NULL) OR secret_enc IS NULL)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['sis_credenciais','sis_sessoes','sis_codigos_acesso','sis_codigos_recuperacao_2fa',
    'sis_confirmacoes_2fa','sis_limites_requisicao','sis_fila_email']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['sis_credenciais','sis_sessoes','sis_codigos_recuperacao_2fa']
  LOOP
    EXECUTE format('CREATE POLICY do_proprio_usuario ON public.%I FOR ALL
      USING (usuario_id = (SELECT public.sis_usuario_atual()))
      WITH CHECK (usuario_id = (SELECT public.sis_usuario_atual()))', t);
  END LOOP;
END $$;
-- Só chaves HMAC e contadores, sem dado pessoal (única exceção do ADR-002).
CREATE POLICY aberta ON public.sis_limites_requisicao FOR ALL USING (true) WITH CHECK (true);

GRANT SELECT ON public.sis_credenciais TO lida_app;
GRANT UPDATE (senha_hash, totp_segredo_cifrado, totp_ativo_em, totp_ultimo_passo) ON public.sis_credenciais TO lida_app;
GRANT SELECT, INSERT, UPDATE ON public.sis_sessoes TO lida_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sis_codigos_recuperacao_2fa TO lida_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sis_limites_requisicao TO lida_app;

-- O que o lida_auth alcança, e só pelas funções abaixo.
GRANT SELECT, INSERT ON public.sis_usuarios TO lida_auth;
GRANT SELECT, INSERT ON public.sis_credenciais TO lida_auth;
GRANT SELECT ON public.sis_membros TO lida_auth;
GRANT SELECT, INSERT, UPDATE ON public.sis_codigos_acesso, public.sis_confirmacoes_2fa, public.sis_fila_email TO lida_auth;
CREATE POLICY auth_le ON public.sis_usuarios FOR SELECT TO lida_auth USING (true);
CREATE POLICY auth_cria ON public.sis_usuarios FOR INSERT TO lida_auth WITH CHECK (true);
CREATE POLICY auth_le ON public.sis_credenciais FOR SELECT TO lida_auth USING (true);
CREATE POLICY auth_cria ON public.sis_credenciais FOR INSERT TO lida_auth WITH CHECK (true);
CREATE POLICY auth_le ON public.sis_membros FOR SELECT TO lida_auth USING (true);
CREATE POLICY auth_tudo ON public.sis_codigos_acesso FOR ALL TO lida_auth USING (true) WITH CHECK (true);
CREATE POLICY auth_tudo ON public.sis_confirmacoes_2fa FOR ALL TO lida_auth USING (true) WITH CHECK (true);
CREATE POLICY auth_tudo ON public.sis_fila_email FOR ALL TO lida_auth USING (true) WITH CHECK (true);

-- ===== funções do lida_auth: todo objeto com schema (A3) =====
CREATE FUNCTION public.sis_usuario_por_email(p_email text) RETURNS TABLE (usuario_id uuid, senha_hash text)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.id, c.senha_hash FROM public.sis_usuarios u JOIN public.sis_credenciais c ON c.usuario_id = u.id
   WHERE u.email = lower(p_email)
$$;

-- Mesma resposta (nada) para CPF inexistente ou sem destino.
CREATE FUNCTION public.sis_emitir_codigo(p_cpf_hmac text, p_codigo_hmac text, p_secret_enc text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_usuario uuid; v_destino text;
BEGIN
  SELECT c.usuario_id, c.destino_codigo INTO v_usuario, v_destino FROM public.sis_credenciais c WHERE c.cpf_hmac = p_cpf_hmac;
  IF v_destino IS NULL THEN RETURN; END IF;
  -- Limite por destino: 5 por hora.
  IF (SELECT count(*) FROM public.sis_fila_email f
       WHERE f.destino = v_destino AND f.tipo = 'codigo' AND f.criado_em > now() - interval '1 hour') >= 5 THEN RETURN; END IF;
  UPDATE public.sis_codigos_acesso SET usado_em = now() WHERE usuario_id = v_usuario AND usado_em IS NULL;
  INSERT INTO public.sis_codigos_acesso (usuario_id, codigo_hmac, expira_em)
    VALUES (v_usuario, p_codigo_hmac, now() + interval '10 minutes');
  INSERT INTO public.sis_fila_email (usuario_id, destino, tipo, secret_enc) VALUES (v_usuario, v_destino, 'codigo', p_secret_enc);
END $$;

-- Conta a tentativa antes de comparar; o update trava a linha, então tentativas paralelas fazem fila.
CREATE FUNCTION public.sis_conferir_codigo(p_cpf_hmac text, p_codigo_hmac text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v record;
BEGIN
  UPDATE public.sis_codigos_acesso a SET tentativas = a.tentativas + 1
    FROM public.sis_credenciais c
   WHERE c.cpf_hmac = p_cpf_hmac AND a.usuario_id = c.usuario_id
     AND a.usado_em IS NULL AND a.expira_em > now() AND a.tentativas < 5
  RETURNING a.id, a.usuario_id, a.codigo_hmac, a.tentativas INTO v;
  IF v.id IS NULL THEN RETURN NULL; END IF;
  IF v.codigo_hmac = p_codigo_hmac THEN
    UPDATE public.sis_codigos_acesso SET usado_em = now() WHERE id = v.id;
    RETURN v.usuario_id;
  END IF;
  IF v.tentativas >= 5 THEN UPDATE public.sis_codigos_acesso SET usado_em = now() WHERE id = v.id; END IF;
  RETURN NULL;
END $$;

-- RH cria o acesso de colaborador. Identidade já existente é reaproveitada sem trocar o destino (R7).
CREATE FUNCTION public.sis_vincular_acesso(p_cpf_hmac text, p_nome text, p_destino text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_usuario uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.sis_membros m
                  WHERE m.organizacao_id = public.sis_organizacao_atual() AND m.usuario_id = public.sis_usuario_atual()
                    AND m.ativo AND m.papel = 'rh') THEN
    RAISE EXCEPTION 'só RH cria acesso de colaborador' USING ERRCODE = '42501';
  END IF;
  SELECT c.usuario_id INTO v_usuario FROM public.sis_credenciais c WHERE c.cpf_hmac = p_cpf_hmac;
  IF v_usuario IS NOT NULL THEN RETURN v_usuario; END IF;
  v_usuario := gen_random_uuid();
  INSERT INTO public.sis_usuarios (id, nome) VALUES (v_usuario, p_nome);
  INSERT INTO public.sis_credenciais (usuario_id, cpf_hmac, destino_codigo) VALUES (v_usuario, p_cpf_hmac, p_destino);
  RETURN v_usuario;
END $$;

CREATE FUNCTION public.sis_criar_confirmacao_2fa(p_token_hash text, p_secret_enc text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_destino text;
BEGIN
  SELECT u.email INTO v_destino FROM public.sis_usuarios u WHERE u.id = public.sis_usuario_atual();
  IF v_destino IS NULL THEN RETURN; END IF;
  UPDATE public.sis_confirmacoes_2fa SET usado_em = now() WHERE usuario_id = public.sis_usuario_atual() AND usado_em IS NULL;
  INSERT INTO public.sis_confirmacoes_2fa (token_hash, usuario_id, expira_em)
    VALUES (p_token_hash, public.sis_usuario_atual(), now() + interval '60 minutes');
  INSERT INTO public.sis_fila_email (usuario_id, destino, tipo, secret_enc)
    VALUES (public.sis_usuario_atual(), v_destino, 'confirmacao_2fa', p_secret_enc);
END $$;

CREATE FUNCTION public.sis_usar_confirmacao_2fa(p_token_hash text, p_consumir boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE public.sis_confirmacoes_2fa SET usado_em = CASE WHEN p_consumir THEN now() END
   WHERE token_hash = p_token_hash AND usuario_id = public.sis_usuario_atual() AND usado_em IS NULL AND expira_em > now();
  RETURN FOUND;
END $$;

CREATE FUNCTION public.sis_fila_pegar() RETURNS TABLE (id uuid, destino text, tipo text, secret_enc text)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE public.sis_fila_email f SET pego_em = now()
   WHERE f.id IN (SELECT x.id FROM public.sis_fila_email x
                   WHERE x.enviado_em IS NULL AND x.falhou_em IS NULL
                     AND (x.pego_em IS NULL OR x.pego_em < now() - interval '1 minute')
                   ORDER BY x.criado_em LIMIT 20 FOR UPDATE SKIP LOCKED)
  RETURNING f.id, f.destino, f.tipo, f.secret_enc
$$;

CREATE FUNCTION public.sis_fila_concluir(p_id uuid, p_enviado boolean) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  UPDATE public.sis_fila_email SET secret_enc = NULL,
         enviado_em = CASE WHEN p_enviado THEN now() END, falhou_em = CASE WHEN NOT p_enviado THEN now() END
   WHERE id = p_id
$$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['sis_usuario_por_email(text)','sis_emitir_codigo(text,text,text)','sis_conferir_codigo(text,text)',
    'sis_vincular_acesso(text,text,text)','sis_criar_confirmacao_2fa(text,text)','sis_usar_confirmacao_2fa(text,boolean)',
    'sis_fila_pegar()','sis_fila_concluir(uuid,boolean)']
  LOOP
    EXECUTE 'REVOKE ALL ON FUNCTION public.' || f || ' FROM PUBLIC';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.' || f || ' TO lida_app';
  END LOOP;
END $$;
