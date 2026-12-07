# Briefing de RH 02 — respostas da Aminadabe e impacto no PRD

Recebido em 07/12/2026. Texto original em `briefing-rh-02-original.md`. Perguntas aos parceiros (contabilidade, iPonto, clínica) ainda pendentes: a Aminadabe vai falar com eles.

**Regra para os agentes:** o que está aqui como **Resolvido** substitui o [VALIDAR] correspondente no PRD. **Novo** ainda não é requisito: o Produto classifica (versão, prioridade) e o fundador aprova antes de entrar no backlog.

## 1. Perguntas do PRD Parte 1

| ID | Resposta | Situação | Impacto |
|---|---|---|---|
| Q-010 | Todas as solicitações passam pela **diretoria**. Montagem: Hugo e Anderson. Tendas: Regivan e Keila. **Qualquer um** dos responsáveis aprova sozinho | Resolvido | REQ-SOL-004: aprovação por unidade de negócio, regra "1 de N". Aprovadores são configuração, não código |
| Q-011 | Ponto vai à contabilidade no **último dia útil** do mês; horas extras, faltas e demais ocorrências até o **1º dia útil** do mês seguinte. Férias: **30 dias** de antecedência. Demissão por iniciativa da empresa: **2 dias**. Admissão: sem prazo fixo | Resolvido | REQ-SOL-003: confirma os padrões propostos; corte do ponto e corte das ocorrências são datas diferentes |
| Q-012 | O colaborador **sugere** a data das férias pelo app → o gestor autoriza → o administrativo confere período aquisitivo e saldo e decide. A aprovação do gestor não é definitiva | Resolvido | Fluxo de férias em 3 etapas; "Quem abre" inclui o colaborador |
| Q-013 | Salário **fica na Lida** com histórico de reajustes. O gestor vê o salário **só da própria equipe** | Resolvido | REQ-NUC-005: muda o [VALIDAR] (gestor sem salário). Salário entra no conjunto de dado sensível com auditoria de visualização e a segunda trava do ADR-002 |
| Q-014 | Só **CLT e PJ**. Sem estagiário, temporário ou jovem aprendiz | Resolvido | REQ-NUC-004: retirar estágio/temporário |
| Q-015 | Tendas: 2 supervisores + 1 gerente. Montagem: 2 supervisores + 1 gerente. Cada colaborador tem um supervisor fixo; na obra responde o supervisor que está à frente da equipe | Resolvido | Escopo do gestor = **equipe** (vínculo), que acompanha a pessoa entre obras |
| Q-043 ★ | Não respondida. O piloto começa pela **equipe administrativa** (ver seção 4) | Não bloqueia a 1ª fase | Continua bloqueante antes da fase com obra |

## 2. Perguntas do PRD Parte 2 (RH)

| ID | Resposta | Situação |
|---|---|---|
| Q-016 | **Todo** documento tem assinatura individual com confirmação de leitura: holerite, cartão de ponto, avisos e comunicados, regulamento, código de ética, fichas de EPI, ordens de serviço, registros de treinamento. Histórico com colaborador, documento, data e hora, e comprovante recuperável | Resolvido |
| Q-017 | Não respondida (quem faz o aviso de férias) | Aberta |
| Q-018 | Não respondida (RH confere holerite antes de liberar?) | Aberta |
| Q-019 | Prazo de **3 dias úteis**; **2 lembretes**, depois aviso ao gestor | Parcial (intervalo dos lembretes; se aceita depois do prazo) |
| Q-020 | Contestação do ponto: o gestor avalia, o administrativo confere e corrige; prazo de até **2 dias** | Parcial (discordância em outros documentos; recusa) |
| Q-021 | Gestor é avisado depois dos 2 lembretes | Parcial (gestor abre documentos da equipe?) |
| Q-022 | Há quem tenha dificuldade ou problema no celular; esperam adaptação com treinamento. **Assinatura assistida** no aparelho do encarregado ou tablet: a validar | Parcial (decisão do fundador + jurídico) |
| Q-023 | PJ **não** marca ponto | Parcial (afastado recebe documentos?) |
| Q-024, Q-025, Q-031, Q-032 | Não respondidas | Abertas |
| Q-026 ★ | O colaborador confere o cartão até o último dia do período | Parcial (ciência antes ou depois das correções?) |
| Q-027 ★ | Ocorrências: atestado médico, falta justificada, falta injustificada, folga compensada, serviço externo, viagem a trabalho, ausência de marcação, horas extras, folga por viagem a trabalho, folga por jornada de 7 dias seguidos. Sugestão: **folga concedida pela empresa** com motivo. Quem informa: o gestor | Resolvido (campos de cada tipo ainda abertos) |
| Q-028 | O colaborador **pode** pedir ajuste (dia, horário, justificativa) → gestor aprova ou reprova → administrativo corrige. Histórico completo | Resolvido |
| Q-029 ★ | Quem corrige é o **administrativo, no iPonto**. A aprovação do gestor **não** altera o ponto oficial | Parcial (reimportação e nova ciência) |
| Q-030 | Atestados hoje vão pelo WhatsApp do supervisor. Querem pela plataforma, com visão de **recebidos, pendentes de conferência e processados** | Resolvido: anexo de ocorrência na v1 |

## 3. Perguntas dos parceiros respondidas pela Aminadabe

| ID | Resposta | Situação |
|---|---|---|
| Q-033 ★ | Holerites chegam do Domínio num **ZIP com um único PDF** de todos. Querem separação automática por colaborador | Parcial: falta saber se o PDF traz CPF ou matrícula e se é texto (não imagem). Precisa de **amostra anonimizada** |
| Q-034 ★ | Período do ponto: **dia 1 ao dia 30** | Parcial: confirmar se é o mês civil (dias 31 e fevereiro) e se vale para as 3 empresas |
| Q-040 ★ | Não precisa de certificado digital; assinatura pelo celular com identificação, data e hora basta "para os procedimentos da empresa" | Parcial: falta o **jurídico** e saber se os **clientes** aceitam o documento assinado eletronicamente (ver N8) |
| Q-042 | Não há tabela de guarda; seguir prazos legais | Aberta (jurídico) |
| Q-035 a Q-039, Q-041 | Dependem da contabilidade, do iPonto e do jurídico | Abertas |

## 4. Fatos novos

- **Motivo da assinatura mensal** de holerite e cartão de ponto: orientação do jurídico e **exigência de clientes**, que pedem esses documentos assinados anexados aos sistemas deles para aprovar as **medições**.
- **Horas extras:** 20% (adicional noturno), 50%, 100% e interjornada. A de 100% é sempre paga. A de 50% vai para **banco de horas** se o colaborador quiser; senão, é paga.
- **Adiantamento:** 40% do salário, todo dia 20. A opção é feita na admissão e **não muda depois**.
- **Admissão:** documentos pessoais + qualificação conforme a função (ex.: eletricista com curso e NR-10 inicial; soldador com certificado). As NRs são dadas pela Peniel depois da admissão. Média de **5 dias úteis** da aprovação ao início (ASO leva cerca de 2 dias).
- **Integração de segurança** em duas etapas, pelos técnicos de segurança da Peniel: **integração Peniel** (uma vez, antes de começar) e **integração da obra** (em cada obra). Registrar as duas separadas, com data, responsável e comprovante.
- **Contrato CLT:** modelo único, muda dados da pessoa e do CNPJ. Quem assina pela empresa varia por CNPJ (na Tendas, o administrativo da Tendas).
- **PJ:** documentos pessoais, comprovante de endereço e cartão CNPJ; contrato de prestação de serviços feito pela Peniel.
- **Documentos durante o ano:** comprovante de endereço **a cada 3 meses**, mesmo sem mudança; certidão de nascimento de filho; atestados; escolaridade; CNH.
- **Treinamentos:** integração geral com NR-06, 12, 18, 05, 35, 26 e 17; NR-33 só para algumas funções. Técnico interno com slides; instrutor externo para PTA e máquinas específicas. Reciclagem anual ou bienal conforme a função. Querem treinamento online, ainda não existe.
- **Material existente:** slides da integração de segurança (recebidos em 07/12, `Integração.ppsx`, 65 slides, 150 MB, **fora do Git** pelo tamanho) e um vídeo sobre benefícios. Não há vídeo de integração de segurança.
- **EPI (v1.1):** definido pelo **PGR** por função; entregue pelo técnico de segurança da obra ou, na falta, pelo supervisor; ficha em papel; estoque central + mínimo por obra; técnico acompanha durabilidade e CA; devolução no desligamento (alguns itens individuais não voltam).
- **Comunicados:** campanhas mensais, legislação, DDS, aniversariantes, horários, folgas e feriados. **Gestores também publicam.**
- **Gestores:** computador no escritório, celular na obra.
- **Indicadores:** à diretoria, **mensal**, simples; consolidado anual em dezembro.
- **WhatsApp:** número corporativo próprio; autorizam avaliar o uso para avisos automáticos.
- **Linha de base para medir o resultado:** 4 a 6 horas por semana em cobranças e conferências; a contabilidade devolve 3 a 4 vezes por mês (folha, férias, adiantamentos, guias); 5 dias úteis da aprovação à admissão.
- **Piloto:** o quanto antes. Fase 1 com a **equipe administrativa**; depois **um supervisor de obra** com menos demanda.
- **Prioridade dela:** refletir multi-CNPJ, obras e equipes; padronizar e reduzir controles paralelos, não só digitalizar; implantação gradual.

## 5. Pedidos novos (para o Produto classificar e o fundador aprovar)

| ID | Pedido | Origem | Proposta de encaixe |
|---|---|---|---|
| N1 | Gestor abre **solicitação de vaga** (função, quantidade, CNPJ, obra, justificativa) e acompanha até a admissão | Q-011 | Tipo "Admissão" do REQ-SOL-001 já cobre; o acompanhamento até a contratação liga com o Recrutamento depois |
| N2 | **Pagamento excepcional** pedido pelo supervisor, com anexo e aprovação | Q-015 extra | Novo tipo de solicitação (v1, mesmo motor) |
| N3 | **Alteração de função ou salário** com a avaliação feita pelo supervisor anexada | idem | Tipo "Movimentação" com anexo obrigatório. Não é o módulo de avaliação de desempenho (fora do escopo) |
| N4 | **Atestados** pela plataforma com visão recebidos / pendentes / processados | Q-030 | Anexo da ocorrência na v1 |
| N5 | **Transferência entre CNPJs** (parte da diretoria) | idem | Tipo "Movimentação" |
| N6 | Opção de **adiantamento** registrada na admissão, sem alteração depois | fatos | Campo do vínculo, travado após a admissão |
| N7 | Comprovante obrigatório por tipo de **alteração cadastral** (endereço, conta, cônjuge, filhos) | Q-016 extra | Regra do tipo "Alteração cadastral" |
| N8 | **Pacote de comprovantes assinados para clientes** (holerites e cartões de ponto por obra/cliente e competência) | fatos | Alto valor: é o motivo da assinatura. Exportação na entrega 3 |
| N9 | **Separação automática** do PDF único de holerites do Domínio | Q-033 | Entrega 3, depende de amostra |
| N10 | **Assinatura assistida** no aparelho do encarregado ou tablet | Q-022 | Decisão do fundador + jurídico (risco de identidade) |
| N11 | **Banco de horas**: separar HE 50% para banco ou pagamento; 100% sempre paga | fatos | Resumo do mês para a contabilidade (entrega 4) |
| N12 | **Folga concedida pela empresa** com motivo | Q-027 | Tipo de ocorrência |
| N13 | Duas **integrações** (Peniel e obra) registradas separadas | fatos | Admissão digital / liberação para a obra (v1) |
| N14 | Signatário do contrato **por CNPJ** | fatos | Configuração da empresa |
| N15 | **Pedido recorrente** de comprovante de endereço a cada 3 meses | fatos | Documentos pedidos ao colaborador (entrega 3) |
| N16 | **Integração de RH e do SESMT em vídeo**, com **prova**, registro de conclusão, área de integrações no módulo e histórico no cadastro | seção 08 | Módulo de treinamentos (v1.1). O vídeo em si é conteúdo, produzido à parte |
| N17 | Gestores publicam comunicados | fatos | Permissão no módulo de comunicados (v1.1) |
| N18 | **Resumo diário por e-mail às 8h** das pendências abertas | fatos | Portal do gestor/RH (v1) |
| N19 | Avisos pelo **WhatsApp corporativo** | fatos | Avaliar a API do WhatsApp já usada no CRM; custo por mensagem |
