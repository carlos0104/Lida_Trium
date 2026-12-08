# FASE 3 — PRD Lida v1 · Parte 1: Núcleo e Solicitações/Aprovações

26/11/2026 · Status: **PRD (PARTE 1) APROVADO em 28/11/2026 (DEC-033)**; REQ-NUC-006 revisado em 29/11/2026 (DEC-034, DEC-035); revisado em 08/12/2026 com o Briefing de RH 02 (DEC-047) · Cópia do projeto "Aplicação RH" em 28/11/2026.
Produto: **Lida**. Assistente de IA: **Lida IA**.

**Convenções**
- Prioridade: P0 (sem isso o sistema não funciona), P1 (essencial para o MVP), P2 (pode aguardar), P3 (futuro).
- Itens **[VALIDAR RH]** são regras propostas que precisam da confirmação da gestora. Não são regra definida.

## 0. Mapa do PRD v1
| Parte | Módulo | Prefixo |
|---|---|---|
| 1 | Núcleo (organização, pessoas, acesso, auditoria) | REQ-NUC |
| 1 | Solicitações e aprovações | REQ-SOL |
| 2 | Documentos, assinatura e ciência | REQ-DOC |
| 2 | Ponto e ocorrências | REQ-PON |
| 3 | Admissão digital | REQ-ADM |
| 3 | App do colaborador | REQ-APP |
| 4 | Portal do gestor/RH | REQ-PNL |
| 4 | Central do contador | REQ-CTB |
| — | Requisitos não funcionais | RNF |

## 1. Papéis de usuário
| Papel | Quem é | Enxerga |
|---|---|---|
| **Administrador da conta** | Dono/TI do cliente | Configurações, empresas, usuários, plano |
| **RH** | Gestora e assistente | Todas as pessoas das empresas a que tem acesso, inclusive dados sensíveis |
| **Gestor** | Líder de equipe/obra | **Só a própria equipe** (gestor do vínculo, em qualquer obra); vê o **salário só da própria equipe** (DEC-047); sem dados de saúde, sem dados bancários. Holerite: em aberto (Q-021) |
| **Colaborador** | CLT ou PJ | Só os próprios dados |
| **Contador** | Usuário externo da contabilidade | Pacotes e solicitações que exigem a contabilidade, das empresas liberadas |
| **Candidato** | Pré-admissão | Só o próprio processo de admissão (Parte 3) |

---

## MÓDULO NÚCLEO

### REQ-NUC-001 · Grupo e empresas (CNPJs) — P0
- **Problema:** a Peniel tem 6 CNPJs, 3 com colaboradores; hoje controla tudo em planilhas.
- **Como funciona:** uma conta Lida (o grupo) com N empresas: CNPJ, razão social, nome fantasia, endereço, situação (ativa, inativa, aguardando inativação), contabilidade responsável.
- **Regras:** CNPJ único na conta e validado pelo dígito verificador · empresa inativa não aceita novos vínculos, mas mantém o histórico · não inativa com vínculos ativos (lista as pessoas).
- **Campos:** cnpj*, razao_social*, nome_fantasia, endereco, situacao*, contabilidade_id, data_inativacao, signatario_contrato (N14: quem assina o contrato por aquele CNPJ).
- **CA1** CNPJ inválido ou duplicado rejeitado com mensagem clara · **CA2** não inativa empresa com vínculo ativo; mostra pendências · **CA3** relatórios filtram por empresa.

### REQ-NUC-002 · Unidades e obras — P0
- "Local de trabalho" do tipo **unidade fixa** ou **obra**. Obra: cliente (opcional), cidade/UF, início, previsão de fim, situação (planejada, ativa, encerrada), responsável (gestor). Pertence a uma empresa.
- **Regras:** obra encerrada não recebe alocações · pessoa tem **um local principal** e pode ter **alocações temporárias** com início e fim.
- **Dependência:** na v2 sincroniza com o RDO/Diário de Obras (DEC-013); na v1 é cadastrada na Lida com o mesmo identificador global.
- **CA1** painel filtra por obra · **CA2** histórico mostra por quais obras a pessoa passou · **CA3** ao encerrar obra com alocados, o sistema avisa.

### REQ-NUC-003 · Cargos/funções e estrutura — P0
- Catálogo de cargos com CBO (opcional), descrição e **requisitos da função** (documentos de admissão, NRs, exames, kit de EPI), usados por admissão (v1), vencimentos (v1.1) e EPI (v1.1).
- **Regra:** mudar requisitos não altera retroativamente pendências concluídas; gera pendência só do que passou a ser exigido. [VALIDAR RH]
- **CA1** checklist de admissão nasce dos requisitos do cargo.

### REQ-NUC-004 · Pessoa e vínculo (CLT e PJ) — P0
- **Problema:** 70 CLT e 15 PJ; o PJ não tem folha, mas tem contrato, documentos e precisa de acesso à obra.
- **Pessoa:** dados pessoais únicos, identificador global (DEC-013) e CPF. **Vínculo:** pessoa × empresa, tipo **CLT** ou **PJ** (só esses dois; Q-014, DEC-047), com cargo, local principal, gestor, início/fim, situação e, se PJ, CNPJ do prestador e contrato. Vínculos sucessivos (recontratação) ou, raramente, simultâneos.
- **Situações:** `pré-admissão → ativo → afastado → ativo → em desligamento → desligado`.
- **Adiantamento (N6):** a opção de receber é registrada no vínculo na admissão e não muda depois; correção de erro em aberto (Q-047).
- **Regras:** CPF único por conta e validado · dados pessoais (nome, CPF, nascimento, contato, endereço, bancários, dependentes) na pessoa; cargo, local e gestor no vínculo · bancários, dependentes e salário são **sensíveis** · PJ fora do pacote da folha, mas conta no quadro.
- **Eventos:** `colaborador.admitido`, `colaborador.alterado`, `colaborador.afastado`, `colaborador.desligado`, com dados mínimos.
- **CA1** quadro mostra CLT e PJ separados · **CA2** recontratar reaproveita a pessoa e cria novo vínculo · **CA3** eventos gravados a cada mudança de situação.

### REQ-NUC-005 · Histórico de movimentações — P0
- Toda mudança em vínculo, cargo, salário (registrado na Lida, com histórico de reajustes; Q-013, DEC-047), local, gestor ou situação gera registro com vigência, valor anterior, valor novo, quem, quando e solicitação de origem.
- **Regras:** histórico **imutável** (correção = novo registro) · gestor vê o histórico da própria equipe, **inclusive salário**, e de nenhuma outra · salário é dado sensível: toda visualização é auditada (REQ-NUC-007) e ele entra na segunda trava no banco (ADR-002, a revisar pela trilha E).
- **CA1** linha do tempo da pessoa mostra todas as movimentações em ordem, com autor e solicitação de origem · **CA2** gestor não vê o salário de pessoa fora da equipe, nem pela URL ou API (teste negativo), e a visualização do salário aparece na auditoria.

### REQ-NUC-006 · Usuários, login e perfis — P0
- Colaborador entra com **CPF + código de uso único** (sem senha). RH, gestor e administrador: e-mail, senha e **2FA por app** (padrão do CRM Trium). Permissão = papel + **escopo** (empresas, locais, equipe).
- **Canal do código (revisado pela DEC-035, 29/11/2026):** durante o desenvolvimento, só **e-mail**. Antes do piloto, a v1 precisa de um caminho **sem custo** para quem não tem e-mail: **código de ativação gerado pelo RH e entregue em mãos**. Esse desenho passa pela trilha E (ADR-002, P4 e R11), e os atalhos proibidos continuam proibidos. SMS/WhatsApp ficam para depois, com custo validado [VALIDAR custo] (RISK-015). Quantos não têm e-mail: Q-043 ★.
- **PIN de assinatura (DEC-038 a 040, 049, 052):** o colaborador cria o PIN no próprio aparelho, no primeiro acesso; o RH nunca o vê nem define. Serve para assinar e para entrar em aparelho de terceiro. No próprio aparelho o login continua sendo CPF + código. Desenho pela trilha E (revisão do ADR-002).
- **Regras:** gestor só acessa pessoas da própria **equipe** (gestor do vínculo); o acesso acompanha a pessoa entre obras (Q-015, DEC-047) · desligado perde o acesso de colaborador na data do desligamento (portal do ex-colaborador na v2) · sessão do colaborador 30 dias no PWA; do RH, gestor e admin 8 horas; ambas absolutas, sem renovar com o uso (DEC-034) [VALIDAR RH].
- **CA1** gestor não abre, nem pela URL, pessoa fora do escopo (teste negativo obrigatório) · **CA2** login por código funciona em Android básico com 3G · **CA3** (antes do piloto) colaborador sem e-mail consegue o primeiro acesso com o código de ativação entregue pelo RH.

### REQ-NUC-007 · Auditoria — P0
- Registro de acesso e alteração de dados pessoais e sensíveis: quem, o quê, quando, IP, dispositivo. Inclui **visualização** de dado sensível (documento, salário, ASO).
- **Regra:** log não pode ser apagado nem editado pela interface; retenção mínima 5 anos [VALIDAR jurídico].
- **CA1** o RH responde "quem viu o documento X da pessoa Y".

### REQ-NUC-008 · LGPD: consentimento, finalidade e retenção — P0
- Termo de uso e aviso de privacidade no primeiro acesso · base legal por tipo de dado · retenção configurável por tipo de documento, com padrões da legislação trabalhista [VALIDAR jurídico] · titular exporta os próprios dados.
- Recomendação: revisão jurídica antes do piloto.

---

## MÓDULO SOLICITAÇÕES E APROVAÇÕES

### Fluxo
```
Gestor (ou colaborador) cria → RH analisa → [aprovação adicional, se configurada]
→ RH executa / envia à contabilidade → Contabilidade confirma → Concluída
            ↘ Devolvida para ajuste ↗          ↘ Cancelada (com motivo)
```

### REQ-SOL-001 · Tipos de solicitação — P1
"RH" nesta parte é o departamento administrativo (nome usado pela Peniel).
| Tipo | Quem abre | Campos específicos |
|---|---|---|
| Férias | Colaborador (sugere a data) ou gestor | Período(s), abono pecuniário, adiantamento do 13º |
| Admissão / solicitação de vaga (N1) | Gestor | Cargo, quantidade, empresa, local/obra, salário proposto, data desejada, justificativa |
| Pagamento excepcional (N2) | Gestor | Anexo e justificativa; a Lida registra e envia, não paga nem calcula |
| Rescisão/desligamento | Gestor | Tipo, data, aviso (trabalhado/indenizado), motivo |
| Movimentação | Gestor | Cargo, salário, local/obra, gestor ou **empresa (transferência entre CNPJs, N5)**; vigência. Cargo ou salário exigem a avaliação do supervisor anexada (N3), dado sensível |
| Alteração cadastral | Colaborador | Campo, valor novo, comprovante obrigatório (N7): endereço (residência), conta (comprovante bancário), cônjuge (certidão de casamento ou união estável), filhos (certidão com CPF) |
| Ajuste de jornada/ocorrência | Gestor (ocorrência); colaborador (pedido de ajuste de marcação) | Ligado ao Ponto (Parte 2) |
| Documento individual com assinatura (ex.: aviso de férias) | RH | Parte 2; comunicado em massa é v1.1 |

**Férias em 3 etapas (Q-012, DEC-047):** o colaborador sugere a data → o gestor autoriza → o RH confere período aquisitivo e saldo e decide. A autorização do gestor não é definitiva.

### REQ-SOL-002 · Ciclo de vida e estados — P1
- `rascunho → enviada → em análise (RH) → [aguardando aprovação] → aprovada → enviada à contabilidade → concluída`, com saídas `devolvida` e `cancelada`.
- **Depois de aprovada, não se edita:** mudança vira **nova versão** com motivo obrigatório; o RH vê a diferença e é notificado · depois de enviada à contabilidade, **só o RH** cancela, com justificativa e histórico, e a contabilidade é avisada · histórico completo na solicitação.
- **CA1** não edita solicitação aprovada, só cria nova versão · **CA2** histórico mostra versões lado a lado.

### REQ-SOL-003 · Prazos, corte da folha e SLA — P1
- RH configura por empresa o **corte por tipo** e a **antecedência mínima** por tipo. Valores da Peniel (Q-011, DEC-047): ponto à contabilidade no **último dia útil** do mês; horas extras, faltas e demais ocorrências até o **1º dia útil** do mês seguinte; férias com **30 dias**; desligamento por iniciativa da empresa com **2 dias** (úteis ou corridos: Q-046); admissão sem prazo fixo. A solicitação mostra prazo e status (no prazo, perto, atrasada).
- **Regras:** aberta depois do corte vai para a **competência seguinte**, salvo exceção justificada pelo RH, que decide se ainda entra no mês · abaixo da antecedência, envia com justificativa, marca "fora do prazo" e conta no indicador do gestor · lembretes antes do corte com as pendências da equipe.
- **CA1** depois do corte a competência muda automaticamente · **CA2** painel do RH mostra quantas solicitações cada gestor mandou fora do prazo.

### REQ-SOL-004 · Regras de aprovação — P1
- **Aprovação da diretoria (Q-010, DEC-047):** as solicitações passam pela diretoria, por **unidade de negócio** (Montagem e Tendas), regra **1 de N**: qualquer um dos aprovadores decide sozinho. Aprovadores e unidades são configuração, não código.
- **Em aberto:** se férias, ajuste de ponto e ocorrências também passam pela diretoria (Q-044); quais CNPJs formam cada unidade e o que o gerente enxerga (Q-045); com que acesso a diretoria aprova (Q-046).
- **Regras:** quem aprova não pode ser quem abriu · aprovação tem prazo; vencido, lembra e escala para o RH.
- **CA1** solicitação que exige diretoria não avança sem a aprovação registrada · **CA2** com dois aprovadores na unidade, a aprovação de um basta e aprovador de outra unidade não aprova (teste negativo).

### REQ-SOL-005 · Fila do RH — P1
- Fila única com filtros (tipo, empresa, obra, gestor, prazo, estado), ordenada por **prazo**; ações em massa (aprovar, devolver, enviar à contabilidade).
- **CA1** o RH vê numa tela o que vence hoje, nesta semana e o que está atrasado.

### REQ-SOL-006 · Integração com a contabilidade — P1
- Solicitação aprovada que depende da contabilidade vai como **pacote** com dados e anexos; a contabilidade marca "recebido", "processado" ou "devolvido com apontamento"; devolução gera pendência para o RH com histórico.
- Enquanto não houver acordo com a contabilidade: pacote por e-mail/PDF gerado pela Lida, status marcado manualmente pelo RH.
- **CA1** cada solicitação mostra em que ponto está na contabilidade.

### REQ-SOL-007 · Notificações — P1
- Canais: no app e e-mail. Avisos por **WhatsApp ficam para depois da v1** (N19, DEC-048). Eventos: nova solicitação, devolução, aprovação, prazo chegando, atraso, devolução da contabilidade. **Resumo diário por e-mail às 8h** com as pendências abertas (N18): só contagem e link.
- **Regra:** notificação nunca carrega dado sensível no texto; só o link.

### REQ-SOL-008 · Lida IA nas solicitações — P2 (v1.2)
- Resumir versões; alertar inconsistências (férias sobrepostas, período aquisitivo incompleto). Na v1, essas validações são **regras fixas** a definir com o RH.

---

## 2. Requisitos não funcionais (resumo)
- **RNF-01 Mobile primeiro:** app do colaborador em Android básico, 3G, telas simples.
- **RNF-02 LGPD:** dado sensível criptografado em repouso, acesso por papel e auditado.
- **RNF-03 Disponibilidade:** 99,5% no horário comercial [VALIDAR], backup diário, teste de restauração mensal.
- **RNF-04 Multi-cliente:** isolamento por conta (tenant) desde o primeiro dia.

## 3. Perguntas para a gestora de RH
Q-010 a Q-015 foram **respondidas em 07/12/2026** (`briefing-rh-02-respostas.md`) e incorporadas acima (DEC-047). Continuam abertas Q-043 a Q-046.

| ID | Pergunta |
|---|---|
| Q-010 | Quem aprova cada tipo (admissão, rescisão, movimentação, férias)? Existe aprovação da diretoria? |
| Q-011 | Qual o dia de corte da folha com a contabilidade, e quais antecedências por tipo? |
| Q-012 | O colaborador pode pedir férias direto, ou sempre pelo gestor? |
| Q-013 | O salário fica registrado na Lida ou só na contabilidade? O gestor vê salário? |
| Q-014 | Além de CLT e PJ, existem estagiários, temporários ou jovens aprendizes? |
| Q-015 | Quantos gestores há hoje e cada colaborador tem um gestor fixo? |
| Q-043 ★ | Quantos colaboradores de obra e de fábrica **não têm e-mail** próprio? Em quais obras estão? O RH consegue entregar em mãos um código de ativação a cada um (inclusive em obra de outro estado), ou precisaria de outra pessoa para isso? (bloqueia o piloto; DEC-035, ADR-002 P4) |
| Q-044 | Férias, ajuste de ponto e ocorrências também precisam da diretoria, ou terminam na decisão do administrativo? |
| Q-045 | Quais CNPJs formam a Montagem e a Tendas? O gerente enxerga as equipes dos dois supervisores? |
| Q-046 | A diretoria vai aprovar dentro da Lida, cada um com o seu login? O prazo de 2 dias do desligamento é em dias úteis ou corridos? |

## 4. Riscos desta parte
- **RISK-014:** sem adesão dos gestores, o fluxo volta ao WhatsApp. Mitigação: solicitação pelo celular em 3 toques; RH não aceita pedidos fora da Lida depois da transição.
- **RISK-015:** custo do código por SMS/WhatsApp. Mitigação: sessão longa e código por e-mail como alternativa.
