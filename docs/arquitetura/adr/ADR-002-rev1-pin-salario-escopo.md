# ADR-002 rev. 1 — PIN de assinatura, aparelho de terceiro, salário ao gestor e escopo por equipe

- Data: 08/12/2026 · OT-003 (trilha E) · Status: **Aprovada provisoriamente pelo Carlos em 08/12/2026, só para a branch `noite-2026-12-08` (DEC-057); confirmação pendente** (seção 11) · Revisa o ADR-002 (aceito, DEC-034), que **não** é editado até a aprovação.
- **Versão 2.** Incorpora os pareceres do DBA (`docs/controle/qa/2026-12-08-OT-003-dba.md`, D1 a D12) e da seguranca-lgpd (`docs/controle/qa/2026-12-08-OT-003-seguranca-lgpd.md`, S1 a S10), ambos sobre a versão 1. **Esta versão 2 ainda não foi revisada por eles.** Falta também o checklist estrutural do Carlos.
- Entrada: DEC-036 a DEC-053; REQ-NUC-004 a 007; REQ-DOC-004, 007, 008, 010; parecer `docs/controle/qa/2026-12-08-PRD-P2-seguranca-lgpd.md` (A1 a A6, A10). O selo do PDF (DEC-055) e o hash encadeado (A6) têm decisão própria e aqui só são citados. O PDF de exemplo (DEC-056) vem depois desta revisão.
- Convenção: **[PROPOSTA]** marca número ou mecanismo que não está em decisão; só vale se o Carlos aprovar. O corpo segue as DEC atuais (a DEC-052 vale até o fundador mudar).

## 1. PIN de assinatura (DEC-038, 049, 050, 051, 052)
**Uso.** O PIN confirma cada assinatura e é o fator de entrada em aparelho de terceiro. No aparelho próprio, o login continua CPF + código (DEC-052).

**Criação.** Só numa sessão do titular aberta por CPF + código, no aparelho que acabou de ser registrado como próprio (seção 2), no primeiro acesso ou na recuperação (REQ-DOC-010). Nenhuma rota, função ou tela deixa RH, gestor ou admin informar, ver ou redefinir o PIN (DEC-049; R11). Quem não consegue criar o PIN no próprio aparelho assina em papel (DEC-041).

**Regra do PIN [PROPOSTA, A4].** Mínimo de 6 dígitos. Recusa sequência, repetição, data de nascimento e trecho do CPF. O PIN viaja só no corpo do POST, e o logger mascara `pin` (R14).

**Armazenamento [PROPOSTA].**
- Tabela `sis_pins`, uma linha por usuário, com ENABLE + FORCE. O `lida_app` não tem nenhum privilégio nela (`REVOKE ALL`), e as políticas são só `TO lida_auth` (D6). Nem o titular lê o próprio hash. O acesso passa por funções `SECURITY DEFINER` do `lida_auth` no padrão do ADR-002 §3. O teste 4 lista essa exceção.
- Hash: `argon2id(HMAC(AUTH_PIN_KEY, "pin:" || usuario_id || pin))`, com a versão da chave. O argon2 roda na API, porque o Postgres não tem argon2. Com 10^6 PINs possíveis, quem segura um vazamento do banco é a chave fora dele.
- 5ª chave `AUTH_PIN_KEY`. Não serve um prefixo na `AUTH_HMAC_KEY`, porque o PIN não pode ser recalculado: a rotação acontece no próximo uso certo, com as duas versões ativas na transição. O `env.ts` passa a conferir 5 chaves.
- Definir ou trocar o PIN derruba todas as sessões do titular **na mesma transação** (D6, A4).

**Tentativas e bloqueio (DEC-051, A3; D3, S6) [PROPOSTA nos números].**
- Contadores separados, cada um com nível e `bloqueado_ate` próprios:
  - **entrada em aparelho de terceiro** (CPF + PIN): 5 erros bloqueiam só a entrada por terceiro daquele CPF, de forma temporária e progressiva (ex.: 15 min, 1 h, 24 h);
  - **assinatura no aparelho próprio**: 5 erros bloqueiam a assinatura temporariamente. Os erros de terceiro **nunca** contam aqui (DEC-051).
- **Sem corrida (D3):** a tentativa é reservada antes, num único `UPDATE ... SET erros = erros + 1 WHERE (bloqueado_ate IS NULL OR bloqueado_ate < now()) AND erros < 5 RETURNING hash`, com commit **antes** do argon2. O acerto zera só o contador daquele caminho; ao fim do bloqueio o contador volta a zero e o nível sobe.
- **Ordem (S6):** o limite por IP, por identificador de aparelho e por CPF (HMAC `rl:`, `failClosed`) vem **antes** do argon2. CPF inexistente, sem PIN, desligado ou bloqueado passa por um argon2 fictício: resposta, tempo e idas ao banco iguais (R3).
- Todo bloqueio gera evento e aviso ao titular (só aviso e link, REQ-SOL-007).

**Recuperação e código do RH (DEC-039, 050; A1; D5, S1, S2, S7).**
- **Fluxo:** código novo, depois login CPF + código, depois registro do aparelho próprio, depois PIN novo.
- **Avisos (S2):** além do aparelho novo, avisam o **aparelho próprio anterior** (se houver) e o e-mail (se houver).
- **Código do RH:** gerado só por uma função do `lida_auth` que confere o escopo do RH e aplica o R7 (o RH de A não gera código para quem tem filiação ativa em B). A função grava autor, organização, data e meio de entrega (D5). O código fica só como HMAC, aparece uma única vez na tela do RH, é de uso único e invalida os anteriores.
- **Meio de entrega (S7, R11):** só os de uma lista fechada. Hoje só "em mãos pelo RH" (DEC-035). Qualquer outro meio precisa de decisão. Nunca via gestor ou encarregado.
- **Recibo:** forma em aberto (P-R9).
- **Marca (S1, A1):** **todo** PIN nascido de código do RH, no primeiro acesso ou na recuperação, marca as assinaturas seguintes no comprovante e no relatório, até o fim da janela do P-R4.
- **Risco aceito por escrito (S2):** colaborador sem e-mail e sem aparelho anterior não recebe aviso fora do aparelho que o próprio RH ajudou a registrar; nesse caso a marca é o único controle.
- O relatório de auditoria (DEC-045) traz o ciclo do PIN: criação, trocas, recuperações, bloqueios e erros.

## 2. Aparelho próprio, aparelho de terceiro e sessão restrita (DEC-040, 051)
**Aparelho próprio [PROPOSTA, A2; D4, S3, S4, S7].**
- No primeiro acesso ou na recuperação, a API grava o cookie `__Host-lida_ap` (HttpOnly, `Secure`, `SameSite=Strict`, validade a definir no P-R2) com 256 bits aleatórios. Só o SHA-256 vai para `sis_aparelhos`.
- **Escrita (D4):** o `lida_app` só tem SELECT em `sis_aparelhos`, nas próprias linhas. O registro é feito por uma função do `lida_auth` que exige código consumido há pouco na mesma sessão e recusa sessão de terceiro.
- **Unicidade (D4):** `UNIQUE (hash)` e índice único parcial `(usuario_id) WHERE ativo`: um aparelho próprio por vez, e o novo desativa o anterior.
- **Conferência antes da sessão (S4):** uma função do `lida_auth` recebe o hash do cookie e o HMAC do CPF e diz se aquele aparelho é o próprio **daquele** usuário.
- O identificador de um aparelho de terceiro nunca é usado como prova de nada (S4).
- **CPF + código em aparelho sem registro (S3):** vale como **recuperação**, nunca como sessão comum. Registra o aparelho, exige PIN novo, gera aviso (seção 1) e marca se o código veio do RH.
- **Navegador com sessão de RH, gestor ou admin (S7):** o registro de aparelho próprio é recusado, e a tentativa entra no relatório como alerta.
- **Hipótese a testar (S4):** o PWA instalado compartilha o cookie com o navegador. No iOS, o Safari e o PWA têm cookies separados (não conferido); testar no Android e no iOS antes de construir.

**Sessão de terceiro [PROPOSTA nos números, A5; D11, S8].** Entrada por CPF + PIN em aparelho sem `lida_ap` válido.
- `sis_sessoes.tipo = 'terceiro'`, com `CHECK`: sem hash de refresh e `expira_absoluto_em <= criada_em + 10 min` (D11). Inatividade de 3 min, pelo relógio do banco. Cookie de acesso sem `Max-Age`.
- **Portão por lista fechada:** listar as próprias pendências, ver o documento pendente (inline, sem download), assinar e sair. Qualquer outra rota responde 404, inclusive holerite antigo, salário, dados pessoais e troca de PIN. Rota sem marcação explícita é negada.
- **Assinar pede o PIN de novo (S8).** A sessão de terceiro nunca registra aparelho nem abre recuperação.
- `Cache-Control: no-store`, e o service worker não guarda nada dessa sessão. A sessão é revogada no servidor ao concluir a assinatura (DEC-040); várias pendências por sessão é o P-R5.
- A evidência e o comprovante dizem "aparelho de terceiro" (DEC-042, 045). Depois, o aparelho próprio recebe um aviso com convite para trocar o PIN (DEC-040) e o botão "não fui eu" (A5). O efeito desse botão é o P-R6.

## 3. Salário visível ao gestor com a segunda trava (DEC-047, REQ-NUC-005, A10)
**Tabela própria.** A RLS filtra linhas, não colunas, e o `lida_app` é um papel só. Por isso o salário vai para `rh_salarios`, por vínculo (vigência, valor, origem). Ele nasce **cifrado**, na mesma migração da cifragem (P15, S10). O histórico de movimentações registra "salário alterado" com referência à linha, **sem valor**. O salário não sai da tabela restrita (A10).

**Imutável (D8).** Sem UPDATE nem DELETE: `REVOKE UPDATE, DELETE, TRUNCATE` do `lida_app`, mais gatilhos como no histórico. Correção é uma nova linha com `corrige_id`. O salário vigente sai de uma regra determinística, a maior `vigencia_inicio <= hoje` sem linha que a corrija, com desempate por `criado_em, id`.

**Políticas (D1).**
- RESTRICTIVE `FOR SELECT` usando `rh_pode_ver_salario(vinculo_id)`, que libera:
  - o titular;
  - o RH com a empresa no escopo;
  - o gestor do vínculo vigente (membro ativo com papel gestor, cuja pessoa é o gestor atual do vínculo, com o vínculo não desligado na data e no fuso do P14).
- `FOR INSERT WITH CHECK`: só RH com a empresa no escopo, **nunca no próprio vínculo**. Titular e gestor não gravam.
- Sem política de UPDATE nem de DELETE.
- `rh_pode_ver_sensivel(pessoa_id)` não muda (titular + RH; admin pelo P8): bancários e dependentes **não** abrem ao gestor.
- O que do histórico o gestor vê é o P-R7.

**A trava confia em colunas que o `lida_app` grava (D2, S5).** Gatilho `BEFORE INSERT OR UPDATE` em `rh_vinculos` e `rh_pessoas`, no molde do de `sis_membros`:
- só RH com a empresa no escopo, ou admin, altera gestor, empresa, pessoa, situação/desligamento e `rh_pessoas.usuario_id`;
- ninguém altera isso no próprio vínculo ou na própria pessoa;
- migração e seed passam só por `current_user = lida_dono`.

Sem isso, um gestor que se pusesse como gestor de alguém, ou que trocasse um `usuario_id`, leria salário, bancários e dependentes de qualquer pessoa.

**Integridade (D7).**
- FKs compostas: salário → vínculo, gestor → pessoa, e `rh_pessoas.usuario_id` → filiação.
- `CHECK (gestor_pessoa_id <> pessoa_id)`.
- Troca de gestor com data futura: a vigência fica no histórico, e o vínculo só muda na data (proposta; o mecanismo fica com o DBA).

**Limite do SECURITY INVOKER (D9).** A função lê `sis_membros`, o escopo de empresas do membro, `rh_vinculos` e `rh_pessoas` com a RLS de quem chama.
- **Sem ciclo:** nenhuma política dessas tabelas, nem as funções que elas chamam, pode ler `rh_salarios`, outra tabela sensível ou uma função de trava, nem diretamente nem por referência indireta. Senão o banco dá "infinite recursion detected in policy". O teste roda com cada papel e cobre `INSERT ... RETURNING`.
- **Falha fechada consciente:** se uma dessas tabelas ganhar política restritiva, a trava nega. Qualquer mudança nelas reabre esta revisão.
- Nada de `SECURITY DEFINER` com `row_security=off` (B3).

**Desempenho (D10).** Índice `(organizacao_id, vinculo_id, vigencia_inicio)`. Se crescer, `vinculo_id = ANY ((SELECT rh_vinculos_salario_visiveis())::uuid[])`. A mesma correção de sintaxe vale para o texto do ADR-002 §3.

**Auditoria.** Ver salário é `auditStrict` e o registro nunca leva o valor. O holerite segue fechado ao gestor até a Q-021. O limite residual do P16 continua.

## 4. Escopo do gestor = equipe do vínculo (DEC-047, REQ-NUC-006)
- `escopo.ts`: o gestor vê só pessoas de cujo vínculo vigente é o gestor. **Sai** "responsável pela obra de uma alocação ativa". O acesso acompanha a pessoa entre obras (Q-015).
- Vale para lista, `:id`, filhos, exportação, busca, contadores, ponto da equipe e pendências de documentos (REQ-DOC-008).
- O acesso termina na troca de gestor ou no desligamento, na data e no fuso do P14 (D7).

## 5. Migração e volta (D12)
- A volta revoga antes as sessões de terceiro abertas, porque a coluna `tipo` some.
- Antes de apagar `rh_salarios` ou `sis_pins`, é obrigatório um `pg_dump` dessas tabelas. Quem volta registra o arquivo no cabeçalho.
- Ida, volta e ida de novo, como no teste 19.

## 6. Risco de projeto a verificar: dono `lida_auth` x filiação de papéis (OT-002)
- **Problema:** pelo ADR-002, as funções são do `lida_auth`, e as migrações rodam como `lida_dono`. Hipótese a provar no banco (D, "só com prova"): um papel sem superusuário só cria a função como `lida_auth` (ou faz `ALTER FUNCTION ... OWNER TO lida_auth`) se for **membro** do `lida_auth`. O `db:check` da OT-002 recusa qualquer filiação dos três papéis, e o `npm run db` remove as que achar. As duas regras são incompatíveis se a hipótese se confirmar.
- **Proposta (não altera a OT-002):**
  1. Provar em `lida_test` o comportamento exato na versão do Postgres local (o arquiteto não conferiu).
  2. Se confirmado, recomendação: um passo separado e fechado, rodado pelo administrador do cluster (`lida` no local; papel administrativo equivalente no deploy), que só faz `ALTER FUNCTION ... OWNER TO lida_auth` numa lista fixa de funções criadas pela migração, com teste de catálogo conferindo o dono. Assim nenhuma filiação persiste e o `db:check` continua valendo.
  3. Alternativas: filiação temporária concedida e revogada dentro da migração (deixa uma janela e exige `CREATEROLE` ou ADMIN OPTION a alguém); ou uma exceção explícita `lida_dono → lida_auth` no `db:check`. Esta muda a OT-002 e exige nova OT e o checklist do Carlos.
- Responsável: DBA prova, e o Carlos escolhe no checklist estrutural.

## 7. O que muda em cada seção do ADR-002
- **Cabeçalho e Contexto:** DEC-036 a 053, REQ-DOC-004/007/010 e esta revisão.
- **§1:**
  - o `CanalCodigo` ganha `entrega-rh` (código exibido uma vez ao RH, meio de entrega de lista fechada);
  - `base/` recebe PIN, aparelhos e sessão de terceiro;
  - novo passo de dono do `lida_auth` (seção 6).
- **§2:**
  - "sem senha" vira "sem senha de login; PIN para assinar e para aparelho de terceiro";
  - blocos novos: PIN, aparelho próprio, sessão de terceiro e CPF + código em aparelho sem registro (S3);
  - 5 chaves; recuperação do PIN; `pin` mascarado no logger;
  - eventos novos: `pin_criado`, `pin_alterado`, `pin_recuperado`, `pin_falhou`, `pin_bloqueado`, `codigo_rh_gerado`, `codigo_rh_recibo`, `aparelho_registrado`, `aparelho_recusado_sessao_portal`, `login_terceiro`, `sessao_terceiro_encerrada`, `nao_fui_eu`.
- **§3:**
  - `sis_pins` e `sis_aparelhos` entram nas tabelas sem tenant, com as regras das seções 1 e 2;
  - `rh_salarios`, `rh_pode_ver_salario`, políticas por comando e gatilho de `rh_vinculos`/`rh_pessoas`;
  - regras de ciclo e de falha fechada;
  - sintaxe do `ANY` corrigida;
  - `escopo.ts` sem o responsável pela obra.
- **§4:** seção 8 abaixo. **Alternativas:** seção 9.
- **Consequências:**
  - 5ª chave;
  - limpar o navegador obriga a recuperação;
  - mudança em `rh_pessoas`, `rh_vinculos` ou `sis_membros` reabre esta revisão;
  - o passo de dono do `lida_auth`.
- **Pendências antes de dado real:**
  - R12 fica parcialmente atendido (DEC-036/040/051);
  - selo (DEC-055) e hash encadeado (A6), que têm decisão própria;
  - relatório da DEC-045 exportado só pelo RH, com 2FA recente e auditoria (S9);
  - `rh_salarios` cifrada (S10);
  - termo e validade jurídica (DEC-043/044, Q-040);
  - risco aceito do S2.
- **Pontos em aberto:**
  - P7 respondido pela DEC-047;
  - P4 e P6 parcialmente respondidos;
  - acrescentar P-R1 a P-R9.

## 8. Testes novos ou alterados (em `lida_test`, com `lida_dono` e `lida_app`)
**Alterados**
- **4 (catálogo):**
  - `sis_pins` sem privilégio nem política para o `lida_app`, listada como exceção;
  - `sis_aparelhos` só com SELECT para o `lida_app`;
  - `rh_salarios` com ENABLE/FORCE, só RESTRICTIVE `FOR SELECT` e `FOR INSERT`, e REVOKE de UPDATE, DELETE e TRUNCATE;
  - grafo das políticas de `sis_membros`, escopo de empresas, `rh_vinculos` e `rh_pessoas` sem referência, nem indireta, a tabela sensível ou função de trava;
  - dono das funções `= lida_auth` (seção 6);
  - FKs compostas novas, e FK entre tenants recusada.
- **5:**
  - titular, RH e admin sem acesso a `sis_pins`;
  - nenhum endpoint devolve hash de PIN;
  - o `lida_app` não grava em `sis_aparelhos`;
  - dois registros seguidos deixam um aparelho ativo.
- **6:** ninguém se torna gestor de alguém nem troca `usuario_id` sem ser RH no escopo ou admin; ninguém altera o próprio vínculo.
- **7:**
  - sai o "fim da alocação";
  - o responsável pela obra que não é gestor do vínculo recebe 404;
  - o gestor segue vendo a pessoa que muda de obra;
  - o acesso some na troca de gestor e no desligamento, inclusive na virada do dia no fuso do P14.
- **7a (URL):** gestor abrindo pela URL e pela API a pessoa, o vínculo e o salário de fora da equipe recebe 404 com corpo igual ao de id inexistente.
- **9:** ver salário grava a auditoria antes da resposta, sem o valor; se o insert falhar, o salário não é entregue.
- **10:**
  - código do RH: uso único, HMAC, autor, organização e meio gravados;
  - meio fora da lista é recusado;
  - o RH de A não gera código para usuário ativo em B (D5).
- **11:**
  - sessão de terceiro sem refresh, recusada pelo `CHECK` acima de 10 min, revogada ao assinar;
  - voltar, recarregar, ficar offline ou usar cookie antigo dá 401;
  - nada fica no cache.
- **16/17:** logs de PIN sem CPF, PIN nem código; o `env.ts` recusa `AUTH_PIN_KEY` ausente, curta ou repetida.
- **18:** rota sem marcação para sessão de terceiro é negada; nenhuma rota de portal escreve PIN; PIN nunca na URL.
- **19:** volta da migração com sessão de terceiro aberta e `pg_dump` exigido antes de apagar tabela.

**Novos**
- **20 (PIN):**
  - RH não define nem vê PIN, nem chamando a API direto;
  - o PIN só é criado em sessão do titular no aparelho próprio;
  - PIN fraco é recusado;
  - sem PIN certo não há assinatura, nem pela API;
  - a 6ª tentativa em terceiro bloqueia mesmo com o PIN certo, e o dono segue assinando no próprio aparelho;
  - **50 tentativas paralelas liberam no máximo 5 conferências** (D3);
  - tempo e resposta iguais para CPF inexistente, sem PIN, desligado e bloqueado (S6);
  - trocar o PIN derruba sessões e avisa o aparelho anterior.
- **21 (aparelhos e terceiro):**
  - sessão de terceiro recebe 404 em holerite antigo, salário, dados pessoais e troca de PIN;
  - assinar pede o PIN de novo;
  - a sessão de terceiro não registra aparelho nem abre recuperação;
  - CPF + código em aparelho sem registro cai na recuperação;
  - registro recusado em navegador com sessão de portal;
  - cookie de aparelho de outro usuário não vale;
  - comprovante marcado "aparelho de terceiro".
- **22 (salário no banco):**
  - com o `where` esquecido, o gestor lê só os vínculos de que é gestor vigente;
  - 0 linhas fora da equipe e depois da troca de gestor;
  - 0 linhas de bancários e dependentes da própria equipe;
  - titular, gestor e RH fora do escopo não inserem salário, e RH não insere no próprio vínculo;
  - nenhum papel consegue UPDATE ou DELETE;
  - sem recursão em SELECT e em `INSERT ... RETURNING`, com cada papel.
- **23 (marca do RH):** PIN criado ou trocado por código do RH gera evento com autor, aviso ao aparelho anterior e marca nas assinaturas da janela do P-R4, inclusive no primeiro acesso (S1).

## 9. Alternativas descartadas
- **Salário como coluna do vínculo ou do histórico:** a RLS não filtra coluna.
- **Estender `rh_pode_ver_sensivel` ao gestor:** abriria bancários e dependentes.
- **`SECURITY DEFINER` para ler o vínculo:** exige `row_security=off`, que falha (B3).
- **PIN em `sis_credenciais` com política do titular:** expõe o hash ao `lida_app`.
- **Contador único de erros:** permite o bloqueio malicioso (A3).
- **Recibo só no app:** o próprio RH poderia confirmar (S2).

## 10. Pontos em aberto (o fundador ou o Carlos decide)
- **P-R1 — Volta ao app quando a sessão de 30 dias vence. [fundador, via Maestro]**
  - Conflito de leitura: a DEC-039 diz "código só no primeiro acesso e na recuperação"; a DEC-052 mantém CPF + código no login do aparelho próprio, e a sessão é absoluta (DEC-034).
  - Opções:
    - (a) código novo a cada 30 dias, com o S3 obrigatório. O corpo deste ADR já está assim;
    - (b) renovar só no aparelho próprio, com PIN (muda a DEC-052);
    - (c) sessão mais longa no aparelho próprio (muda a DEC-034).
  - **Segurança:** (b); mantida a DEC-052, (a) com o S3.
  - **Arquiteto:** (a) enquanto a DEC-052 valer. Se a Q-043 mostrar muita gente sem e-mail (entrega do RH todo mês), (b) é tecnicamente viável com o contador do caminho próprio.
- **P-R2 — Aparelho próprio:** um por vez (recomendado, segurança concorda) ou vários; validade do cookie `lida_ap` (recomendação: sem prazo curto, revogado na recuperação).
- **P-R3 — Validade do código do RH.** Recomendação: uso único e curta (ex.: 24 h, para entrega em mãos). A segurança concorda.
- **P-R4 — Janela da marca depois de código do RH.**
  - **Segurança:** até o titular entrar por canal próprio (e-mail ou SMS), **sem teto de dias**.
  - **Arquiteto:** o mesmo gatilho, **com teto**. Quem não tem e-mail nunca entra por canal próprio e teria todas as assinaturas marcadas para sempre, o que dilui o sentido da marca.
  - Decide o fundador, ouvido o jurídico sobre o efeito da marca.
- **P-R5 — Várias pendências em aparelho de terceiro:** (a) uma por sessão, leitura literal da DEC-040 (recomendado até a decisão); (b) em sequência na mesma sessão.
- **P-R6 — Efeito do "não fui eu".** Recomendação: derruba sessões, bloqueia o PIN até a recuperação e alerta o RH, sem anular a assinatura sozinho (jurídico).
- **P-R7 — O que do salário o gestor vê. [Aminadabe]**
  - **Segurança:** só o salário vigente.
  - **Arquiteto:** o histórico do vínculo atual, sem vínculos anteriores, porque o REQ-NUC-005 aprovado diz "gestor vê o histórico da própria equipe, inclusive salário". Ficar só com o vigente pede ajuste no REQ.
  - A trava atende às duas opções; muda só o filtro de vigência na função.
- **P-R8 — Números** (6 dígitos, 5 erros, 15 min/1 h/24 h, terceiro 10 + 3 min). Recomendação: ponto de partida, revisto no piloto.
- **P-R9 — Forma do recibo do código do RH (DEC-050, S2). [Carlos/Aminadabe]**
  - Opções:
    - (a) recibo em papel assinado pelo colaborador na entrega, digitalizado pelo RH e ligado ao evento;
    - (b) entrega ou conferência por uma segunda pessoa do RH;
    - (c) só no app (descartado pelo S2).
  - O RH da Peniel são 2 pessoas e há obras em outros estados: (b) trava a operação quando uma delas falta, não funciona à distância e não protege contra as duas juntas.
  - **Recomendação:** (a) como regra, com aviso ao aparelho anterior e ao e-mail e com a marca do S1, mais o risco aceito por escrito para quem não tem e-mail nem aparelho anterior.
  - Obra fora do estado sem RH presente não tem meio de entrega permitido hoje (lista fechada, R11): ponto do P4, a levar ao fundador.
- Continuam abertos e afetados: P8 (admin na trava), P14 (data e fuso de corte), P15 (cifragem; `rh_salarios` nasce com ela, S10) e P16 (limite residual).

## 11. Aprovação provisória (branch noite-2026-12-08)
Escolhas para poder construir. **Nada aqui é decisão do fundador**; o Carlos confirma ou troca antes de qualquer merge na main.

| Ponto | Usado na branch | Critério |
|---|---|---|
| P-R1 | (a) código novo quando a sessão vence | DEC-052 vigente |
| P-R2 a P-R6, P-R8, P-R9 | recomendação do arquiteto | só afetam a E3a; nada disso é construído na E1 |
| P-R7 | gestor vê o histórico salarial do vínculo atual | REQ-NUC-005 aprovado |
| P8 | admin sem papel de RH não lê dado sensível | recomendação dos pareceres (R16), mais restritiva |
| P10 | argon2id ou bcrypt 12, o Dev mede e registra | R10 |
| P14 | acesso negado a partir do dia seguinte ao desligamento, fuso America/Sao_Paulo | recomendação da segurança |
| P15 | cifra na aplicação (AES-256-GCM), chave própria em variável de ambiente, versão da chave gravada | **mecanismo provisório**: o ADR de cifragem continua devido antes de dado real |
| Seção 6 | passo do administrador do cluster para o dono das funções, sem filiação de papéis | recomendação do arquiteto, sujeita à prova no banco |

