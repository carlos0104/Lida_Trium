# Roteiro de continuidade — retornos da Aminadabe e próximos passos

08/12/2026 · Consolida tudo o que foi coletado com o RH da Peniel até hoje, as decisões do fundador que ainda não estão no log e a ordem de trabalho daqui em diante.

**Como usar (Maestro):** leia este arquivo inteiro antes de qualquer OT nova. A seção 3 tem decisões do fundador já tomadas em conversa: registre-as em `decisoes.md` (DEC-036 em diante) e atualize os PRDs. A seção 6 é a ordem de trabalho. Nada aqui libera código sem o fluxo normal (trilhas P/F/E).

**Fontes:** `briefing-rh-peniel.md` (briefing 1), `briefing-rh-02-original.md` e `briefing-rh-02-respostas.md` (briefing 2, recebido em 07/12), conversa do fundador com a Aminadabe sobre assinatura (07/12) e o arquivo de slides `Integração.ppsx` (fora do Git, 150 MB).

---

## 1. Onde o projeto está

| Item | Situação |
|---|---|
| PRD Parte 1 (Núcleo, Solicitações) | Aprovado (DEC-033). [VALIDAR] de Q-010 a Q-015 agora respondidos (seção 2) |
| PRD Parte 2 (Documentos/assinatura, Ponto) | Escrito, **aguardando aprovação**. Precisa incorporar as seções 2 e 3 deste roteiro |
| PRD Partes 3 e 4 | Não escritas |
| ADR-001 (banco local) e ADR-002 (estrutura, auth, RLS) | Aceitos |
| OT-001 (dono do banco sem superusuário) | Mergeada em 01/12 |
| OT-002 (ressalvas A1 e A2 do `db:check`) | Com o DEV. **Pré-requisito antes das primeiras tabelas** |
| Código de produto | Nenhum ainda. Entrega 1 começa depois da OT-002 |
| Parceiros (contabilidade, iPonto, clínica) | Aminadabe ainda vai contatar |

---

## 2. O que a Aminadabe respondeu (resumo; detalhe em `briefing-rh-02-respostas.md`)

### Pedidos e aprovações
- **Aprovação:** tudo passa pela **diretoria**. Montagem: Hugo e Anderson. Tendas: Regivan e Keila. **Qualquer um** aprova sozinho (regra 1 de N por unidade).
- **Prazos:** ponto vai à contabilidade no **último dia útil**; horas extras, faltas e ocorrências até o **1º dia útil** do mês seguinte. Férias com **30 dias**; demissão por iniciativa da empresa com **2 dias**; admissão sem prazo fixo.
- **Férias:** o colaborador **sugere a data** no app → o gestor autoriza → o administrativo valida período aquisitivo e saldo (decisão final).
- **Pedido fora do prazo:** o administrativo decide se ainda entra no mês.
- **Cancelamento após envio à contabilidade:** só o administrativo, com justificativa e histórico; ele avisa a contabilidade.
- **Salário:** fica na Lida com histórico de reajustes. O **gestor vê o salário só da própria equipe**. Salário vira dado sensível (auditoria de visualização + segunda trava do ADR-002).
- **Vínculos:** só **CLT e PJ**.
- **Gestores:** Tendas 2 supervisores + 1 gerente; Montagem 2 supervisores + 1 gerente. Supervisor **fixo por equipe**, que acompanha a equipe entre obras. Escopo do gestor = equipe.
- **Alteração cadastral:** o colaborador pode pedir tudo, com comprovante obrigatório: endereço (comprovante de residência), conta (comprovante bancário), cônjuge (certidão de casamento ou união estável), filhos (certidão com CPF).
- **Rotinas que hoje vão por WhatsApp/e-mail:** adiantamento (40%, dia 20, opção feita na admissão e **irrevogável**); transferência entre CNPJs (rara, parte da diretoria); pagamento excepcional (supervisor, por e-mail); alteração de função/salário com avaliação preenchida pelo supervisor; atestados pelo grupo de WhatsApp.

### Documentos e assinatura
- **Tudo tem assinatura com ciência:** holerite, cartão de ponto, avisos e comunicados, regulamento, código de ética, fichas de EPI, ordens de serviço, registros de treinamento. Histórico com colaborador, documento, data e hora, e comprovante recuperável.
- **Por que assinar:** orientação do jurídico e **exigência de clientes**, que pedem holerite e cartão de ponto assinados para aprovar as **medições**.
- **Sem certificado digital.** Prazo para assinar: **3 dias úteis**, **2 lembretes**, depois aviso ao gestor.
- **Holerites:** chegam do Domínio num **ZIP com um único PDF** de todos. Querem separação automática por pessoa.
- **Guarda:** sem tabela própria; seguir os prazos legais.
- **Clientes:** a Aminadabe acredita que aceitam assinatura eletrônica; **validar com o primeiro documento assinado**.

### Ponto
- Correção das marcações: hoje o **administrativo**. Querem: colaborador pede ajuste (dia, horário, justificativa) → gestor aprova ou reprova → administrativo corrige **no iPonto**. A aprovação do gestor **não** altera o ponto oficial.
- **Banco de horas:** HE 100% sempre paga; HE 50% vai para banco se o colaborador quiser, senão é paga. Tipos: **20% noturno, 50%, 100% e interjornada**.
- **Período:** dia 1 ao dia 30; conferência pelo colaborador até o último dia.
- **Ocorrências (o gestor informa):** atestado médico, falta justificada, falta injustificada, folga compensada, serviço externo, viagem a trabalho, ausência de marcação, horas extras, folga por viagem a trabalho, folga por 7 dias seguidos, e a nova **folga concedida pela empresa** com motivo.
- **PJ não marca ponto.**
- **Contestação:** gestor avalia, administrativo confere e corrige, em até **2 dias**.

### Admissão e integração
- Documentos pessoais + **qualificação por função** (ex.: eletricista com curso e NR-10 inicial; soldador com certificado; auxiliar sem certificado). As NRs são dadas pela Peniel depois da admissão.
- **Integração em duas etapas**, pelos técnicos de segurança: **Peniel** (uma vez) e **obra** (em cada obra). Registrar separadas, com data, responsável e comprovante.
- **Contrato CLT:** modelo único; quem assina pela empresa **varia por CNPJ** (Tendas assina pelo próprio administrativo).
- **PJ:** documentos pessoais, comprovante de endereço, cartão CNPJ; contrato de prestação de serviços.
- **Tempo médio:** 5 dias úteis da aprovação ao início (ASO leva cerca de 2 dias).

### Documentos no ano, treinamentos, EPI
- Pedidos recorrentes: **comprovante de endereço a cada 3 meses**; certidão de nascimento de filho; atestados; escolaridade; CNH.
- Integração geral com NR-06, 12, 18, 05, 35, 26 e 17; NR-33 só para algumas funções. Técnico interno com slides; instrutor externo para PTA e máquinas. Reciclagem anual ou bienal.
- **Slides da integração** recebidos (65 slides: institucional + segurança; base para um **vídeo de integração do SESMT**). Planilhas de exames, treinamentos e certificados: **ela vai enviar**.
- **EPI (v1.1):** por função conforme o **PGR**; entrega pelo técnico da obra ou, na falta, pelo supervisor; ficha em papel hoje; estoque central + mínimo por obra; técnico acompanha durabilidade e CA; devolução no desligamento (alguns itens individuais não voltam).

### Uso, comunicação e piloto
- **Comunicados:** gestores também publicam.
- **Resumo diário:** por **e-mail, às 8h**, com as pendências abertas.
- **Gestores:** computador no escritório, celular na obra.
- **Indicadores:** à diretoria, **mensal**, simples; consolidado anual em dezembro.
- **WhatsApp corporativo** próprio: autorizam avaliar para avisos.
- **Linha de base:** 4 a 6 h/semana em cobranças e conferências; 3 a 4 devoluções/mês da contabilidade; 5 dias úteis até a admissão.
- **Piloto:** o quanto antes; **fase 1 com a equipe administrativa**, depois **um supervisor de obra** com menos demanda. Implantação gradual.
- **Prioridade dela:** refletir multi-CNPJ, obras e equipes; padronizar e reduzir controles paralelos, não só digitalizar.

---

## 3. Decisões do fundador ainda não registradas (registrar como DEC-036 em diante)

1. **Assinatura no próprio celular.** Cada colaborador usa o seu aparelho. **Não** haverá assinatura feita pelo encarregado (pedido N10 fora).
2. **Visual da assinatura:** o **nome vem do cadastro**; o colaborador só **escolhe o estilo** (fonte) uma vez, no primeiro acesso. Opção secundária de desenhar. Fontes com licença livre e acentuação.
3. **Confirmação de cada assinatura por senha numérica própria (PIN)**, criada no primeiro acesso. Não por SMS a cada assinatura (custo de ~280 mensagens/mês e dependência de sinal na obra).
4. **Código (SMS, e-mail ou entregue pelo RH)** só no primeiro acesso e na recuperação do PIN.
5. **Celular com problema:** o colaborador entra em **outro aparelho com o próprio CPF e PIN**. A sessão fecha sozinha após assinar e não fica salva; o comprovante registra **"assinado em aparelho de terceiro"**; ele é avisado depois no próprio celular e convidado a trocar o PIN. Bloqueio após tentativas erradas.
6. **Último recurso:** o gestor anexa a foto do documento assinado em papel, marcado **"assinatura em papel"**. Assinar no computador do RH foi descartado como caminho principal (colaboradores longe do escritório e em viagem).
7. **Comprovante:** o PDF assinado ganha **página final** com nome, CPF parcial, data e hora, código de verificação, **hash** do documento, indicação do aparelho (próprio ou de terceiro) e **QR Code** para conferência.
8. **Base legal:** **MP 2.200-2/2001, art. 10, § 2º** (meio de comprovação de autoria e integridade aceito pelas partes). A Lei 14.063/2020 trata de interações com entes públicos e serve só de referência.
9. **Termo de adesão à assinatura eletrônica** aceito no primeiro acesso e guardado. Texto a ser redigido pelo **jurídico**, que também avalia cláusula no contrato ou no regulamento.
10. **Trilha de auditoria por assinatura** (identificação, fatores usados, data e hora, aparelho, hash) e **relatório de auditoria exportável** para o caso de alguém negar a assinatura.
11. **Validação com cliente:** o primeiro documento assinado é enviado a **um cliente** antes de estender a todos.

---

## 4. Pedidos novos (N1 a N19) — proposta de encaixe para o fundador aprovar

| ID | Pedido | Proposta |
|---|---|---|
| N1 | Gestor abre solicitação de vaga (função, quantidade, CNPJ, obra, justificativa) | v1, tipo "Admissão" do REQ-SOL-001; ligação com Recrutamento depois |
| N2 | Pagamento excepcional | v1, novo tipo de solicitação |
| N3 | Alteração de função/salário com avaliação anexada | v1, tipo "Movimentação" com anexo obrigatório (não é o módulo de avaliação de desempenho) |
| N4 | Atestados pela plataforma (recebidos / pendentes / processados) | v1, anexo de ocorrência |
| N5 | Transferência entre CNPJs | v1, tipo "Movimentação" |
| N6 | Opção de adiantamento na admissão, irrevogável | v1, campo do vínculo travado |
| N7 | Comprovante por tipo de alteração cadastral | v1, regra do tipo "Alteração cadastral" |
| N8 | **Pacote de comprovantes assinados para clientes** (por obra/cliente e competência) | **v1, Entrega 3** — é o motivo da assinatura |
| N9 | Separação automática do PDF único de holerites | v1, Entrega 3 — depende de amostra |
| N10 | Assinatura pelo encarregado | **Fora** (decisão 1) |
| N11 | Banco de horas: HE 50% banco/pagamento; 100% sempre paga | v1, Entrega 4 (resumo do mês) |
| N12 | Folga concedida pela empresa, com motivo | v1, tipo de ocorrência |
| N13 | Duas integrações (Peniel e obra) | v1, admissão / liberação para a obra |
| N14 | Signatário do contrato por CNPJ | v1, configuração da empresa |
| N15 | Pedido recorrente de comprovante de endereço a cada 3 meses | v1, Entrega 3 |
| N16 | Integração RH/SESMT em vídeo, com prova e registro de conclusão | v1.1 (treinamentos); vídeo produzido à parte |
| N17 | Gestores publicam comunicados | v1.1 (comunicados) |
| N18 | Resumo diário por e-mail às 8h | v1, portal do gestor/RH |
| N19 | Avisos pelo WhatsApp corporativo | Depois da v1; reaproveitar a API do CRM; custo por mensagem |

---

## 5. O que ainda falta saber

**Aminadabe (escrever na linguagem dela, com o motivo de cada pergunta):**
- Q-017: quem faz hoje o aviso de férias (RH ou contabilidade)? Deve nascer do pedido de férias aprovado?
- Q-018: o RH confere os holerites antes de liberar ou podem ir direto?
- Q-019: intervalo entre os 2 lembretes; o colaborador ainda pode assinar depois do prazo?
- Q-021: o gestor pode abrir holerite e cartão de ponto da equipe?
- Q-023/Q-024: afastado recebe documentos pela Lida? Como colher o último holerite e cartão de quem foi desligado?
- Q-026/Q-029: a ciência no cartão de ponto acontece antes ou depois das correções feitas no iPonto? Depois de corrigir, todos assinam de novo ou só quem teve o cartão alterado?
- Q-031: o RH pode fechar o mês com pendências? Quem reabre?
- Q-032: no cartão de ponto, mostrar o PDF do iPonto, uma tela montada pela Lida, ou os dois?
- Q-034: o período "1 a 30" é o mês inteiro (inclusive dia 31 e fevereiro)? Vale para as 3 empresas?
- Q-043: quantos colaboradores de obra e fábrica **não têm e-mail** (para o primeiro acesso)?
- Enviar as **planilhas** de exames, treinamentos e certificados.

**Contabilidade:** amostra **anonimizada** do PDF de holerites (traz CPF ou matrícula? é texto ou imagem?) (Q-033); formato que querem para as ocorrências (Q-035); se precisam consultar assinaturas na Lida (Q-036).

**Fornecedor do iPonto:** arquivos exportados (AFD, AEJ, espelho, CSV), amostra fictícia, identificação do colaborador (Q-037 a Q-039).

**Clínica (Sistema ESO):** como entrega o ASO hoje; se exporta.

**Jurídico:** texto do **termo de adesão**; cláusula no contrato ou regulamento; validade para holerite, aviso de férias e cartão de ponto (Q-040); efeito de recusa (Q-041); prazos de guarda (Q-042).

**Um cliente da Peniel:** aceita o holerite e o cartão de ponto com a assinatura eletrônica e a página de comprovação? (teste com o primeiro documento).

---

## 6. Ordem de trabalho daqui em diante

1. **Registrar** as decisões da seção 3 (DEC-036 em diante) e marcar como resolvidos no PRD Parte 1 os [VALIDAR] de Q-010 a Q-015 (com Q-013 mudando a regra do salário).
2. **Atualizar o PRD Parte 2** com a seção 2 e a seção 3 (assinatura) e pedir parecer do `seguranca-lgpd` sobre PIN, aparelho de terceiro e trilha de auditoria. Levar ao fundador para aprovar.
3. **Classificar N1–N19** conforme a seção 4 e trazer ao fundador; só depois entrar no backlog.
4. **Gerar a lista de perguntas da seção 5** em arquivo próprio, uma por destinatário, na linguagem de cada um.
5. **Terminar a OT-002** (pré-requisito das tabelas) e, com ela mergeada, abrir a **Entrega 1** (empresas, obras, pessoas, vínculos, login, perfis, auditoria), já com: só CLT/PJ, escopo do gestor por equipe, salário como dado sensível.
6. **Preparar o PDF de exemplo** da assinatura (dados fictícios) para o jurídico e para o teste com um cliente.
7. **Fase 1 do piloto** (equipe administrativa) quando a Entrega 1 + Entrega 2 estiverem homologadas; fase 2 com um supervisor de obra depois.
8. **Paralelo, fora do código:** roteiro do vídeo de integração do SESMT a partir dos slides, revisado pelo técnico de segurança (complementa a integração presencial; não substitui a prática da NR-35 e da NR-33).
