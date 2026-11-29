# ADR-002 — Estrutura do código, autenticação e padrão de RLS

- Data: 28/11/2026 · Status: **Aceito pelo Carlos em 29/11/2026 (DEC-034)**, com checklist estrutural (`docs/controle/checklists/E-ADR-002.md`); dba e seguranca-lgpd aprovaram com ressalvas, já incorporadas. P1, P2 e P5 decididos; P3 decidido com condição (DEC-035) · Decisões relacionadas: DEC-022, DEC-025, DEC-026 (Proposta), DEC-027, DEC-031, DEC-032, DEC-033, DEC-034, DEC-035, ADR-001

## Contexto
A Entrega 1 (DEC-028) cobre REQ-NUC-001 a 008: grupo e empresas, obras, cargos, pessoas e vínculos, histórico, login e perfis, auditoria e LGPD. RNF-04 exige isolamento por conta desde o primeiro dia e RNF-02 exige acesso por papel e auditado. A DEC-025 manda seguir "o mesmo padrão de RLS do CRM". A DEC-026 (monorepo `apps/lida-*`, `packages/core`) ainda é proposta, e a base comum será extraída depois. Hoje o repositório tem só `scripts/db.mjs` e `scripts/db-check.mjs` (ADR-001: papéis `lida` e `lida_app`, bancos `lida_dev` e `lida_test`).

Referência: CRM Trium, HEAD e16236f, só leitura. Os padrões citados abaixo foram conferidos no código, não na memória.

Revisões: DBA (ressalvas 1 a 11) e seguranca-lgpd (R1 a R22), ambos em 28/11/2026, pareceres integrais no fim. As ressalvas que bloqueiam a Entrega 1 estão no corpo; as que valem "antes de dado real" estão em "Pendências antes de dado real".

## Decisão

### 1. Estrutura do código
- npm workspaces, como o CRM (`package.json` da raiz: `"workspaces": ["apps/*"]`), já com os nomes da DEC-026 para que a futura mudança para o monorepo seja só mover pastas:
```
apps/lida-api/   src/{base,modulos,conectores,lib}, prisma/{schema.prisma,migrations,seed.ts,as-owner.ts}, test/
apps/lida-web/   src/{base,areas/colaborador (PWA),areas/portal (RH/gestor),components,lib}
packages/        vazio até a DEC-026 ser aprovada (não criar ui/core antes)
scripts/         db.mjs, db-check.mjs (ADR-001)
```
- **O que vira base comum fica separado desde já.** `apps/lida-api/src/base/` reúne auth, sessão, organizações, membros/papéis, auditoria, escopo do banco e limite de tentativas. `src/modulos/` traz o que é da Lida (empresas, obras, cargos, pessoas, vínculos, histórico). Regra com teste estrutural: `base/` nunca importa `modulos/`. No banco, o prefixo da tabela diz quem é o dono, como no CRM (`docs/14-banco-de-dados.md`, "Convenções": `sis_` núcleo, `crm_` módulo, "módulos novos ganham o seu"). Decidido: `sis_` para a base e `rh_` para a Lida (P2, DEC-034).
- **Tenant = organização (o grupo); empresa = CNPJ dentro dela.** É a mesma divisão do CRM ("'empresa' fica livre para o CNPJ dentro dela", `docs/14`), e casa com o REQ-NUC-001.
- **Camadas da API**, as mesmas do CRM (`docs/02-arquitetura.md`, "Pastas": rotas, regras em `domain`, auth em `auth`):
  - rotas: HTTP, validação com zod, portão de papel/tela;
  - serviços: regra de negócio e **escopo**;
  - acesso a dados: o Prisma passa pelo `db.ts` com escopo (abaixo). Não haverá camada de repositório própria, assim como no CRM.
- **Conectores** em `src/conectores/<contrato>/`: o contrato (`FontePonto`, `FontePagamentos`, `CanalCodigo`) com implementações `arquivo-*`, `email` e `fake`, escolhidas num registro. O padrão é o do CRM em `src/channels/provider.ts`, `fake.ts` e `registry.ts` (`setChannelProvider(fakeChannel)` em `test/setup.ts`). Regra e tela só conhecem o contrato. O conector `fake` nunca loga o código nem o destino (R5).
- **Testes** com vitest em `apps/lida-api/test/`:
  - unidade, sem banco;
  - integração contra `lida_test`, limpando as tabelas antes de cada teste com o dono sem superusuário (CRM `test/setup.ts`, `TRUNCATE ... RESTART IDENTITY CASCADE`; exceção da auditoria e do histórico na seção 3);
  - RLS com um cliente conectado como `lida_app` que grava o escopo à mão (CRM `test/rls-isolamento.test.ts`, função `as()`).
- **Recursos de teste só em teste (R2):** desligar o 2FA, a caixa de e-mail falsa (`/api/dev/mailbox`) e o captcha de teste só existem com `NODE_ENV=test` ou `VITEST`. **Não** se herda do CRM `mfaOffForHomolog()` nem `MFA_ENFORCED=false` fora de produção. Teste estrutural cobre (teste 18).

### 2. Autenticação
- **Sessão (herdada do CRM, `src/auth/tokens.ts` e `sessions.ts`)**:
  - JWT de acesso curto (15 min), só em cookie HttpOnly e SameSite=Lax (`lida_at`);
  - refresh em cookie com `path=/api/auth` (`lida_rt`). O hash do refresh fica numa tabela de sessões, que troca o token a cada uso; token antigo que volta derruba todas as sessões da pessoa ("Token já trocado ou revogado voltando = possível roubo");
  - **prazo absoluto (R1, diverge do CRM):** no CRM, `rotateSession` regrava `expiresAt` a cada rotação, e sessão em uso nunca vence. Na Lida a sessão ganha `expira_absoluto_em`, gravado na criação e nunca alterado. A rotação só renova o prazo de inatividade (se houver), limitado ao absoluto. A recusa compara o `now()` do banco com os dois prazos;
  - o usuário e a sessão são recarregados do banco **a cada requisição** (`middleware.ts`, `loadUserFromToken`: "desativar ou sair vale na hora"). O papel vem do banco (`sis_membros`), nunca do token nem do corpo da requisição;
  - "Sair" revoga a sessão no servidor, não só apaga o cookie;
  - CSRF: o cabeçalho `x-requested-with: lida-web` é obrigatório em toda escrita (`requireCsrfHeader`). A web chama com `credentials: 'include'` (CRM `apps/web/src/lib/api.ts`). CORS, cookies `__Host-` e CSP estão em "Pendências antes de dado real" (R13).
- **Duração (diverge do CRM, que usa refresh de 7 dias para todos)**: segue o REQ-NUC-006. O refresh do colaborador vale 30 dias e o do RH/gestor/admin, 8 horas, ambos **absolutos** (P5, DEC-034; durações ainda a validar com a Aminadabe). As durações ficam em configuração por perfil, não espalhadas pelo código.
- **RH, gestor e administrador**: e-mail + senha + TOTP obrigatório, como o CRM:
  - a regra fica num lugar só (`src/auth/mfa.ts`, `mfaRequiredFor`), e um portão no servidor bloqueia tudo até o 2FA ser ligado e conferido (`requireFirstAccessDone`, `MFA_SETUP_REQUIRED`). Fora de teste, nenhuma variável desliga essa regra (R2);
  - **cadastro do 2FA com confirmação por e-mail (R8):** herdado de `mfa-confirmation.ts` do CRM. Link de 60 min, uso único, consumido ao ligar o 2FA; sem o link, o cadastro é recusado;
  - 10 códigos de recuperação de 80 bits, guardados só como hash;
  - um código TOTP não vale duas vezes (`totpLastStep`);
  - o segredo do 2FA fica cifrado no banco (`lib/crypto.ts`, chave `AUTH_SECRETS_KEY`);
  - ações sensíveis pedem o código de novo se a última confirmação tiver mais de 15 min (`assertRecentMfa`): exportar dados do titular, mudar papel ou escopo, trocar e-mail ou destino do código de outra pessoa (R7) e, se existir, zerar 2FA (P9).
- **Senha**: hash fictício quando a conta não existe, para o tempo de resposta não revelar quem tem conta (`auth/routes.ts`, `DUMMY_HASH`). Algoritmo e custo ficam num parâmetro só (`lib/password.ts`), com rehash no login quando o parâmetro muda. bcrypt custo 10 é o mínimo aceito; a escolha final (argon2id ou bcrypt 12) e a regra de senha são o P10.
- **Colaborador**: CPF + código de uso único, sem senha. O envio fica atrás do conector `CanalCodigo`:
  - a primeira implementação é **por e-mail**, a alternativa já prevista no RISK-015, e vale **só durante o desenvolvimento** (P3, DEC-035). Antes do piloto, a v1 ganha o caminho do código de ativação entregue pelo RH para quem não tem e-mail (P4). SMS e WhatsApp entram depois como outra implementação do mesmo contrato;
  - o código tem 6 dígitos e vale 10 min. O banco guarda só o **HMAC** do código (`AUTH_HMAC_KEY`, prefixo `codigo:`), nunca SHA-256 puro: 10^6 valores se revertem em milissegundos (DBA 9, R4). O consumo é um update condicional, de uso único (padrão de `auth/password.ts`, `UPDATE ... WHERE usado_em IS NULL AND expira_em > now() RETURNING`). Pedir um código novo invalida os anteriores;
  - **tentativas (R3):** no máximo 5 tentativas erradas por código; na 5ª o código é invalidado, e nem o certo vale depois. Soma-se limite de conferência por usuário (ordem de 10/h) e por IP, e limite de pedido por CPF, por destino e por IP, todos `failClosed`. Os números exatos ficam com o Dev, documentados em `lib/rate-limit`;
  - **resposta idêntica (R3):** a resposta e o caminho no banco são os mesmos para CPF inexistente, sem e-mail, desligado ou bloqueado (padrão do `forgot` do CRM, com transação fictícia);
  - **código na fila (R5):** o código em claro só existe no item da fila de e-mail, cifrado (`secret_enc`, AES-GCM com `AUTH_SECRETS_KEY`, padrão de `email/outbox.ts` do CRM) e apagado no envio ou na falha definitiva, com `CHECK` no banco. O e-mail não leva CPF nem nome completo, e o código não vai no assunto.
- **Colaborador sem e-mail (R11, regra escrita):** o Carlos escolheu a alternativa (DEC-035): **código de ativação gerado pelo RH e entregue em mãos**, obrigatório antes do piloto. O desenho dele (validade, quem entrega, como renova quando a sessão vence, auditoria) passa pela trilha E antes de ser implementado. Até lá, **sem e-mail não há acesso**. São proibidos em qualquer caso:
  - CPF + data de nascimento, matrícula ou qualquer dado que RH, gestor ou contabilidade conheçam;
  - e-mail compartilhado da obra;
  - código enviado ao gestor ou ao encarregado;
  - conta compartilhada;
  - senha fixa definida pelo RH.
- **Chaves (R4, diverge do CRM, que usa `env.jwtSecret` também no `rateLimitKey`):** quatro chaves separadas, fora do banco, em variável de ambiente, cada uma com pelo menos 32 bytes:
  - `JWT_SECRET` (acesso);
  - `JWT_REFRESH_SECRET` (refresh);
  - `AUTH_SECRETS_KEY` (cifra do TOTP e da fila de e-mail);
  - `AUTH_HMAC_KEY` (HMAC do CPF, do código e das chaves de limite, separados por prefixo `cpf:`, `codigo:`, `rl:`).
  - O HMAC do CPF guarda a versão da chave; a rotação recalcula a partir do CPF em claro, que fica na pessoa, dentro do tenant. O `env.ts` recusa subir com chave ausente, curta ou repetida entre duas variáveis.
- **Limite e bloqueio (herdados de `lib/rate-limit.ts`)**:
  - janela fixa no Postgres, contada numa única instrução e com o relógio do banco;
  - a chave é guardada como HMAC (`rl:`), sem e-mail, CPF ou IP em claro;
  - `failClosed` no login, no código e na recuperação.
  - Limites do CRM: login 10/min por IP e 10/15 min por e-mail; 2FA 5/15 min por conta e 20 por IP; recuperação 3/h por e-mail e 10/h por IP. O código do colaborador segue o R3 acima.
- **Recuperação de acesso**:
  - RH/gestor/admin: link por e-mail, com token de 256 bits guardado só como hash SHA-256 (suficiente para 256 bits), válido por 30 min e de uso único. Redefinir a senha derruba todas as sessões (`auth/password.ts`);
  - quem perdeu o app de 2FA usa um código de recuperação. Se não tiver mais nenhum, o caminho depende do P9 (admin zerar 2FA). Se aprovado, só com as condições do R9;
  - o colaborador não tem senha a recuperar: o RH corrige o e-mail de contato, com as regras de troca de destino abaixo.
- **Troca de e-mail de login ou de destino do código (R7) — decisão de desenho:**
  - **A identidade de login continua global** (`sis_usuarios` única, filiação por `sis_membros`, como no CRM), e **só o titular troca a própria credencial quando ele tem filiação ativa em outro tenant.** O RH ou admin de uma organização só altera e-mail ou destino de quem tem filiação ativa **apenas** na organização dele. A checagem é feita por uma função `SECURITY DEFINER` do `lida_auth` que devolve só verdadeiro/falso, sem revelar qual é a outra organização.
  - **Por quê:** (1) mantém o modelo do CRM, que vai para `packages/core` na DEC-026; identidade por tenant criaria um segundo modelo de usuário antes da base comum e obrigaria o login por CPF a escolher tenant (o mesmo CPF teria duas contas); (2) fecha a tomada de conta entre tenants, que é o risco do R7: o RH de A nunca altera a credencial que dá acesso a B; (3) no piloto há um tenant só, então a restrição não custa nada hoje e o RH do Peniel corrige o e-mail de qualquer colaborador.
  - **Custo aceito:** a partir do segundo tenant, quem tem filiação em dois e perdeu o acesso não tem caminho dentro do app; o procedimento fora da interface é o P17.
  - **Em toda troca, por quem quer que seja:** 2FA recente de quem troca (RH/admin) ou código novo no destino antigo (titular colaborador); confirmação por link no destino novo; derruba **todas** as sessões do titular; aviso ao destino antigo só com link, sem dado pessoal (REQ-SOL-007); evento na auditoria com autor.
- **Desligamento (REQ-NUC-006, R15):**
  - o acesso de RH e gestor nasce da filiação em `sis_membros`, não do vínculo; desligar desativa a filiação e revoga as sessões abertas;
  - o acesso de colaborador é conferido a cada requisição pelo vínculo ativo; com vínculos simultâneos, o acesso continua enquanto um estiver ativo;
  - se o dia do desligamento ainda dá acesso, e em que fuso, é o P14 (padrão proposto pela segurança: nega a partir do dia seguinte).
- **Dado pessoal fora de URL, log e erro (R14, CLAUDE.md §5.5):**
  - busca por CPF ou e-mail só no corpo de um POST, nunca na URL ou em query string;
  - o logger mascara `cookie`, `authorization`, `cpf`, `email`, `codigo`, `senha`, `token` e `recoveryCode`, inclusive em `console.error`;
  - a resposta de erro não devolve a entrada do zod nem o `meta` do Prisma.
- **Auditoria de login (REQ-NUC-007)** registra:
  - eventos: `login`, `login_falhou` (só se a conta existe, como no CRM), `codigo_enviado`, `codigo_falhou`, `mfa_bloqueado`, `mfa_recuperacao_usada`, `mfa_cadastrado`, `mfa_zerado` (se o P9 aprovar), `senha_redefinida`, `email_alterado`, `destino_alterado`, `logout`, `sessao_revogada`;
  - de cada evento: autor, IP, dispositivo (user-agent cortado) e data/hora (IP completo ou reduzido: P12);
  - nunca CPF, e-mail, código ou senha no registro nem no log.

### 3. Padrão de RLS
- **Coluna e contexto**: herdados do CRM atual. A coluna de tenant é `organizacao_id` em toda tabela de negócio e é preenchida sozinha por `DEFAULT sis_organizacao_atual()`, que lê `current_setting('app.organizacao_id', true)` (migração `20261109120000_banco_em_portugues`, linhas 740-746). O nome físico `organizacao_id` foi decidido no P1 (DEC-034), e o CLAUDE.md, o checklist e os subagentes passaram a usá-lo.
- **Tenant por operação**: copiado de `src/db.ts` e `src/lib/scope.ts`:
  - o middleware põe `{organizacao, usuario}` num `AsyncLocalStorage`;
  - um Proxy do Prisma abre uma transação curta por operação e roda `set_config('app.organizacao_id', ..., true)` e `set_config('app.usuario_id', ..., true)` antes de executar. O valor vale só naquela transação, então é seguro com pool de conexões;
  - `$transaction` só é aceito na forma com função;
  - sem escopo, a consulta volta vazia (falha fechada). Na prática o Proxy roda a consulta direto, fora de transação, e a variável da conexão está vazia: depois de qualquer transação que gravou o escopo com `true`, o valor volta a `''` no COMMIT ou no ROLLBACK, e `nullif(..., '')` vira NULL (provado no parecer, A1/A2). Tabela de organização volta com 0 linhas e insert é recusado, porque o `DEFAULT` vira NULL (B4/B5);
  - essa falha fechada só vale se **ninguém gravar o escopo na sessão**: `set_config(..., false)` ou `SET app.…` sem `LOCAL` contamina a conexão, e a próxima requisição que pegar essa conexão do pool lê o tenant de outra (provado, A3). Um teste estrutural proíbe as duas formas no código;
  - dentro de `prisma.$transaction(async (tx) => …)` só se usa o `tx`. Chamar o `prisma` global ali abre outra transação em outra conexão: fica fora da atomicidade e, com pool pequeno, pode travar esperando conexão. Também vira teste estrutural;
  - cada operação custa BEGIN + `set_config` + consulta + COMMIT. Em localhost e no mesmo servidor é desprezível; importações longas usam um `$transaction` explícito, com `timeout` próprio (o padrão do Prisma é 5 s);
  - a falha fechada não protege as tabelas sem tenant: por isso elas têm política por usuário (abaixo);
  - trabalhos fora de requisição (importações) entram no escopo por conta própria (`scopedByTenant`).
- **Papéis (ADR-001, com o ajuste do DBA 7 / R20)**:
  - `lida_dono`, **novo**, dono dos bancos `lida_dev`/`lida_test`, do schema `public`, das tabelas e das migrações: `NOSUPERUSER NOCREATEROLE NOBYPASSRLS`, igual ao dono de homologação e produção (DEC-025). Roda migração e seed (padrão `prisma/as-owner.ts`: `OWNER_DATABASE_URL`). **Nunca** é usado pela aplicação. No local, o `prisma migrate dev` precisa de banco sombra: `CREATEDB` só no local ou `shadowDatabaseUrl`; em produção só `migrate deploy`;
  - `lida`, o usuário do `initdb` do `embedded-postgres`, continua superusuário e fica só como administrador do cluster local; não roda migração, seed nem teste;
  - `lida_app`, a aplicação, tem `SELECT/INSERT/UPDATE/DELETE`, sem TRUNCATE, DDL nem BYPASSRLS (GRANTs e `ALTER DEFAULT PRIVILEGES` como em `20261017130000_rls_tenant`);
  - `lida_auth`, **novo**, `NOLOGIN`, sem BYPASSRLS, dono só das funções de autenticação anteriores à sessão (abaixo). `EXECUTE` dessas funções só para o `lida_app`, revogado de `PUBLIC`;
  - **Não haverá papel com BYPASSRLS** na Entrega 1. No CRM, `crm_platform` existe para o painel do operador, o expurgo e o webhook (`src/db-platform.ts`), e a Lida não tem nenhum dos três agora. Se precisar, abre-se um novo ADR;
  - o `embedded-postgres` local escuta só em `localhost` (`listen_addresses`), com teste (R20).
- **Política padrão** em toda tabela: `ENABLE` + `FORCE ROW LEVEL SECURITY` e `isolamento_organizacao FOR ALL USING (organizacao_id = (SELECT sis_organizacao_atual())) WITH CHECK (mesmo)`. Toda FK entre tabelas da organização é composta, `(organizacao_id, id)` (CRM `docs/14`, "Organizações não se misturam"). As migrações são escritas em SQL à mão, com o caminho de volta no cabeçalho ou num arquivo ao lado, fora de `migration.sql` (como em `rls_tenant`), e esse caminho é testado (teste 19). Migração sem volta automática exige `pg_dump` antes e o plano escrito no cabeçalho (DBA 8).
- **Detalhes de banco da política padrão (acrescentado pelo DBA)**:
  - a FK composta não é enfeite: a checagem de chave estrangeira **ignora a RLS**. Com FK só por `id`, o tenant A grava um vínculo apontando para a pessoa de B e o banco aceita (provado, B8); com a FK composta, recusa (B9);
  - custo: cada tabela-pai ganha `UNIQUE (organizacao_id, id)` além da PK, e cada filha um índice `(organizacao_id, <fk>_id)` (o CRM indexa toda FK, `docs/14`, "Índices"). No volume do piloto (~85 pessoas) é irrelevante;
  - `ON DELETE NO ACTION` ou `RESTRICT` nas FKs compostas, nunca `SET NULL` sem lista de colunas (anularia o `organizacao_id`) nem `CASCADE` em pessoa, vínculo e histórico;
  - toda unicidade de negócio inclui a organização: `UNIQUE (organizacao_id, cpf)` na pessoa e `(organizacao_id, cnpj)` na empresa (REQ-NUC-001/004). Índices de busca começam por `organizacao_id`, porque a RLS acrescenta esse filtro a toda consulta;
  - `sis_organizacao_atual()` e `sis_usuario_atual()` são `LANGUAGE sql STABLE PARALLEL SAFE` com `nullif(..., '')::uuid`, e a política usa `(SELECT sis_organizacao_atual())`, que o Postgres calcula uma vez por consulta (InitPlan, B10b);
  - no Prisma: `@default(dbgenerated("sis_organizacao_atual()"))`, `@@unique([organizacaoId, id])` e relações com `fields: [organizacaoId, pessoaId]`. Política, gatilho e função não existem no `schema.prisma`: nunca usar `prisma db push`; as migrações nascem com `prisma migrate dev --create-only` e o SQL é completado à mão. Quem garante que nada se perdeu são os testes de catálogo (seção 4);
  - `ALTER DEFAULT PRIVILEGES` só vale para objetos criados pelo papel que o executou: toda migração roda com o mesmo dono (`lida_dono`). O `lida_app` não tem privilégio nenhum em `_prisma_migrations`.
- **Tabelas sem tenant (DBA 2 + R6, diverge do CRM, que usa `USING (true)` nelas)**. Identidade e sessão não pertencem a uma organização, mas o banco não fica aberto: com `USING (true)`, um `SELECT` sem `where` pelo `lida_app` listaria as contas de todos os tenants (DBA). Regra:
  - `sis_usuarios` (identidade, sem credencial): `FOR ALL TO lida_app USING (id = sis_usuario_atual() OR id IN (membros da organização da sessão))`, e `FOR SELECT TO lida_auth USING (true)` (provado, B16/B17);
  - `sis_credenciais`, **separada** de `sis_usuarios`: `senha_hash`, `totp_segredo_cifrado`, `totp_ultimo_passo`, HMAC do CPF (com versão da chave) e destino do código. Política `usuario_id = sis_usuario_atual()` para o `lida_app`; o RH não lê credencial de ninguém, só aciona as trocas pelas funções do `lida_auth`;
  - `sis_sessoes`, `sis_codigos_acesso` e `sis_codigos_recuperacao_2fa`: `usuario_id = sis_usuario_atual()` para o `lida_app`;
  - `sis_redefinicoes_senha` e o link de confirmação do 2FA: sem política para o `lida_app`; só pelas funções do `lida_auth`;
  - `sis_limites_requisicao` é a **única** com `USING (true)`, com justificativa escrita: guarda só chaves HMAC e contadores, sem dado pessoal;
  - `sis_organizacoes`: leitura só da organização da sessão e das organizações de que o usuário é membro ativo (no CRM é `USING (true)` e qualquer tenant lista nome e documento dos outros);
  - **funções do `lida_auth`:** toda leitura feita antes de existir `app.usuario_id` (login por e-mail, emissão e conferência do código por HMAC do CPF, redefinição de senha, rotação do refresh, link de confirmação do 2FA, checagem de filiação em outro tenant do R7) passa por uma função `SECURITY DEFINER` do `lida_auth`, com `SET search_path = public, pg_temp`, sem `row_security=off`, que recebe o hash/HMAC e devolve o mínimo. Exemplos de contrato: `sis_usuario_por_email(text)` devolve só id e `senha_hash` (não achou → a API compara com `DUMMY_HASH`); `sis_emitir_codigo(cpf_hmac, ...)` grava o código e o item da fila sem devolver o destino; `sis_consumir_codigo(cpf_hmac, codigo_hmac)` conta a tentativa e devolve o usuário ou nada; `sis_consumir_redefinicao(token_hash)`. A lista final fica com o Dev, e cada função tem teste;
  - para o login por CPF, `sis_credenciais` guarda só o **HMAC do CPF** (`AUTH_HMAC_KEY`, prefixo `cpf:`). O CPF em claro fica na pessoa, dentro do tenant: o CPF tem só cerca de 10^9 valores válidos, e um hash sem chave se reverte por força bruta.
- **`sis_membros` (DBA 1 com o ajuste da segurança)**: política do CRM (`isolamento_membro`: a organização da sessão, ou o próprio usuário para escolher a organização), mais um gatilho `BEFORE INSERT OR UPDATE OR DELETE` em `sis_membros` e na tabela de escopo de empresas do membro. O gatilho recusa quando:
  - quem age (`sis_usuario_atual()`) não é administrador ativo da organização e altera papel ou escopo, ou insere filiação de RH ou admin;
  - alguém altera o próprio papel, escopo ou filiação;
  - a operação remove, rebaixa ou desativa o último administrador ativo da organização;
  - exceção: desativar a filiação de colaborador ou gestor no desligamento pode ser feito por RH ou admin ativos; a de admin, só por outro admin.
  - Migração e seed passam pela exceção só por `current_user` ser o dono (`lida_dono`), **nunca** por variável de sessão que a aplicação consiga gravar.
  - Limite aceito (P16): uma API comprometida que grave outro `app.usuario_id` passa por este gatilho e pela política restritiva.
- **Escopo além do tenant**:
  - **No banco (RLS)**:
    - o isolamento por organização em tudo;
    - mais uma política **RESTRICTIVE** nas tabelas de dado sensível (bancários e dependentes, REQ-NUC-004). Ela só libera o próprio titular (`usuario_id = sis_usuario_atual()`) ou membro com papel RH cujo escopo inclua a empresa do vínculo; se o admin sem papel de RH também passa é o P8 (pareceres recomendam que não). O papel é lido de `sis_membros` dentro da política, nunca de uma variável que a aplicação grava. Isto **diverge do CRM**, que só isola por organização no banco: o vazamento de dado sensível de RH é o pior caso da LGPD e merece uma segunda trava independente do código.
    - **Como a função é definida (DBA):** `rh_pode_ver_sensivel(pessoa_id)` em `LANGUAGE sql STABLE`, **SECURITY INVOKER** e `SET search_path = public, pg_temp`. Ela lê `sis_membros` (e o escopo de empresas do membro) com a RLS de quem chama, e a linha do próprio membro na organização da sessão é visível pela `isolamento_membro`. Não há recursão enquanto a política de `sis_membros` não ler tabela sensível (provado, B10/B11). **Não** usar `SECURITY DEFINER` com `SET row_security = off`, padrão de algumas funções do CRM: com dono sem superusuário e sem BYPASSRLS (DEC-025), a função dá erro "query would be affected by row-level security policy" (provado, B3; é o "Bloqueador 26" do CRM, migração `conta_compartilhada_sem_rls`).
    - **Limites desta trava:** o usuário vem de `app.usuario_id`, que a API grava; ela protege contra o `where` esquecido, não contra a API comprometida (P16). A autopromoção em `sis_membros` (B12/B13) fica fechada pelo gatilho acima.
    - Desempenho: a função não é embutida no plano (tem `SET search_path`) e roda por linha (B10b). No piloto é irrelevante; se crescer, troca-se por `pessoa_id = ANY ((SELECT rh_pessoas_sensiveis_visiveis()))`, calculado uma vez por consulta.
    - As tabelas sensíveis (bancários, dependentes) só nascem junto com o ADR de cifragem (P15): política restritiva e cifragem entram na mesma migração.
  - **Na camada de serviço**, num módulo único `escopo.ts`: gestor só vê pessoas de que é gestor do vínculo ou responsável pela obra de uma alocação ativa; RH só vê empresas do seu escopo; colaborador só vê a si mesmo. A mesma regra vale para listagem, rota `:id`, exportação e relatório, como em `src/domain/visibility.ts` ("Uma regra só para listagem, rota :id e tempo real").
  - **404 em todo lugar (R15):** pessoa fora do escopo responde **404** em GET, PATCH, POST e DELETE, inclusive nos ids filhos (vínculo, histórico, alocação), com corpo idêntico ao de id inexistente. Busca, autocompletar, contadores e painéis não revelam a pessoa. O escopo do RH por empresa segue a mesma regra.
  - Por que essa divisão: o escopo do gestor depende de datas (vínculo vigente, alocação ativa) e muda por papel. Levá-lo para políticas em todas as tabelas deixaria cada consulta mais lenta e difícil de testar, e criaria um segundo modelo diferente do CRM antes da base comum. O tenant e o dado sensível, onde o erro é mais caro, ficam no banco.
- **Auditoria imutável** (`sis_auditoria`), com base no CRM:
  - só há política de `INSERT` e de `SELECT`; sem política de UPDATE/DELETE, o `lida_app` não acha linha para alterar (B18);
  - **leitura restrita (R17):** `SELECT` só para membro com papel RH ou admin na organização (lido de `sis_membros`) e, para os demais, só as próprias ações. O filtro fino por tela continua na API;
  - **insert com tenant amarrado (diverge do CRM):** no CRM a política de insert é `WITH CHECK (true)`, e o tenant A consegue gravar um registro com o `organizacao_id` de B, forjando auditoria de outro cliente (provado, B15). Na Lida: `organizacao_id = (SELECT sis_organizacao_atual())` e `ator_id IS NULL OR ator_id = (SELECT sis_usuario_atual())`; `organizacao_id IS NULL` só é aceito quando `ator_id IS NULL` **e** a ação está na lista fechada de eventos de login (R17), para o login que falhou e ainda não tem tenant;
  - um gatilho `BEFORE UPDATE OR DELETE` recusa a operação até para o dono e para o superusuário (B20/B21). **Correção:** no CRM (`sis_auditoria_somente_insercao`, migração `banco_em_portugues`, linha 2307; gatilho na linha 2531) o gatilho recusa sempre o UPDATE, mas **permite o DELETE do que passou de 6 meses**. Na Lida o gatilho recusa **todo** DELETE até o ADR do expurgo (P13);
  - gatilho de linha não pega `TRUNCATE`: o dono trunca a tabela mesmo com o gatilho acima (provado, B22). Soma-se um gatilho `BEFORE TRUNCATE ... FOR EACH STATEMENT` que recusa (B23). Os testes limpam as tabelas com `TRUNCATE`, então a limpeza dos testes pula `sis_auditoria` e o histórico, ou desliga esses gatilhos só no `lida_test` dentro da própria limpeza;
  - o dono das tabelas ainda pode `DROP TRIGGER` ou `DISABLE TRIGGER`. Isso só acontece por migração, que passa pelo checklist estrutural;
  - não há FK nos ids citados (o registro precisa sobreviver ao que cita);
  - o registro guarda **o quê** mudou (tabela, campo, id), nunca o valor de dado sensível (bancário, dependente, documento);
  - ver um dado sensível grava o registro **antes** de entregar a resposta (`auditStrict`); se o insert falhar, o dado não é entregue;
  - os helpers de auditoria e de limite nascem com a opção de não gravar IP, para a ouvidoria (R19, DEC-029).
- **Histórico de movimentações (REQ-NUC-005) imutável**, no mesmo padrão: políticas só de INSERT e SELECT, gatilhos `BEFORE UPDATE OR DELETE` e `BEFORE TRUNCATE` que recusam, e correção é um novo registro que aponta o anterior (acrescentado pelo DBA: o REQ-NUC-005 exige e o texto original não cobria).

### 4. Testes obrigatórios do checklist estrutural
Todos rodam em `lida_test`, com o dono sem superusuário (`lida_dono`) e o `lida_app`; nenhum usa o `lida` superusuário. A origem de cada item está entre parênteses.

1. **Papéis** (orig. 1, R20): `lida_app`, `lida_dono` e `lida_auth` com `rolsuper=false` e `rolbypassrls=false`; `lida_auth` com `rolcanlogin=false`; nenhuma tabela `sis_`/`rh_` sem `relrowsecurity` e `relforcerowsecurity`; `TRUNCATE` e `DISABLE ROW LEVEL SECURITY` recusados ao `lida_app` (CRM `rls-isolamento.test.ts`, primeiro caso); `lida_app` sem privilégio em `_prisma_migrations` e sem ser dono de objeto nenhum.
2. **Sem escopo** (orig. 2 e 12): 0 linhas em toda tabela de negócio e insert recusado, inclusive na conexão do pool que acabou de servir o tenant A.
3. **Tenant A não lê B** (orig. 3): com o `where` esquecido de propósito; com busca por id; com insert usando o id de B (recusado pelo `WITH CHECK`); com update ou delete cruzado (0 linhas).
4. **Catálogo** (orig. 4 e 10, DBA 5): toda tabela com coluna de organização tem `isolamento_organizacao`; nenhuma política `USING (true)` ou `WITH CHECK (true)` fora de `sis_limites_requisicao`; toda função `SECURITY DEFINER` tem `search_path` fixo em `proconfig`, sem `row_security=off`, `EXECUTE` revogado de `PUBLIC`, e as do `lida_auth` com `EXECUTE` só para o `lida_app`; `sis_auditoria` e o histórico têm os gatilhos de UPDATE/DELETE e de TRUNCATE; toda FK entre tabelas de organização inclui `organizacao_id`.
5. **Tabelas sem tenant** (seg. 20): `sis_usuarios` mostra só a própria conta e os membros da organização da sessão; credenciais, sessões e códigos de outro usuário dão 0 linhas; `sis_organizacoes` não lista organização de que o usuário não é membro; cada função do `lida_auth` devolve só o contrato previsto.
6. **`sis_membros`** (orig. 11, ajuste da segurança): colaborador não muda o próprio papel nem o escopo, nem insere filiação de RH/admin, nem com a API chamando o banco direto; ninguém altera a própria filiação; só administrador ativo muda o papel de outro; o último administrador ativo não pode ser removido, rebaixado nem desativado.
7. **Escopo de gestor e RH** (orig. 5, seg. 21): na API, a lista não traz a pessoa fora do escopo, e `GET`, `PATCH`, `POST` e `DELETE` em `/pessoas/:id` e nos ids filhos (vínculo, histórico, alocação) respondem 404 com corpo igual ao de id inexistente; o mesmo em exportação, busca, autocompletar, contadores e painéis; na web, abrir a rota da pessoa mostra "não encontrado", sem dado; o acesso do gestor some no dia seguinte ao fim da alocação; RH da empresa X recebe 404 para pessoa só da empresa Y, e a política restritiva barra os sensíveis dela; gestor desligado perde o portal.
8. **Colaborador** (orig. 6): `GET /pessoas/:outro` responde 404, `/eu` só traz a si mesmo, e no banco a política restritiva barra a leitura dos sensíveis de outra pessoa mesmo sem filtro no código (quando as tabelas sensíveis existirem).
9. **Auditoria e histórico** (orig. 7, seg. 22, R17): UPDATE, DELETE e TRUNCATE pelo `lida_app` e pelo `lida_dono` falham; insert de auditoria com `organizacao_id` ou `ator_id` de outro é recusado; insert com `organizacao_id` nulo só passa sem ator e com evento de login da lista; colaborador não lê a auditoria da organização no banco; se o insert de auditoria falhar, o dado sensível não é entregue (`auditStrict`).
10. **Código do colaborador** (orig. 8, seg. 14): uso único; código vencido recusado; na 6ª tentativa o código está invalidado, inclusive o certo; código de A não vale para B; código novo invalida o anterior; resposta e número de idas ao banco iguais para CPF inexistente, sem e-mail e desligado; limite por CPF, por destino e por IP; `secret_enc` nulo depois do envio.
11. **Sessão** (orig. 8, seg. 15): refresh reutilizado derruba todas as sessões; refresh recusado depois de 8 h (RH/gestor/admin) e 30 dias (colaborador) mesmo com rotações; logout revoga no servidor; JWT de acesso de desligado recusado na requisição seguinte; desligado barrado conforme a data do P14.
12. **2FA** (seg. 16, R8): 428 sem TOTP, exceto no cadastro; TOTP reutilizado recusado; código de recuperação de uso único; mudar papel ou escopo, exportar dados do titular e trocar destino ou e-mail de outro sem 2FA recente → 403; cadastro do 2FA sem a confirmação por e-mail recusado.
13. **Zerar 2FA** (seg. 17), se o P9 aprovar: as condições do R9, inclusive "não zera o próprio" e o evento `mfa_zerado`.
14. **Troca de destino ou e-mail** (seg. 18, R7): derruba as sessões do titular; avisa o destino antigo só com link; RH de A não altera a credencial de usuário com filiação ativa em B; a auditoria registra autor.
15. **CSRF e cookies** (seg. 19): POST sem o cabeçalho → 403; preflight de origem estranha sem `Access-Control-Allow-Origin`; flags dos cookies conferidas.
16. **Logs e erros** (seg. 23, R14): nos fluxos de login, código, recuperação e erro de validação, nenhum log traz CPF, e-mail, código, senha ou token; erros não ecoam CPF nem a entrada do zod ou o `meta` do Prisma; nenhuma rota recebe CPF ou e-mail na URL.
17. **Segredos e ambiente** (seg. 24, R4, R20): o `env.ts` recusa chave ausente, curta ou repetida; varredura de segredos limpa; `npm audit --audit-level=critical` sem crítica; `listen_addresses` = `localhost`.
18. **Estrutural** (orig. 9, R2): `base/` não importa `modulos/`; nenhuma rota fica sem portão de papel; nenhum `set_config(..., false)` nem `SET app.` sem `LOCAL` no código; nenhum uso do `prisma` global dentro de um `$transaction`; nenhuma variável desliga o 2FA, a caixa de e-mail falsa ou o captcha fora de `NODE_ENV=test`/`VITEST`.
19. **Migração** (orig. 13): cada migração da trilha E roda em `lida_test` na ida, na volta e na ida de novo, como `lida_dono`, e o catálogo final é igual ao da primeira ida.

Equivalência com os números citados nos pareceres: orig. 1→1, 2→2, 3→3, 4→4, 5→7, 6→8, 7→9, 8→10 e 11, 9→18, 10→4, 11→6, 12→2, 13→19; seg. 14→10, 15→11, 16→12, 17→13, 18→14, 19→15, 20→5, 21→7, 22→9, 23→16, 24→17.

## Alternativas descartadas
- **Repositório já no monorepo do CRM**: a DEC-026 ainda é proposta, e a extração é do Rafael, depois de jan/2027. Os nomes `apps/lida-*` e a pasta `base/` deixam o caminho aberto sem depender disso.
- **Todo o escopo (gestor, empresa) na RLS**: mais lento, difícil de testar e diferente do CRM. Ficou restrito ao dado sensível.
- **Tenant definido uma vez por conexão (`SET` sem `LOCAL`)**: o valor vaza entre requisições no pool. O CRM usa `set_config(..., true)` por transação.
- **Escopo só na camada de serviço**: um `where` esquecido vazaria dados entre clientes. O CRM revogou "RLS sem policy" em 16/10/2026 pelo mesmo motivo (cabeçalho de `rls_tenant`).
- **Tabelas de identidade com `USING (true)`, como no CRM**: deixaria todas as contas de todos os tenants legíveis por um `SELECT` sem `where` (DBA 2). Trocado por política por usuário + `lida_auth`.
- **Papel com BYPASSRLS para o login**: resolveria a busca antes da sessão, mas abriria tudo a quem usasse esse papel. As funções do `lida_auth` sem BYPASSRLS bastam (B17).
- **Identidade de login por tenant (R7)**: fecharia a troca entre tenants, mas criaria um modelo de usuário diferente do CRM antes da base comum e duplicaria a conta de quem trabalha em dois tenants. Descartada a favor de "só o titular troca quando há filiação em outro tenant".
- **Fornecedor de SMS/WhatsApp agora**: sem custo validado (RISK-015), e nenhum fornecedor foi confirmado.

## Consequências
- Toda migração passa pelo checklist estrutural (DEC-031) e roda só em `lida_dev`/`lida_test` (DEC-032), como `lida_dono`.
- Toda tabela nova exige a coluna de organização, a política padrão e a FK composta. Os testes 1 a 4 quebram se faltar.
- **Superusuário local (DBA 7 / R20) vira a primeira tarefa do Dev na Entrega 1 (OT a numerar pelo Maestro), antes de qualquer migração.** Hoje o `lida` do `embedded-postgres` é superusuário e passa por cima do FORCE (`scripts/db.mjs`, `user: OWNER`, linha 41; B0/B1: lê 3 linhas sem escopo; um dono sem superusuário lê 0, B2), o que esconde erros que só apareceriam em produção, como o B3. Este ADR **não** edita os arquivos; o que muda:
  - `scripts/db.mjs`: cria também `lida_dono` (NOSUPERUSER NOCREATEROLE NOBYPASSRLS; CREATEDB só se o banco sombra local precisar), faz dele o dono de `lida_dev`, `lida_test` e do schema `public`, e cria `lida_auth` NOLOGIN; fixa `listen_addresses = 'localhost'`;
  - `scripts/db-check.mjs`: confere os três papéis sem superusuário e sem BYPASSRLS, e o `listen_addresses`;
  - `prisma/as-owner.ts` e `OWNER_DATABASE_URL` apontam para `lida_dono`; seed pelo `lida_dono` ou pelo `lida_app` com escopo;
  - ADR-001, seção Consequências: uma linha dizendo que o `lida` local é superusuário só para administrar o cluster e que migração, seed e testes usam `lida_dono`. O ADR-001 já foi aceito, então a linha é registrada pelo Maestro ou pelo arquiteto, com a aprovação deste ADR.
- Até o código de ativação entregue pelo RH existir (DEC-035, antes do piloto), o colaborador sem e-mail não entra, e nenhum atalho do R11 é aceito para contornar isso.
- A partir do segundo tenant, quem tem filiação em dois tenants só troca a própria credencial; o RH não consegue corrigir por ele (P17).
- Cada função do `lida_auth` é uma porta de entrada com privilégio de leitura ampla nas tabelas de identidade: contrato mínimo, teste próprio e revisão de segurança em toda mudança.
- Quatro chaves em variável de ambiente; no notebook ficam em `.env`, sem cofre nem rotação (risco proposto pela segurança).
- A extração para `packages/core` vira uma tarefa de mover `src/base/` e as tabelas `sis_`, sem reescrever.
- Os riscos propostos no parecer de segurança estão numerados em `docs/controle/riscos.md` (RISK-029 a RISK-036).

## Pendências antes de dado real
Nenhum dado real entra (DEC-028) antes de cada item abaixo estar resolvido, com evidência.

| Item | O que fazer | Responsável |
|---|---|---|
| R9 | Se o P9 aprovar "admin zera 2FA": 2FA recente do admin; não zera o próprio; derruba sessões e apaga códigos de recuperação; recadastro exige o R8; aviso por e-mail; evento `mfa_zerado` com autor; zerar outro admin exige segundo admin (melhoria). Procedimento escrito para o único admin sem 2FA nem códigos. | Carlos decide; Dev implementa; seguranca-lgpd revisa |
| R10 | Hash de senha (argon2id ou bcrypt 12, medindo latência; bcryptjs é JS puro), rehash no login, mínimo de 12 caracteres e lista de senhas vazadas para RH/admin (P10). | Carlos decide; Dev implementa |
| R12 | Celular compartilhado: "Sair" visível que revoga no servidor (já no corpo), "Meus aparelhos", RH encerra as sessões de uma pessoa com auditoria; e o que o P6 decidir (sessão curta, novo código antes de dado bancário). | Carlos/Aminadabe decidem; Produto especifica; Dev implementa |
| R13 | CORS com lista fixa (nunca refletir a origem nem `*` com credentials), importante se Lida e CRM dividirem domínio; cookies `__Host-` e `Secure` em homologação/produção; nenhum GET altera estado; CSP restritiva. | Dev; DevOps no ambiente |
| R16 | Política restritiva conforme o P8 (pareceres: admin só se também for RH), na migração das tabelas sensíveis, junto com a cifragem (P15). | Carlos decide; DBA e Dev na migração |
| R17 | Leitura da auditoria restrita a RH/admin + próprias ações e insert sem organização só para eventos de login: **já incorporado ao corpo (seção 3)**; conferir na primeira migração de `sis_auditoria`. | DBA; Dev |
| R18 | IP e dispositivo ficam (REQ-NUC-007): base legal (legítimo interesse/segurança; Marco Civil art. 15 se aplicável) e retenção validadas; constar no aviso de privacidade (REQ-NUC-008); IP completo ou reduzido decidido antes do primeiro dado real (P12). | Jurídico valida; Produto ajusta o aviso; Dev aplica |
| R19 | Helpers de auditoria e de limite com opção de não gravar IP já na base (melhoria agora; bloqueia a entrega da ouvidoria, que terá ADR próprio). | Dev agora; arquiteto no ADR da ouvidoria |
| R21 | `npm audit --audit-level=critical` limpo na suíte; varredura de segredos (ex.: gitleaks) no pré-commit ou na suíte. O `.gitignore` atual já cobre `.env`, `.env.*`, `*.key`, `*.pem`, `.pgdata/`, `uploads/`. | Dev; DevOps |
| R22 | Manter a detecção de reuso do refresh; registrar `sessao_revogada_reuso` na auditoria e medir no piloto a corrida do PWA. | Dev; Maestro acompanha no piloto |
| DBA 11 | `EXPLAIN` das consultas de lista e de `:id` quando houver dados de teste, para validar FK composta e índices. | DBA |
| DBA 7 (deploy) | No primeiro deploy, `REVOKE CONNECT ... FROM PUBLIC` (DEC-025) e dono sem superusuário em homologação e produção. | DevOps; Carlos aprova pelo checklist estrutural (DEC-031) |
| P16 | Revisão externa de segurança antes de dado real (RISK-007), pelo limite residual da API comprometida. | Maestro/Carlos |

## Pontos em aberto
Só decisões de Carlos, Aminadabe ou jurídico. Cada uma com opções e a recomendação dos pareceres.

- **P1 — Nome físico da coluna de tenant. DECIDIDO (DEC-034):** `organizacao_id`. "Tenant" fica só como termo conceitual. CLAUDE.md, checklist estrutural e subagentes atualizados.
- **P2 — Prefixos das tabelas. DECIDIDO (DEC-034):** `sis_` (base) e `rh_` (Lida), a convenção do CRM (`docs/14`).
- **P3 — Canal do código do colaborador. DECIDIDO COM CONDIÇÃO (DEC-035):** e-mail só durante o desenvolvimento. Antes do piloto, precisa existir o caminho sem custo para quem não tem e-mail (P4). SMS/WhatsApp entram como outra implementação do `CanalCodigo` quando fornecedor e custo forem validados. O REQ-NUC-006 foi revisado.
- **P4 — Colaborador sem e-mail. Alternativa escolhida (DEC-035): código de ativação gerado pelo RH e entregue em mãos. [VALIDAR Aminadabe] Q-043 ★, bloqueante para o piloto:** quantos colaboradores de obra e fábrica não têm e-mail e se o RH consegue entregar em mãos. O desenho passa pela trilha E antes de implementar. Tem que definir:
  - validade curta e uso único;
  - quem entrega: o R11 proíbe mandar o código ao gestor ou ao encarregado, o que é um problema em obra de outro estado;
  - como a pessoa volta a entrar quando a sessão de 30 dias vence;
  - auditoria;
  - risco aceito por escrito.

  Os atalhos do R11 ficam proibidos em qualquer caso.
- **P5 — Duração das sessões. DECIDIDO (DEC-034):** 30 dias (colaborador) e 8 h (RH/gestor/admin), ambas absolutas, com `expira_absoluto_em` (R1). As durações ainda dependem de validação da Aminadabe.
- **P6 — Celular compartilhado em obra. [DECIDIR Carlos] [VALIDAR Aminadabe]** Opções: opção "celular compartilhado" no login com sessão curta; novo código antes de ver ou alterar dado bancário; nenhuma das duas. Recomendação da segurança: decidir antes de dado real, além do "Sair", "Meus aparelhos" e encerramento pelo RH (R12).
- **P7 — Gestor vê salário ou dado sensível da equipe (Q-013, REQ-NUC-005)? [VALIDAR Aminadabe]** Recomendação: não (padrão deste ADR e da segurança).
- **P8 — A política RESTRICTIVE libera o administrador? [DECIDIR Carlos]** Opções: titular + RH no escopo; ou também admin. Recomendação (R16): não liberar; admin só lê sensível se também tiver papel de RH.
- **P9 — Administrador pode zerar o 2FA de alguém? [DECIDIR Carlos]** Opções: não existe (só códigos de recuperação); existe com as condições do R9. Recomendação: existe só com o R9, segundo admin para zerar outro admin, e procedimento escrito fora da interface para o único admin sem 2FA nem códigos. Não conferido no CRM.
- **P10 — Hash e regra de senha. [DECIDIR Carlos]** Opções: argon2id (m=19 MiB, t=2, p=1), bcrypt 12 ou manter bcrypt 10; mínimo de 12 caracteres e lista de senhas vazadas para RH/admin. Recomendação (R10): argon2id ou bcrypt 12 conforme a latência medida, 12 caracteres e lista de vazadas.
- **P11 — Captcha no "esqueci a senha" e no pedido de código. [DECIDIR Carlos]** Opções: seguir o CRM, que usa captcha nesses fluxos, com o fornecedor a definir; ou só os limites do R3. Recomendação: captcha antes de dado real, além dos limites; captcha de teste só em `NODE_ENV=test` (R2).
- **P12 — IP completo ou reduzido na auditoria, e base legal. [VALIDAR jurídico]** Opções: IP completo; IP reduzido (truncado). Recomendação (R18): IP e dispositivo ficam, com base legal e retenção validadas e menção no aviso de privacidade; decidir antes do primeiro dado real, porque a auditoria é imutável.
- **P13 — Retenção de 5 anos da auditoria e expurgo. [VALIDAR jurídico]** O expurgo exigiria um papel próprio, em novo ADR. Recomendação: até esse ADR, nenhum DELETE em `sis_auditoria`.
- **P14 — O dia do desligamento ainda dá acesso, e em que fuso? [VALIDAR Aminadabe]** O REQ-NUC-006 diz "na data do desligamento". Opções: nega desde o início do dia do desligamento; nega a partir do dia seguinte. Recomendação da segurança: nega a partir do dia seguinte; fuso de Brasília como hipótese a validar (obras em vários estados).
- **P15 — Cifragem dos dados bancários em repouso (RNF-02) e guarda das chaves. [DECIDIR Carlos]** Recomendação: ADR próprio antes de a tabela existir; política restritiva e cifragem na mesma migração.
- **P16 — Aceite do limite residual. [DECIDIR Carlos]** Uma API comprometida que grave outro `app.usuario_id` anula a política restritiva e o gatilho de `sis_membros`. Recomendação: aceitar por escrito, com revisão externa antes de dado real (RISK-007).
- **P17 — Credencial de quem tem filiação em mais de um tenant e perdeu o acesso. [DECIDIR Carlos]** Pela decisão do R7, o RH não troca e o titular não consegue. Recomendação: procedimento escrito fora da interface, com conferência de identidade e auditoria, decidido antes de entrar o segundo tenant (não afeta o piloto).

## Parecer do DBA (28/11/2026)

**Veredito: APROVADO COM RESSALVAS.** O desenho de tenant está certo e é o do CRM: coluna com `DEFAULT` vindo da sessão, `set_config(..., true)` por operação, ENABLE + FORCE, `isolamento_organizacao` e FK composta. As ressalvas 1 a 4 corrigem pontos em que o banco aceitaria algo que não deveria e precisam estar resolvidas na primeira migração que criar as tabelas citadas. As demais entram como regra de trabalho e teste.

### Ressalvas
1. **`sis_membros` define quem lê o dado sensível, e o `lida_app` pode alterá-la.** A política `isolamento_membro` deixa gravar qualquer linha da organização da sessão; um colaborador que troque o próprio papel para RH, por erro de código, passa a ler os sensíveis de todos (B12/B13). Gatilho `BEFORE INSERT OR UPDATE OF papel, escopo` (e na tabela de escopo do membro, se for separada) que recusa quando `sis_usuario_atual()` não é administrador ativo da organização ou quando altera a si mesmo. Bloqueia a migração das tabelas sensíveis.
2. **Tabelas sem tenant com `USING (true)` ficam abertas ao `lida_app`.** Recomendação, sem BYPASSRLS: política por papel. `sis_usuarios` com `FOR ALL TO lida_app USING (id = sis_usuario_atual() OR id IN (membros da organização da sessão))` e `FOR SELECT TO lida_auth USING (true)`, em que `lida_auth` é um papel NOLOGIN, sem BYPASSRLS, dono só das funções de busca do login (`sis_usuario_por_cpf_hmac(text)`, `sis_usuario_por_email(text)`), `SECURITY DEFINER`, `search_path` fixo, `EXECUTE` só para o `lida_app`, devolvendo o mínimo. Provado: a aplicação só vê a própria conta (B16) e o login acha a conta pelo HMAC (B17). Sessões, códigos e redefinições seguem lidos por hash; avaliar o mesmo padrão nelas. `sis_organizacoes` sai da lista aberta. A RNF-04 pede isolamento desde o primeiro dia, por isso a recomendação é fazer isso já na Entrega 1. A decisão de desenho é do arquiteto e o aceite do risco é do Carlos.
3. **Auditoria:** insert amarrado ao tenant e ao ator da sessão (B15), DELETE sempre recusado (o CRM libera depois de 6 meses), gatilho de TRUNCATE (B22/B23) e nenhum valor sensível no registro. Já corrigido no texto.
4. **Histórico de movimentações imutável** no mesmo padrão da auditoria (REQ-NUC-005). Já acrescentado ao texto.
5. **Funções:** nada de `SECURITY DEFINER` + `row_security=off` com dono sem BYPASSRLS. Dá erro (B3) e, numa função SQL, falha já ao ser criada pelo dono sem superusuário (visto na prova). A função da política restritiva é SECURITY INVOKER (B10/B11). Toda `SECURITY DEFINER` tem `search_path = public, pg_temp`, `REVOKE EXECUTE ... FROM PUBLIC` e teste de catálogo.
6. **Pool:** a falha fechada depende de ninguém gravar o escopo na sessão (A3). Proibir `set_config(..., false)`/`SET` sem `LOCAL` e o `prisma` global dentro de `$transaction`, com teste estrutural (testes 9 e 12).
7. **Superusuário local.** Confirmado em `scripts/db.mjs`: o `lida` nasce do `initdb` (linha 41) e é superusuário (B0); o script só cria o `lida_app`. Recomendação, sem editar agora o ADR-001 nem o script: o `db.mjs` passa a criar também um dono sem superusuário (ex.: `lida_dono`, NOSUPERUSER NOCREATEROLE NOBYPASSRLS, dono de `lida_dev`/`lida_test` e do schema `public`), e o `lida` fica só como administrador do cluster local. O que muda em cada parte:
   - **migração:** roda como esse dono, igual a produção, e o B3 aparece no notebook, não no deploy. O `prisma migrate dev` precisa de banco sombra: dar `CREATEDB` a esse dono só no local ou usar `shadowDatabaseUrl`. Em produção só `migrate deploy`;
   - **seed:** pelo `lida_app` com escopo (ou como esse dono, que também é barrado pelo FORCE), para a RLS conferir cada linha;
   - **testes:** o cliente "dono" dos testes deixa de ser superusuário, e o teste 7 passa a provar o caso real;
   - **ADR-001:** a seção Consequências ganha uma linha dizendo que o `lida` local é superusuário e que migração, seed e testes usam o dono sem superusuário. Fica com o arquiteto ou o Maestro, porque o ADR-001 já foi aceito. Quando houver o primeiro deploy, incluir também o `REVOKE CONNECT ... FROM PUBLIC` da DEC-025.
8. **Migração reversível.** O ADR pede caminho de volta no cabeçalho, como o `rls_tenant` do CRM, e isso atende ao checklist. Duas observações: (a) nem o CRM cumpre sempre (a `banco_em_portugues` diz "Volta: restaurar o backup", sem caminho automático); na Lida, migração sem volta automática exige `pg_dump` antes e o plano escrito no cabeçalho; (b) o caminho de volta é testado (teste 13), não só descrito. O Prisma não tem "down": o SQL de volta fica no cabeçalho ou num arquivo ao lado, fora de `migration.sql`.
9. **Hash de valor curto:** HMAC com chave fora do banco para o CPF e para o código de 6 dígitos. SHA-256 puro de 10^6 códigos ou de cerca de 10^9 CPFs se reverte rápido. O token de 256 bits (redefinição, refresh) pode seguir com SHA-256. Já anotado no texto; o `seguranca-lgpd` confirma.
10. **Nome da coluna de tenant (ponto em aberto 1), recomendação do DBA: `organizacao_id`.** É o nome físico do CRM desde a migração de 09/11/2026. Com ele, as tabelas `sis_`, as funções `sis_organizacao_atual()` e os testes migram para `packages/core` (DEC-026) sem renomear, e o padrão de RLS fica literalmente o mesmo exigido pela DEC-025. `tenant_id` continua como o termo conceitual da DEC-025, do CLAUDE.md e do checklist; se o Carlos aceitar, o checklist passa a dizer "coluna de tenant (`organizacao_id`)". Quem decide é o Carlos.
11. **Custo e índices:** FK composta, `UNIQUE (organizacao_id, id)` e índices começando por `organizacao_id`, como no texto. Validar com `EXPLAIN` das consultas de lista e de `:id` quando houver dados de teste.

### O que o DBA mudou no texto
- Status (linha 3): dba aprovado com ressalvas.
- Seção 3, "Tenant por operação": como a falha fechada funciona de fato, o risco de `set_config(..., false)`/`SET` sem `LOCAL`, o `prisma` global dentro de `$transaction`, o custo por operação e o aviso de que a falha fechada não cobre as tabelas sem tenant.
- Seção 3: novo bloco "Detalhes de banco da política padrão" (FK ignora RLS, índices, ON DELETE, unicidade por organização, funções de contexto, Prisma, `ALTER DEFAULT PRIVILEGES`, `_prisma_migrations`).
- Seção 3, "Tabelas sem tenant": aviso de exposição com `USING (true)`, `sis_organizacoes`, chave do HMAC fora do banco e HMAC no código de 6 dígitos.
- Seção 3, política RESTRICTIVE: definição da função (SECURITY INVOKER, `search_path` fixo), por que não usar DEFINER + `row_security=off`, limites da trava, desempenho, e sensíveis só junto com a cifragem.
- Seção 3, auditoria: **corrigida** a afirmação sobre o gatilho do CRM (ele libera o DELETE depois de 6 meses); insert amarrado ao tenant; gatilho de TRUNCATE e efeito na limpeza dos testes; nada de valor sensível no registro. Acrescentado o histórico de movimentações imutável.
- Seção 4: testes 1, 7 e 9 ampliados; testes 10 a 13 novos.
- Consequências: confirmação do superusuário local, com a evidência.
- Decisões de produto e itens [DECIDIR Carlos] não foram alterados.

### Testes de banco que entram no checklist estrutural
Além de "tenant A não lê B", "gestor fora do escopo" e "colaborador não vê dado de outro", que já constam:
- papel `lida_app` sem superusuário e sem BYPASSRLS; toda tabela com RLS e FORCE; TRUNCATE e DISABLE RLS recusados (teste 1);
- sem escopo: 0 linhas e insert recusado (teste 2), inclusive na conexão que acabou de servir outro tenant (teste 12);
- catálogo: política padrão em toda tabela com tenant; nenhum `true` fora da lista; funções DEFINER com `search_path` fixo e sem EXECUTE público; FKs compostas (testes 4 e 10);
- auditoria e histórico: UPDATE/DELETE/TRUNCATE recusados até para o dono; insert forjado de outro tenant recusado (teste 7);
- `sis_membros`: ninguém se promove (teste 11);
- migração: ida, volta e ida em `lida_test` (teste 13);
- quando as tabelas sensíveis existirem: a política restritiva barra colaborador e gestor mesmo sem filtro no código (teste 6).

### Evidência (prova no Postgres local)
Rodada em `lida_test` (localhost:5434, PostgreSQL 17.10), conectando como `lida`, em 28/11/2026. A parte A não cria objeto nenhum. A parte B cria papéis `prova_*` e o schema `prova` numa transação só, termina em ROLLBACK e confere que nada ficou. Dados fictícios. Script fora do repositório, no scratchpad da sessão (`...\scratchpad\prova-dba\prova.mjs`). Saída:
```
[A1] dentro da transação: 11111111-1111-1111-1111-111111111111 | depois do COMMIT, fora de transação: valor='' -> nullif::uuid=null
[A2] depois de ROLLBACK: valor=''
[A3] set_config(..., false) numa conexão do pool: a próxima "requisição" nessa conexão, sem escopo, lê '22222222-2222-2222-2222-222222222222' (VAZA)
[B0] usuário 'lida' do embedded-postgres é superusuário? true
[B1] superusuário lida, sem escopo, conta pessoas (FORCE ignorado?): OK -> [{"n":3}]
[B2] dono SEM superusuário, sem escopo, conta pessoas (FORCE vale): OK -> [{"n":0}]
[B3] dono sem superusuário chama definer com row_security=off: ERRO "query would be affected by row-level security policy for table "membros""
[B4] app sem escopo conta pessoas: OK -> [{"n":0}]
[B5] app sem escopo insere pessoa (default da sessão = null): ERRO "new row violates row-level security policy for table "pessoas""
[B6] app em A conta pessoas: OK -> [{"n":2}]
[B7] app em A insere pessoa com organizacao_id de B: ERRO "new row violates row-level security policy for table "pessoas""
[B8] app em A: FK SIMPLES apontando para pessoa de B (FK ignora RLS): OK (1 linha(s))
[B9] app em A: FK COMPOSTA apontando para pessoa de B: ERRO "insert or update on table "vinculos_fk_composta" violates foreign key constraint "vinculos_fk_composta_organizacao_id_pessoa_id_fkey""
[B10] RH em A lê dados bancários (restritiva lendo membros, sem recursão): OK -> [{"n":2}]
[B10b] plano: Seq Scan on dados_bancarios / Filter: ((organizacao_id = (InitPlan 1).col1) AND pode_ver_sensivel(pessoa_id)) / InitPlan 1 / -> Result
[B11] colaborador em A lê dados bancários sem filtro (só o próprio?): OK -> [{"pessoa_id":"bbbbbbbb-0000-0000-0000-00000000000a"}]
[B12] colaborador em A eleva o próprio papel em membros: OK (1 linha(s))
[B13] depois da elevação, colaborador lê dados bancários: OK -> [{"n":2}]
[B15] app em A grava auditoria com organizacao_id de B (WITH CHECK true): OK (1 linha(s))
[B16] app lista usuarios (política só da própria conta): OK -> [{"id":"aaaaaaaa-0000-0000-0000-000000000002"}]
[B17] app acha usuário pelo HMAC via definer de prova_auth (sem BYPASSRLS): OK -> [{"id":"aaaaaaaa-0000-0000-0000-000000000001"}]
[B18] app faz UPDATE na auditoria: OK (0 linha(s))
[B19] dono sem superusuário com row_security=off na sessão lê membros: ERRO "query would be affected by row-level security policy for table "membros""
[B20] superusuário: UPDATE na auditoria (gatilho): ERRO "auditoria aceita só inserção"
[B21] superusuário: DELETE na auditoria (gatilho): ERRO "auditoria aceita só inserção"
[B22] superusuário: TRUNCATE na auditoria (passa por cima do gatilho de linha?): OK
[B23] superusuário: TRUNCATE com gatilho BEFORE TRUNCATE: ERRO "auditoria aceita só inserção"
[FIM] depois do ROLLBACK: papéis prova_* = 0, schema prova = 0
```
A linha B14 foi omitida porque não prova nada além do B6. Duas execuções anteriores do script abortaram por erro do próprio script, antes de qualquer COMMIT, e o servidor desfez tudo; a linha FIM confirma que não sobrou papel nem schema. Numa delas apareceu o erro citado na ressalva 5: a função SQL com `row_security = off` não pôde nem ser criada pelo dono sem superusuário.

## Parecer seguranca-lgpd (28/11/2026)

**Veredito: APROVADO COM RESSALVAS.** Desenho correto (tenant no banco com falha fechada, escopo do gestor centralizado com 404, RESTRICTIVE nos sensíveis, auditoria só inserção, recuperação e 2FA no padrão do CRM, CPF como HMAC). Ressalvas **BLOQUEIA ENTREGA 1** entram no texto do ADR e na primeira migration que criar as tabelas citadas; **ANTES DE DADO REAL** precisam estar prontas antes de qualquer dado real (DEC-028). Conferido no clone do CRM: auth/routes.ts, tokens.ts, sessions.ts, mfa.ts, mfa-confirmation.ts, password.ts, middleware.ts, lib/rate-limit.ts, lib/crypto.ts, email/outbox.ts, env.ts; lido o prova.mjs do DBA. Nada executado contra banco.

### Ressalvas
- **R1 — Refresh sem validade deslizante. BLOQUEIA ENTREGA 1.** No CRM, `sessions.ts > rotateSession` grava `expiresAt: expiresAt()` a cada rotação (sessão em uso nunca vence). Correção: coluna `expira_absoluto_em` gravada na criação e nunca alterada; rotação só renova prazo de inatividade (se houver), limitado ao absoluto; recusa compara `now()` do banco com os dois prazos.
- **R2 — 2FA só desligável em teste. BLOQUEIA ENTREGA 1.** Não herdar `mfaOffForHomolog()` nem `MFA_ENFORCED=false` fora de produção. 2FA desligável só com `NODE_ENV=test`/`VITEST`; idem caixa de e-mail falsa (`/api/dev/mailbox`) e captcha de teste. Teste estrutural cobre.
- **R3 — Tentativas por código do colaborador. BLOQUEIA ENTREGA 1.** Máx. 5 tentativas erradas por código, depois invalida; limite de conferência por usuário (ex.: 10/h) e por IP, todos `failClosed`; pedido de código limitado por CPF, destino e IP; resposta e caminho no banco idênticos para CPF inexistente, sem e-mail, desligado ou bloqueado (padrão do `forgot` do CRM com transação fictícia). Números exatos com o Dev, documentados em `lib/rate-limit`.
- **R4 — Chaves separadas e fora do banco. BLOQUEIA ENTREGA 1.** No CRM, `rateLimitKey` usa `env.jwtSecret`. Na Lida: `JWT_SECRET`, `JWT_REFRESH_SECRET`, `AUTH_SECRETS_KEY` (cifra do TOTP e da fila de e-mail), `AUTH_HMAC_KEY` (CPF, código, limites; separação por prefixo `cpf:`, `codigo:`, `rl:`), cada uma ≥ 32 bytes, em variável de ambiente. HMAC do CPF guarda versão da chave (rotação recalcula a partir do CPF dentro do tenant). `env.ts` recusa subir sem chave e se duas forem iguais. Confirma a ressalva 9 do DBA.
- **R5 — Código de 6 dígitos em claro só na fila, cifrado e apagado. BLOQUEIA ENTREGA 1.** Padrão `email/outbox.ts` do CRM: `secret_enc` AES-GCM, apagado no envio ou falha definitiva, com check no banco. E-mail sem CPF nem nome completo; código fora do assunto; conector `fake` não loga o código.
- **R6 — Credenciais e tabelas sem tenant (ajuste da ressalva 2 do DBA). BLOQUEIA ENTREGA 1.** Concorda com `lida_auth` NOLOGIN + funções `SECURITY DEFINER`, com ajustes: (a) credenciais (`senha_hash`, `totp_segredo_cifrado`, `totp_ultimo_passo`, HMAC do CPF, destino do código) vão para `sis_credenciais` com política `usuario_id = sis_usuario_atual()` (alternativa: REVOKE SELECT por coluna); função de login devolve só id e hash, "não achou" segue `DUMMY_HASH`. (b) sessões, códigos de acesso e de recuperação com `usuario_id = sis_usuario_atual()`; redefinição de senha via `sis_consumir_redefinicao(token_hash)` do `lida_auth`; `sis_limites_requisicao` pode ficar `USING (true)` (chaves HMAC, sem dado pessoal); `sis_organizacoes` só mostra a da sessão e as de que o usuário é membro.
- **R7 — Troca de destino do código ou de e-mail = tomada de conta. BLOQUEIA ENTREGA 1.** Vale também entre tenants (`sis_usuarios` global). Correção: 2FA recente; derruba todas as sessões; aviso ao destino antigo só com link (REQ-SOL-007); auditoria; RH de um tenant não altera credencial de usuário com vínculo ativo em outro tenant — ou identidade de login por tenant, ou só o titular troca (decisão de desenho do arquiteto antes da migration de `sis_usuarios`).
- **R8 — Confirmação por e-mail ao cadastrar o 2FA. BLOQUEIA ENTREGA 1.** Herdar `mfa-confirmation.ts` do CRM (link de 60 min, uso único, consumido ao ligar o 2FA). Condição do R9.
- **R9 — Admin zerar 2FA. ANTES DE DADO REAL. [DECIDIR Carlos] se existe.** Condições: 2FA recente do admin; não zera o próprio; derruba sessões e apaga códigos de recuperação; recadastro exige R8; aviso por e-mail; evento `mfa_zerado` com autor na auditoria. Único admin sem 2FA nem códigos: procedimento fora da interface, por escrito [DECIDIR Carlos]. Melhoria: zerar 2FA de outro admin exige segundo admin.
- **R10 — Senha. MELHORIA, prazo antes de dado real.** bcrypt 10 é o mínimo; recomenda argon2id (m=19 MiB, t=2, p=1) ou bcrypt 12, medindo latência (bcryptjs é JS puro). Parâmetro em `lib/password.ts`, rehash no login. Mínimo 12 caracteres e lista de senhas vazadas para RH/admin [DECIDIR Carlos].
- **R11 — Colaborador sem e-mail: nenhum atalho inseguro. BLOQUEIA ENTREGA 1 (como regra escrita).** Proibidos: CPF + nascimento/matrícula ou dado que RH/gestor/contabilidade conhecem; e-mail compartilhado da obra; código ao gestor/encarregado; conta compartilhada; senha fixa do RH. Aceitáveis [DECIDIR Carlos]: SMS/WhatsApp via `CanalCodigo` [VALIDAR custo]; ativação presencial com código de uso único gerado pelo RH (poucas horas, auditado, risco aceito por escrito). Até decidir: sem e-mail, sem acesso.
- **R12 — Celular compartilhado com sessão de 30 dias. ANTES DE DADO REAL.** "Sair" visível que revoga no servidor; "Meus aparelhos"; RH encerra sessões de uma pessoa com auditoria. A decidir [DECIDIR Carlos / VALIDAR Aminadabe]: opção "celular compartilhado" com sessão curta; novo código antes de ver/alterar dado bancário.
- **R13 — CSRF e cookies. ANTES DE DADO REAL.** CORS com lista fixa (nunca refletir origem nem `*` com credentials), importante se Lida e CRM dividirem domínio; cookies `__Host-` e `Secure` em homologação/produção; nenhum GET altera estado; CSP restritiva.
- **R14 — Dado pessoal em URL e erro. BLOQUEIA ENTREGA 1.** Busca por CPF/e-mail só no corpo de POST; logger mascara `cookie`, `authorization`, `cpf`, `email`, `codigo`, `senha`, `token`, `recoveryCode`; erro não devolve entrada do zod nem `meta` do Prisma; vale para `console.error` (CLAUDE.md §5.5).
- **R15 — 404 do escopo em todo lugar. BLOQUEIA ENTREGA 1.** 404 também em PATCH/POST/DELETE e ids filhos (vínculo, histórico, alocação); busca, autocompletar, contadores e painéis não revelam a pessoa; corpo idêntico ao de id inexistente; escopo do RH por empresa igual. Desligamento: acesso de RH/gestor nasce de `sis_membros`, desligar desativa a filiação; vínculos simultâneos mantêm acesso enquanto um estiver ativo; fuso e "dia do desligamento dá acesso?" [VALIDAR Aminadabe], padrão proposto: nega a partir do dia seguinte.
- **R16 — RESTRICTIVE não deve liberar "admin". ANTES DE DADO REAL. [DECIDIR Carlos].** Bancários e dependentes só RH no escopo e titular; admin só se também for RH. Gestor vê salário continua [VALIDAR Aminadabe], padrão "não".
- **R17 — Leitura da auditoria no banco. ANTES DE DADO REAL.** SELECT só RH/admin (lido de `sis_membros`) + as próprias ações. INSERT com `organizacao_id IS NULL` só quando `ator_id IS NULL` e a ação está na lista de eventos de login.
- **R18 — IP e dispositivo na auditoria. ANTES DE DADO REAL.** Ficam (REQ-NUC-007). Base legal (legítimo interesse/segurança; Marco Civil art. 15 se aplicável) e retenção [VALIDAR jurídico]; constar no aviso de privacidade (REQ-NUC-008). IP completo ou reduzido decidido antes do primeiro dado real (auditoria imutável 5 anos). User-agent cortado como no CRM.
- **R19 — Ouvidoria desde a base. MELHORIA agora, BLOQUEIA a entrega da ouvidoria.** Helpers de auditoria e de limite nascem com opção de não gravar IP (DEC-029); ouvidoria terá ADR próprio.
- **R20 — Superusuário local (ressalva 7 do DBA). BLOQUEIA ENTREGA 1.** Testes 1, 2, 7 e B3 só valem com dono sem superusuário. Somar: `embedded-postgres` escuta só em `localhost`, com teste de `listen_addresses`.
- **R21 — Dependências e segredos. ANTES DE DADO REAL.** `npm audit --audit-level=critical` limpo na suíte; varredura de segredos (ex.: gitleaks) no pré-commit ou suíte. `.gitignore` atual conferido (cobre `.env`, `.env.*`, `*.key`, `*.pem`, `.pgdata/`, `uploads/`; nada versionado).
- **R22 — Corrida no refresh do PWA. MELHORIA.** Manter detecção de reuso; registrar `sessao_revogada_reuso` na auditoria e medir no piloto.

### Posição sobre as ressalvas do DBA
1 Concorda com ajuste (gatilho cobre INSERT de filiação RH/admin e tabela de escopo de empresas; proíbe remover último admin ativo; seed/migration pelo dono, sem exceção por variável gravável pela aplicação; limite aceito: API comprometida grava outro `app.usuario_id`) · 2 Concorda com ajuste (R6), fazer já na Entrega 1 · 3 Concorda, com R17 · 4 Concorda · 5 Concorda; EXECUTE das funções do `lida_auth` só para `lida_app`, com teste de catálogo · 6 Concorda · 7 Concorda e sobe para BLOQUEIA ENTREGA 1 (R20); `lida_dono` nunca usado pela aplicação · 8 Concorda · 9 Confirma (R4); SHA-256 puro só para tokens de 256 bits · 10 Sem objeção a `organizacao_id` [DECIDIR Carlos] · 11 Concorda.

### Testes exigidos no checklist, além dos 13
14 Código do colaborador (6ª tentativa invalida, inclusive o certo depois; código de A não vale para B; código novo invalida o anterior; resposta e nº de idas ao banco iguais p/ CPF inexistente, sem e-mail e desligado; limite por destino; `secret_enc` nulo após envio) · 15 Sessão (refresh recusado após 8 h / 30 dias mesmo com rotações; logout revoga no servidor; access JWT de desligado recusado na requisição seguinte) · 16 2FA (428 sem TOTP exceto no cadastro; TOTP reutilizado recusado; código de recuperação uso único; mudar papel/escopo, exportar dados do titular e mudar destino/e-mail sem 2FA recente → 403; cadastro sem confirmação por e-mail recusado; teste estrutural: nenhuma variável desliga 2FA fora de `NODE_ENV=test`) · 17 Zerar 2FA, se aprovado · 18 Troca de destino/e-mail (derruba sessões, avisa destino antigo; RH de A não altera credencial de usuário com vínculo em B) · 19 CSRF/cookies (POST sem cabeçalho → 403; preflight de origem estranha sem ACAO; flags dos cookies) · 20 Tabelas sem tenant (`sis_usuarios` só própria conta + membros; credenciais, sessões e códigos de outro = 0 linhas; `sis_organizacoes` não lista outra) · 21 Escopo (404 em escrita e ids filhos; busca/contadores não revelam; corpo do 404 igual; RH da empresa X → 404 para pessoa só da Y e restritiva barra sensíveis; gestor desligado perde o portal) · 22 Auditoria (falha no insert impede entregar dado sensível — `auditStrict`; colaborador não lê auditoria da organização no banco) · 23 Logs sem CPF, e-mail, código, senha ou token nos fluxos de login, código, recuperação e erro de validação; erros não ecoam CPF · 24 Segredos e ambiente (env recusa chave ausente/curta/repetida; varredura limpa; `npm audit` sem crítica; `listen_addresses` = `localhost`).

### Riscos propostos (o Maestro numera em riscos.md)
- Colaborador sem e-mail pressiona por atalho inseguro.
- Celular compartilhado em obra com sessão de 30 dias.
- Tomada de conta pela troca do destino/e-mail, inclusive entre tenants.
- API comprometida grava outro `app.usuario_id` e anula RESTRICTIVE e gatilho de `sis_membros` (limite aceito; revisão externa antes de dado real, RISK-007).
- Chaves só em `.env` no notebook, sem cofre nem rotação.
- IP e dispositivo em auditoria imutável por 5 anos sem base legal/retenção validadas.
- Ouvidoria herdar captura de IP (DEC-029).
- Superusuário no banco local esconde erro de RLS.

### Testes negativos executados
Nenhum: ADR de desenho, sem código da Lida. Afirmações sobre o CRM conferidas por leitura do clone. Prova B0–B23 é do DBA (script lido, não executado).
