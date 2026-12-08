# ADR-002 rev. 1 — PIN de assinatura, aparelho de terceiro, salário ao gestor e escopo por equipe

- Data: 08/12/2026 · OT-003 (trilha E) · Status: **Proposto — aguardando o Carlos** (faltam os pareceres do DBA e da seguranca-lgpd e o checklist estrutural) · Revisa o ADR-002 (aceito, DEC-034), que **não** é editado até a aprovação.
- Entrada: DEC-036 a DEC-053; REQ-NUC-004 a 007; REQ-DOC-004, 007, 008, 010; parecer `docs/controle/qa/2026-12-08-PRD-P2-seguranca-lgpd.md` (A1 a A6, A10). Selo do PDF (DEC-055) e hash encadeado (A6) têm decisão própria: só citados aqui. O PDF de exemplo (DEC-056) vem depois desta revisão.
- Convenção: **[PROPOSTA]** = número ou mecanismo que não está em decisão; vale só se o Carlos aprovar.

## 1. PIN de assinatura (DEC-038, 049, 050, 051, 052)
**Uso.** O PIN confirma cada assinatura e é o fator de entrada em aparelho de terceiro. No aparelho próprio o login continua CPF + código (DEC-052). O PIN não é senha de login no aparelho próprio.

**Criação.** Só numa sessão do titular, aberta por CPF + código, no aparelho que acabou de ser registrado como próprio (seção 2), no primeiro acesso ou na recuperação (REQ-DOC-010). Não existe rota, função ou tela em que RH, gestor ou admin informe, veja ou redefina o PIN (DEC-049; R11). Quem não consegue criar no próprio aparelho vai para o papel (DEC-041).

**Regra do PIN [PROPOSTA, A4].** Mínimo de 6 dígitos; recusa sequência, repetição, data de nascimento e trecho do CPF. Viaja só no corpo do POST; o logger passa a mascarar `pin` (R14).

**Armazenamento [PROPOSTA].**
- Tabela própria `sis_pins` (1 por usuário), **sem nenhuma política para o `lida_app`**: nem o titular lê o próprio hash. Acesso só por funções `SECURITY DEFINER` do `lida_auth`, no padrão do ADR-002 §3 (contrato mínimo, `search_path` fixo, sem `row_security=off`, `EXECUTE` só para o `lida_app`).
- Hash: `argon2id(HMAC(AUTH_PIN_KEY, "pin:" || usuario_id || pin))`, com versão da chave. O argon2 roda na API (o Postgres não tem argon2), então a função de conferência devolve o hash ao processo da API, como `sis_usuario_por_email` faz com `senha_hash`. Com 10^6 PINs possíveis, o argon2 sozinho cai offline num vazamento do banco; a chave fora do banco é o que segura (A4).
- Chave nova (5ª) `AUTH_PIN_KEY`, e não o prefixo `pin:` na `AUTH_HMAC_KEY`: o PIN não pode ser recalculado na rotação (não há PIN em claro guardado), então a troca de chave é feita no próximo uso certo, com as duas versões ativas na transição. O `env.ts` passa a conferir 5 chaves.
- Funções (lista final com o Dev): `sis_pin_definir(aparelho_hash, pin_hash)` (exige sessão do titular no aparelho próprio e código consumido há pouco ou PIN atual conferido); `sis_pin_para_conferir(...)` (devolve hash e estado de bloqueio, ou nada); `sis_pin_registrar_resultado(...)`.

**Tentativas e bloqueio (DEC-051, A3) [PROPOSTA nos números].** Dois contadores separados, guardados em `sis_pins`:
- **entrada em aparelho de terceiro** (CPF + PIN): 5 erros bloqueiam só a entrada por terceiro daquele CPF; bloqueio temporário e progressivo (ex.: 15 min, 1 h, 24 h); na 6ª tentativa nem o PIN certo passa. Soma-se o limite por IP e por identificador de aparelho, `failClosed`, chave HMAC `rl:`;
- **assinatura no aparelho próprio** (sessão já autenticada): 5 erros bloqueiam a assinatura temporariamente, só nesse caminho. Os erros de terceiro **nunca** contam aqui, então um colega que erra o CPF de outro não impede o dono de assinar no próprio celular (DEC-051). Saída antecipada do bloqueio: recuperação por código.
- Todo bloqueio gera evento e aviso ao titular (só aviso e link, REQ-SOL-007). Resposta e caminho no banco iguais para CPF inexistente, sem PIN, desligado ou bloqueado (R3).

**Recuperação (DEC-039, 050).** Código novo (e-mail; SMS quando houver custo validado; ou gerado pelo RH) → login CPF + código → o aparelho passa a ser o próprio → PIN novo. A troca derruba **todas** as sessões, inclusive as de terceiro (A4), e avisa o titular no aparelho e por e-mail quando houver (A1).
- **Código gerado pelo RH:** HMAC no banco, mostrado uma única vez na tela do RH, uso único, invalida os anteriores; nunca vai a gestor ou encarregado (R11). Registra quem gerou, quando e o meio de entrega. **Recibo** [PROPOSTA]: ao usar o código, o colaborador confirma no app "recebi o código de [nome do RH] em [data]", gravado como evento; validade em aberto (P-R3).
- Assinaturas feitas logo após uma troca de PIN por código do RH saem **marcadas** no comprovante e no relatório (A1) [PROPOSTA]; a janela da marca é o P-R4. O relatório de auditoria traz o ciclo do PIN (criação, trocas, recuperações, bloqueios, erros; DEC-045).

## 2. Aparelho próprio, aparelho de terceiro e sessão restrita (DEC-040, 051)
**Aparelho próprio [PROPOSTA, A2].** No primeiro acesso ou na recuperação, a API grava um cookie HttpOnly `__Host-lida_ap` com 256 bits aleatórios e guarda só o SHA-256 em `sis_aparelhos` (usuario_id, hash, origem `primeiro_acesso|recuperacao`, registrado_em, ativo; política `usuario_id = sis_usuario_atual()`). Um próprio por vez: registrar outro desativa o anterior (P-R2). Limite aceito: o cookie identifica o navegador, não o hardware; limpar dados do navegador exige recuperação. **Hipótese a testar:** o PWA instalado no Android compartilha o cookie com o Chrome (não conferido).

**Sessão de terceiro [PROPOSTA nos números, A5].** Entrada por CPF + PIN em aparelho sem `lida_ap` válido.
- `sis_sessoes.tipo = 'terceiro'`; sem refresh; cookie de acesso sem `Max-Age`; prazo absoluto de 10 min e inatividade de 3 min, pelo relógio do banco.
- Portão por lista fechada no servidor: listar as próprias pendências de assinatura, ver o documento pendente (inline, sem download), assinar, sair. Toda outra rota responde 404 (holerite antigo, salário, dados pessoais, troca de PIN). Regra estrutural: rota sem marcação explícita é negada à sessão de terceiro.
- Respostas com `Cache-Control: no-store`; o service worker não guarda nada dessa sessão.
- Encerramento: a sessão é revogada no servidor ao concluir a assinatura (DEC-040); várias pendências na mesma sessão é o P-R5.
- Evidência e comprovante registram "aparelho de terceiro" (DEC-042, 045). Aviso posterior ao titular no aparelho próprio, convidando a trocar o PIN (DEC-040), com o botão "não fui eu" (A5), cujo efeito é o P-R6.

## 3. Salário visível ao gestor com a segunda trava (DEC-047, REQ-NUC-005, A10)
- **Salário fica fora de tabela aberta.** RLS é por linha, não por coluna, e o `lida_app` é um papel só; GRANT por coluna não distingue gestor de RH. Então: tabela `rh_salarios` por vínculo (vigência, valor, origem), imutável no padrão do histórico (só INSERT e SELECT, gatilhos de UPDATE/DELETE/TRUNCATE). O histórico de movimentações (REQ-NUC-005) registra "salário alterado" com referência à linha de `rh_salarios`, **sem valor anterior nem novo**; a linha do tempo junta os valores só para quem a trava libera. O salário não sai da tabela restrita (A10).
- **Duas funções, não uma.** `rh_pode_ver_sensivel(pessoa_id)` continua igual (titular + RH no escopo; admin pelo P8): bancários e dependentes **não** abrem ao gestor. Nova `rh_pode_ver_salario(vinculo_id)`: titular do vínculo, ou RH com a empresa do vínculo no escopo, ou **gestor do vínculo vigente** (membro ativo com papel gestor, cuja pessoa é o `gestor` atual do vínculo, e vínculo não desligado). Política RESTRICTIVE de `rh_salarios` usa só a segunda.
- **Limite do SECURITY INVOKER.** A função lê `sis_membros`, `rh_vinculos` e `rh_pessoas` com a RLS de quem chama. Hoje essas tabelas só têm isolamento por organização, então o gestor enxerga as linhas necessárias. Duas regras, com teste de catálogo:
  1. **sem ciclo:** nenhuma política de `sis_membros`, `rh_vinculos` ou `rh_pessoas` pode ler `rh_salarios`, tabela sensível ou função de trava; senão o Postgres para com "infinite recursion detected in policy";
  2. **falha fechada consciente:** se uma dessas tabelas ganhar política restritiva por escopo, a função passa a devolver falso e o gestor perde o salário (nega, não vaza). Qualquer mudança nelas reabre esta revisão.
- Continua **SECURITY INVOKER**, sem `SECURITY DEFINER` + `row_security=off` (B3). A ligação usuário↔pessoa (ex.: `rh_pessoas.usuario_id`) e a coluna do gestor no vínculo ficam com o DBA, com FK composta. Desempenho: mesma saída do ADR-002 (`vinculo_id = ANY ((SELECT rh_vinculos_salario_visiveis()))`) se crescer.
- Ver salário é `auditStrict` (registro antes da resposta), com o quê e de quem, nunca o valor. O holerite continua fechado ao gestor até a Q-021 (REQ-DOC-008).
- Mesmo limite residual do P16: a trava confia em `app.usuario_id`.

## 4. Escopo do gestor = equipe do vínculo (DEC-047, REQ-NUC-006)
- `escopo.ts`: gestor vê só pessoas de cujo vínculo vigente é o gestor. **Sai** "responsável pela obra de uma alocação ativa". O acesso acompanha a pessoa entre obras (Q-015). Vale para lista, `:id`, filhos, exportação, busca, contadores, ponto da equipe (REQ-PON) e pendências de documentos (REQ-DOC-008).
- O acesso termina quando o vínculo passa a ter outro gestor ou é desligado; a data de corte segue o P14 (proposta: dia seguinte, fuso a validar). Um gestor novo vê o histórico do vínculo atual inteiro; vínculos anteriores da mesma pessoa, não [PROPOSTA, P-R7].
- Mesma regra no banco só para o salário (seção 3); o resto do escopo do gestor segue na camada de serviço, como no ADR-002.

## 5. O que muda em cada seção do ADR-002
- **Contexto e cabeçalho:** citar DEC-036 a 053, REQ-DOC-004/007/010 e esta revisão.
- **§1 Estrutura:** `CanalCodigo` ganha a implementação `entrega-rh` (código exibido uma vez ao RH; fecha a parte do P4 que a DEC-050 decidiu). Pasta `base/` recebe PIN, aparelhos e sessão de terceiro.
- **§2 Autenticação:** "Colaborador: CPF + código, sem senha" vira "sem senha de login; PIN de assinatura e de entrada em terceiro"; novos blocos "PIN", "Aparelho próprio" e "Sessão de terceiro"; "Chaves": 5 chaves (`AUTH_PIN_KEY`); "Recuperação": PIN por código, inclusive do RH; logger mascara `pin`; auditoria de login ganha `pin_criado`, `pin_alterado`, `pin_recuperado`, `pin_falhou`, `pin_bloqueado`, `codigo_rh_gerado`, `codigo_rh_recibo`, `aparelho_registrado`, `login_terceiro`, `sessao_terceiro_encerrada`, `nao_fui_eu`.
- **§3 RLS:** `sis_pins` (sem política para o `lida_app`) e `sis_aparelhos` na lista de tabelas sem tenant; `rh_salarios` e `rh_pode_ver_salario` ao lado de `rh_pode_ver_sensivel`; regra "sem ciclo" e "falha fechada"; histórico de salário sem valor; `escopo.ts` sem responsável pela obra.
- **§4 Testes:** ver seção 6. **Alternativas:** acrescentar as da seção 7. **Consequências:** 5ª chave; reset de PIN quando o navegador perde o cookie; mudança de política em `rh_pessoas`/`rh_vinculos`/`sis_membros` reabre esta revisão.
- **Pendências antes de dado real:** R12 fica parcialmente atendido (DEC-036/040/051); entram selo (DEC-055) e hash encadeado (A6), por decisão própria; texto do termo e validade jurídica (DEC-043/044, Q-040).
- **Pontos em aberto:** P7 **respondido** pela DEC-047 (gestor vê salário da equipe, contra a recomendação anterior); P4 parcialmente decidido (DEC-039/050); P6 parcialmente respondido (DEC-036/040); acrescentar P-R1 a P-R8.

## 6. Testes novos ou alterados (todos em `lida_test`, com `lida_dono` e `lida_app`)
- **Alterado 4 (catálogo):** `sis_pins` sem política para o `lida_app`; `rh_salarios` com ENABLE/FORCE, restritiva e gatilhos de imutabilidade; nenhuma política de `sis_membros`, `rh_vinculos`, `rh_pessoas` cita `rh_salarios`, tabela sensível ou função de trava.
- **Alterado 5:** titular, RH e admin leem 0 linhas de `sis_pins` pelo `lida_app` e nenhum endpoint devolve hash de PIN (parecer, teste 1); `sis_aparelhos` de outro dá 0 linhas.
- **Alterado 7:** sai "o acesso do gestor some no dia seguinte ao fim da alocação". Entra: responsável pela obra que não é gestor do vínculo recebe 404 para quem está alocado na obra dele; gestor segue vendo a pessoa quando ela muda de obra; acesso some na troca de gestor do vínculo e no desligamento, na data do P14.
- **Alterado 9:** ver salário grava auditoria antes da resposta; registro sem valor; falha no insert não entrega o salário.
- **Alterado 10:** código do RH: uso único, HMAC, registro de autor e meio, recibo gravado no uso.
- **Alterado 11:** sessão de terceiro sem refresh; recusada após o prazo absoluto e a inatividade; revogada ao assinar (voltar, recarregar, offline ou cookie antigo → 401; nada no cache; parecer, teste 5).
- **Alterado 16/17:** logs dos fluxos de PIN sem CPF, PIN ou código; `env.ts` recusa `AUTH_PIN_KEY` ausente, curta ou repetida.
- **Alterado 18:** rota sem marcação de sessão de terceiro é negada; nenhuma rota de RH/gestor/admin escreve PIN; PIN nunca na URL.
- **Novo 20 (PIN):** RH não define nem vê PIN, nem chamando a API direto (REQ-DOC-010 CA3); PIN só criado com sessão do titular no aparelho próprio; regra de PIN fraco; sem PIN certo não assina, também pela API (REQ-DOC-004 CA5); 6ª tentativa em terceiro bloqueia mesmo com PIN certo, e o dono segue assinando no próprio aparelho (DEC-051); resposta e idas ao banco iguais para CPF inexistente, sem PIN, desligado e bloqueado; troca de PIN derruba todas as sessões e avisa o titular.
- **Novo 21 (terceiro):** sessão de terceiro recebe 404 em holerite antigo, salário, dados pessoais e troca de PIN; só vê pendências próprias; comprovante e evidência marcam "aparelho de terceiro"; aviso posterior chega ao aparelho próprio.
- **Novo 22 (salário no banco, A10):** com `where` esquecido, gestor lê salário só dos vínculos de que é gestor vigente; 0 linhas fora da equipe (parecer, teste 10) e depois da troca de gestor; gestor lê 0 linhas de bancários e dependentes da própria equipe; colaborador só o próprio; RH fora do escopo da empresa, 0 linhas.
- **Novo 23 (código do RH e marca):** troca de PIN por código do RH gera evento com autor, aviso ao titular e marca na assinatura seguinte (parecer, teste 6).

## 7. Alternativas descartadas
- **Salário como coluna do vínculo ou do histórico:** RLS não filtra coluna; abriria o valor a todo leitor da linha.
- **Estender `rh_pode_ver_sensivel` ao gestor:** abriria bancários e dependentes (fora da DEC-047).
- **`SECURITY DEFINER` para ler o vínculo sem RLS:** exige `row_security=off`, que falha com dono sem BYPASSRLS (B3).
- **PIN em `sis_credenciais` com a política do titular:** o titular (ou API comprometida na sessão dele) leria o hash; tabela fechada é mais simples de provar.
- **Contador único de erros de PIN:** permite o bloqueio malicioso (A3) e contraria a DEC-051.

## 8. Pontos em aberto (opções e recomendação)
- **P-R1 — Volta ao app quando a sessão de 30 dias vence. [DECIDIR fundador via Maestro] — conflito entre decisões.** A DEC-039 diz "código só no primeiro acesso e na recuperação do PIN"; a DEC-052 e o REQ-NUC-006 mantêm CPF + código no login do aparelho próprio, e a sessão é absoluta de 30 dias (DEC-034). Opções: (a) código novo a cada 30 dias (para quem não tem e-mail, entrega do RH todo mês); (b) no aparelho próprio registrado, renovar com PIN (muda a DEC-052); (c) sessão mais longa no aparelho próprio (muda a DEC-034). Recomendação: ler a DEC-039 como "nenhum código por assinatura" e ficar com (a), medindo o custo pela Q-043; o arquiteto não escolhe entre (b) e (c) sem o fundador.
- **P-R2 — Mais de um aparelho próprio?** (a) um por vez; (b) vários. Recomendação: (a), mais simples de provar no comprovante.
- **P-R3 — Validade do código do RH e forma do recibo.** Recomendação: uso único, validade curta (ex.: 24 h, para entrega em mãos) e recibo no app no momento do uso; jurídico confirma se o recibo digital basta (DEC-050).
- **P-R4 — Janela da marca após troca por código do RH.** (a) N dias; (b) até o titular entrar por canal próprio (e-mail ou SMS). Recomendação: (b), com teto de dias.
- **P-R5 — Várias pendências em aparelho de terceiro.** (a) uma assinatura por sessão (leitura literal da DEC-040); (b) em sequência na mesma sessão, fechando na última ou por inatividade. Recomendação: (a) até o fundador decidir.
- **P-R6 — Efeito do "não fui eu".** Recomendação: derrubar sessões, bloquear o PIN até recuperação e abrir alerta ao RH, sem anular a assinatura sozinho (decisão jurídica).
- **P-R7 — Gestor novo vê o histórico salarial anterior a ele no mesmo vínculo?** Recomendação: sim no vínculo atual, não em vínculos anteriores; validar com a Aminadabe.
- **P-R8 — Números de PIN e bloqueio** (6 dígitos, 5 erros, 15 min/1 h/24 h, sessão de terceiro 10 min + 3 min). Recomendação: aceitar como ponto de partida e revisar no piloto.
- Ainda abertos do ADR-002 e afetados: P8 (admin na trava), P14 (data de corte), P15 (cifragem; `rh_salarios` nasce com ela? recomendação: sim, mesma migração), P16 (limite residual).
