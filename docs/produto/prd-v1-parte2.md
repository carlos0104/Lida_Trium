# FASE 3 — PRD Lida v1 · Parte 2: Documentos, assinatura e ciência; Ponto e ocorrências

28/11/2026 · Status: **PRD (PARTE 2) AGUARDANDO APROVAÇÃO** (revisão de 08/12/2026: respostas do Briefing de RH 02 e DEC-036 a DEC-047) · Base: rascunhos do `negocio-rh` (REQ-DOC) e do `negocio-dp` (REQ-PON), conferidos contra as fontes.
Produto: **Lida**. Assistente de IA: **Lida IA**.

**Convenções**
- Prioridade: P0 (sem isso o sistema não funciona), P1 (essencial para o MVP), P2 (pode aguardar), P3 (futuro).
- Itens **[VALIDAR RH]**, **[VALIDAR jurídico]**, **[VALIDAR contabilidade]**, **[VALIDAR fornecedor iPonto]** e **[VALIDAR custo]** são propostas que precisam de confirmação. Não são regra definida. "Proposta" = sem fonte; sugerida pelo produto.
- Mapa do PRD e papéis de usuário: ver Parte 1, §0 e §1. Esta parte **não cria papel novo**.

**Escopo desta parte (CLAUDE.md §3; DEC-014; DEC-017; DEC-028 entregas 3 e 4)**
- Dentro: enviar documento individual a uma pessoa ou a um lote, colher a assinatura pelo celular, acompanhar, cobrar e guardar a evidência; importar o ponto do iPonto, conferir, dar ciência, lançar ocorrências e fechar a competência.
- Fora da v1 (só dependência futura): comunicados com leitura (v1.1), medidas disciplinares (v1.1), afastamentos (v1.1), API Onvio (v1.1), holerite explicado e validação de documentos por IA (v1.2), API do iPonto (quando houver). Sempre fora: registro de ponto próprio, selfie, localização (DEC-017) e cálculo de folha (DEC-012).

---

## MÓDULO DOCUMENTOS, ASSINATURA E CIÊNCIA

### Fluxo
```
RH cria envio (1 pessoa ou lote) → documento congelado (hash) → notificação só com link
→ colaborador abre no celular → confirma a leitura e assina com PIN   [→ "não concordo" com motivo: VALIDAR]
→ evidência e comprovante → RH acompanha quem falta → 2 lembretes → aviso ao gestor
            ↘ RH cancela com motivo (correção = novo envio) ↗
```
O motor (REQ-DOC-004) também atende a assinatura do cartão/espelho de ponto (REQ-PON-004).

### REQ-DOC-001 · Tipos de documento e modo de coleta — P1
- **Problema:** holerite, cartão de ponto e aviso de férias são impressos, passam pelo gestor e nem sempre voltam.
- **Como funciona:** catálogo de tipos mantido pelo RH. **Todo documento disponibilizado ao colaborador tem assinatura individual com confirmação de leitura** (Q-016). Tipos da v1: **holerite**, **cartão/espelho de ponto**, **aviso de férias**, **regulamento interno**, **código de ética** e **ordem de serviço**. Fichas de EPI, registros de treinamento e comunicados em massa também exigem assinatura, mas entram com os módulos da v1.1, pelo mesmo motor.
- **Por que assinar:** orientação do jurídico e exigência de clientes, que pedem holerite e cartão de ponto assinados para aprovar medições.
- **Regras:** o modo padrão é **assinatura** (Q-016); validade de cada tipo [VALIDAR jurídico] · tipo vale para CLT, PJ ou ambos; holerite, cartão de ponto e aviso de férias só CLT (PJ não marca ponto, Q-023); documentos do PJ (contrato, aditivo) [VALIDAR RH] · mudar o modo de um tipo não altera envios já feitos (proposta, mesma lógica do REQ-NUC-003) · holerite é sensível (contém salário, REQ-NUC-007).
- **Campos:** nome*, modo_coleta* (assinatura | ciencia | disponibilizar), aplica_a* (CLT | PJ | ambos), prazo_padrao_dias_uteis (padrão 3), sensivel*, ativo*.
- **CA1** o modo do tipo vem pré-selecionado ao criar um envio · **CA2** tipo só CLT não aceita destinatário PJ · **CA3** mudar o modo não muda a situação de envios antigos.
- Fonte: briefing dor 2; DEC-017; CLAUDE.md §3.

### REQ-DOC-002 · Envio individual e em lote — P1
- **Problema:** ~70 CLT recebem documentos mensais quase ao mesmo tempo; enviar um a um não resolve a dor 2.
- **Como funciona:** o RH escolhe tipo, empresa, competência/referência, destinatários (uma pessoa ou lote filtrado por empresa, local/obra, gestor ou tipo de vínculo) e arquivo por destinatário. Antes de confirmar, vê o resumo: quantas pessoas, quantas sem arquivo, quantas sem acesso ao app. Cada pessoa vira um **item** com situação própria (REQ-DOC-006).
- **Regras:** recebe quem tem vínculo ativo na empresa do documento; afastado [VALIDAR RH]; em desligamento/desligado, ver REQ-DOC-009 · gestor não cria envio na v1 (proposta: o menu do gestor no protótipo não tem "Documentos") [VALIDAR RH] · arquivo único para todos os destinatários [VALIDAR RH] · mensagem do envio sem dado sensível (REQ-SOL-007).
- **Campos:** tipo_documento_id*, empresa_id*, competencia_ou_referencia*, destinatarios*, arquivo por destinatário*, prazo_resposta* (padrão: 3 dias úteis), mensagem_curta, criado_por*, criado_em*.
- **CA1** um envio para 70 pessoas fictícias numa operação gera 70 itens · **CA2** o resumo aponta quem ficou sem arquivo · **CA3** gestor não acessa a criação de envio, nem pela URL ou API (teste negativo) · **CA4** RH não envia para vínculo de empresa fora do seu escopo (teste negativo).
- Fonte: briefing dor 2; REQ-NUC-001/002/004/006; design-system.md (menus).

### REQ-DOC-003 · Importação de holerites em PDF — P1
- **Problema:** os holerites vêm da contabilidade (Domínio); a Lida não calcula folha.
- **Como funciona:** os holerites chegam do Domínio num **ZIP com um único PDF de todos** (Q-033). O arquivo entra pela Central do contador (REQ-CTB, Parte 4) ou por upload do RH, atrás do conector **`FontePagamentos`**. A Lida associa cada holerite a uma pessoa e gera o envio do REQ-DOC-002. Não altera o conteúdo do holerite.
- **Separação automática do PDF único (N9, entrega 3b):** depende de amostra anonimizada. Se o PDF for imagem, não separa na v1.
- **Regras:** identificador presente no PDF (CPF ou matrícula) [VALIDAR contabilidade] · associação por CPF (proposta); o que não casa fica em **"não associados"** para o RH e nunca é enviado (proposta) · o RH confere e libera antes de o colaborador ver (proposta) [VALIDAR RH, Q-018] · holerite errado já enviado: REQ-DOC-005.
- **Campos:** competencia*, empresa_id*, arquivo_origem*, origem* (central_contador | upload_rh), situacao_associacao* (associado | nao_associado), vinculo_id, importado_por*, importado_em*.
- **CA1** o lote de uma competência fictícia associa cada holerite ao CPF certo e lista os não associados · **CA2** nenhum não associado aparece para colaborador algum · **CA3** contador só importa para empresas liberadas a ele, nem pela API (teste negativo) · **CA4** ZIP inválido, grande demais ou com conteúdo que não é PDF é recusado inteiro.
- Fonte: integracoes.md (Onvio; princípio de conector); briefing; DEC-012.

### REQ-DOC-004 · Motor de assinatura e ciência — P0
- **Problema:** o mesmo ato (abrir e confirmar um documento) se repete no holerite, no aviso de férias, no espelho de ponto e, na v1.1, nas medidas disciplinares. Precisa ser um só.
- **Como funciona:** serviço interno com contrato estável. Recebe pessoa/vínculo, documento congelado (REQ-DOC-005), modo, prazo e módulo de origem; devolve situação e evidência. Usado pelo REQ-DOC-002 e pelo REQ-PON-004. O motor só registra: o que um ato dispara é regra de quem chama.
- **Regras:**
  - **Assinatura (DEC-038):** o colaborador abre o documento, confirma a leitura e digita o **PIN**. Não há código por SMS ou e-mail a cada assinatura. O visual usa o nome do cadastro no estilo escolhido por ele (REQ-DOC-010).
  - **Sem certificado digital** (Q-040). Base: MP 2.200-2/2001, art. 10, § 2º (DEC-043) [VALIDAR jurídico]; a Lei 14.063/2020 é só referência.
  - PIN errado repetidas vezes gera **bloqueio temporário**, que não impede a assinatura no aparelho do próprio dono (DEC-051); números e prazos pela trilha E.
  - Botão de assinar/dar ciência só ativa depois de abrir o documento (proposta) [VALIDAR jurídico].
  - Sem fornecedor externo de assinatura. Se o jurídico exigir, só com decisão do fundador e atrás de conector (CLAUDE.md §4).
  - **Trilha de auditoria por assinatura (DEC-045):** pessoa, vínculo, fatores usados, hash do documento, data/hora do servidor, IP, aparelho (**próprio ou de terceiro**) e versão do termo aceito. Relatório de auditoria **exportável** para o caso de alguém negar a assinatura. IP e aparelho são do colaborador logado; o anonimato da DEC-029 vale só para a Ouvidoria.
  - Ato registrado não é desfeito pelo colaborador nem editado ou apagado pelo RH (proposta, coerente com REQ-NUC-005).
  - **Recusa** ("não concordo" com motivo obrigatório, item vai à fila do RH como recusado): proposta inteira [VALIDAR RH]; efeito jurídico [VALIDAR jurídico]. O motivo só o RH vê e nunca vai em notificação (REQ-SOL-007).
- **CA1** o REQ-PON-004 pede a assinatura de um espelho fictício pelo mesmo contrato e recebe situação e evidência · **CA2** cada ato mostra fatores, hash, data/hora, IP e aparelho · **CA3** colaborador não assina item de outra pessoa trocando o ID na URL ou na API (teste negativo) · **CA4** o RH não altera nem apaga um ato registrado · **CA5** sem PIN correto não há assinatura, e o bloqueio por tentativas vale também chamando a API direto · **CA6** se a recusa for aprovada, recusa sem motivo não é aceita.
- Fonte: briefing dor 2 e pedido de medidas disciplinares; DEC-017; integracoes.md (iPonto); REQ-NUC-006/007; CLAUDE.md §4.

### REQ-DOC-005 · Documento congelado, cancelamento e reenvio — P0
- **Problema:** holerite errado ou aviso com data errada precisa ser corrigido sem apagar o que já aconteceu.
- **Como funciona:** ao enviar, o arquivo é congelado (hash); não se troca o arquivo de item enviado. Correção = o RH cancela com motivo obrigatório e faz novo envio; os dois ficam ligados no histórico (mesma lógica do REQ-SOL-002 e do REQ-NUC-005).
- **Regras:** cancelar item já assinado é permitido com motivo; o original fica guardado como "substituído" (proposta) [VALIDAR jurídico] · o colaborador é avisado do cancelamento e da nova versão (proposta).
- **CA1** interface e API não permitem trocar o arquivo de um item enviado · **CA2** cancelar exige motivo e liga o item antigo ao novo · **CA3** item cancelado segue consultável pelo RH com hash e evidência.
- Fonte: REQ-SOL-002; REQ-NUC-005; briefing (erros nas prévias).

### REQ-DOC-006 · Acompanhamento, cobrança e notificações — P1
- **Problema:** o RH não sabe quem devolveu e cobra à mão (briefing dor 2; métrica "menos cobranças manuais").
- **Como funciona:** situação por item `enviado → visualizado → assinado | ciente | [recusado]`, com saídas `vencido` e `cancelado` (proposta de estados; pills ok/warn/danger do design-system.md). O RH vê por envio e por pessoa (total, respondidos, pendentes, vencidos, recusados), com filtros por empresa, obra, gestor, tipo e competência. **Lembretes automáticos** enquanto pendente e **cobrança manual em massa** ("cobrar pendentes deste envio"), registrados no item.
- **Regras:**
  - **Prazo de 3 dias úteis; 2 lembretes automáticos e depois aviso ao gestor** (Q-019). Intervalo entre os lembretes e assinatura depois do prazo [VALIDAR RH] (proposta: pode, marcado "fora do prazo").
  - O aviso ao gestor traz quem está pendente na própria equipe, sem o conteúdo do documento; pendências de documento nos lembretes antes do corte do REQ-SOL-003 [VALIDAR RH].
  - Notificações no app e por e-mail, só com aviso e link (REQ-SOL-007); WhatsApp fica para depois da v1 (N19). Nunca levam valor, salário, desconto, período de férias, horários ou motivo de recusa. Citar o tipo ("holerite") no texto [VALIDAR RH]. Custo do lote mensal [VALIDAR custo].
- **CA1** o RH vê numa tela quantos e quais faltam no holerite de uma competência fictícia, com filtro por obra · **CA2** abrir o documento muda o item para "visualizado" · **CA3** cobrança em massa só alcança pendentes · **CA4** o item mostra o histórico de cobranças (quando, canal, quem) e o lembrete para quando o item é respondido ou cancelado · **CA5** nenhuma notificação de teste contém valor, salário, data de férias ou horário (teste automatizado) e o link exige login.
- Fonte: briefing dor 2 e métricas; REQ-SOL-003/007; design-system.md.

### REQ-DOC-007 · Assinar pelo celular — P1
- **Problema:** público de fábrica e obra, Android básico e 3G.
- **Como funciona:** cada colaborador assina **no próprio celular** (DEC-036); não há assinatura feita pelo encarregado. A pendência aparece em Início e Pendências do app; ele toca, vê o PDF dentro do app, confirma e digita o PIN. Depois o documento fica consultável por ele.
- **Aparelho próprio (DEC-051):** o registrado no primeiro acesso ou na recuperação; qualquer outro é de terceiro.
- **Celular com problema (DEC-040):** entra em outro aparelho com o próprio CPF e PIN. A sessão fecha sozinha depois de assinar e não fica salva; o comprovante registra **"assinado em aparelho de terceiro"**; o titular é avisado depois no próprio celular e convidado a trocar o PIN; bloqueio após tentativas erradas.
- **Último recurso (DEC-041, DEC-053):** o gestor envia a foto do documento assinado em papel, marcado **"assinatura em papel"** [VALIDAR jurídico], e **não consegue reabri-la**. Assinar no computador do RH não é o caminho principal.
- **Regras:** da notificação à tela do PIN em até 3 toques (meta de produto, RISK-014) · PDF legível em tela pequena com zoom, sem app externo (proposta) · botões grandes (`.btn lg`) · a foto do papel é dado pessoal: mesmas regras de acesso e auditoria do documento.
- **CA1** em Android básico com 3G simulado, um holerite fictício chega à tela do PIN em até 3 toques e é assinado · **CA2** o documento assinado fica consultável pelo colaborador com a data do ato · **CA3** colaborador não vê documento de outra pessoa (teste negativo, REQ-DOC-008) · **CA4** em aparelho de terceiro, depois de assinar não resta sessão utilizável (voltar, recarregar e reabrir pedem CPF e PIN) e o comprovante registra o aparelho de terceiro · **CA5** o gestor só anexa papel de pessoa da própria equipe, e o item fica marcado "assinatura em papel" (teste negativo fora da equipe).
- Fonte: RNF-01; briefing ("celular primeiro"); design-system.md; DEC-027.

### REQ-DOC-008 · Acesso, auditoria e comprovante — P0
| Papel | Vê |
|---|---|
| RH | Todos os documentos das empresas no escopo |
| Gestor | Situação das pendências da própria equipe (tipo, competência, situação); conteúdo só dos tipos liberados [VALIDAR RH]; holerite [VALIDAR RH, Q-021] (o gestor já vê o salário da equipe, DEC-047, mas o holerite traz outros dados; até a resposta, não abre) |
| Colaborador | Só os próprios documentos |
| Contador | Só o que importou pela Central, das empresas liberadas; ver assinaturas [VALIDAR contabilidade] |
| Administrador da conta | Configurações; conteúdo de documento sensível não (proposta) [VALIDAR RH] |
- **Regras:** escopo do gestor igual ao REQ-NUC-006 · abertura de documento sensível por quem não é o titular gera auditoria (REQ-NUC-007); abertura pelo titular gera "visualizado" · arquivos criptografados em repouso (RNF-02) e isolados por tenant (RNF-04; DEC-025) · **comprovante (DEC-042):** o PDF assinado ganha uma **página final** com nome, **CPF parcial**, data e hora, código de verificação, **hash** do documento, aparelho (próprio ou de terceiro) e **QR Code** para conferência; a conferência segue a DEC-053 · o RH recupera por item ou em massa por envio, pessoa ou período (proposta); toda exportação é auditada · colaborador baixa o próprio comprovante (proposta, REQ-NUC-008) [VALIDAR RH] · mudança de permissão ou RLS segue a trilha E (CLAUDE.md §6; DEC-031).
- **CA1** o RH responde "quem viu o holerite da competência X da pessoa fictícia Y" · **CA2** colaborador A não abre documento de B trocando o ID na URL ou na API (teste negativo) · **CA3** gestor vê pendências da equipe e não de pessoa fora dela, nem pela URL, e não abre PDF de holerite (testes negativos) · **CA4** contador não vê documentos de empresa não liberada (teste negativo) · **CA5** o RH exporta numa operação os holerites assinados de uma competência fictícia com evidência, e a exportação aparece na auditoria; gestor não exporta (teste negativo).
- Fonte: papéis da Parte 1; REQ-NUC-006/007/008; RNF-02/04; DEC-025; DEC-031.

- **Pacote de comprovantes para clientes (N8, entrega 3b):** por obra/cliente e competência, exportado manualmente pelo RH e auditado. Só depois da base legal do jurídico (Q-052).
- **Selo da plataforma no PDF (DEC-055):** obrigatório antes de dado real; certificado e titular a decidir.
- **Conferência por QR Code (DEC-053):** responde só se é válido, data, hora e hash; sem nome, CPF, tipo ou conteúdo.

### REQ-DOC-011 · Pedido recorrente de documento ao colaborador (N15, entrega 3b) — P2
- O RH pede um documento ao colaborador, que o envia pelo app; o **comprovante de endereço** é pedido **a cada 3 meses**, mesmo sem mudança.
- **CA1** o pedido volta a ser aberto 3 meses depois do último atendimento (proposta) · **CA2** colaborador não vê o documento de outro (teste negativo).

### REQ-DOC-009 · Desligamento e retenção — P1
- **Regras:** o REQ-NUC-006 tira o acesso do colaborador na data do desligamento (ex-colaborador é v2). Itens pendentes nessa data e documentos do fim do vínculo (ex.: último holerite, último espelho de ponto): cancelar, colher por outro meio ou manter acesso restrito até responder [VALIDAR RH]. A última opção conflita com o REQ-NUC-006 (ver Observações para a Parte 1) · retenção por tipo conforme REQ-NUC-008 [VALIDAR jurídico]; nada é apagado pela interface antes do prazo (proposta).
- **CA1** no dia do desligamento, os pendentes da pessoa seguem a regra definida e aparecem na lista do RH · **CA2** documento assinado de desligado segue consultável pelo RH.
- Fonte: REQ-NUC-006/008; CLAUDE.md §3.

### REQ-DOC-010 · Primeiro acesso: termo, estilo da assinatura e PIN — P0
- **Como funciona:** no primeiro acesso, **no próprio aparelho**, com o código (SMS, e-mail ou entregue pelo RH; DEC-039), o colaborador aceita o **termo de adesão** (DEC-044), **escolhe o estilo** da assinatura (DEC-037) e **cria o PIN** (DEC-038, DEC-049). O mesmo código serve para recuperar o PIN. **Código gerado pelo RH (DEC-050):** fica registrado quem gerou, com recibo do colaborador; toda mudança de PIN avisa o titular.
- **Regras:** o nome vem do cadastro e não é digitado; desenhar a assinatura é opção secundária; fontes de licença livre e com acentuação · o termo aceito fica guardado com versão, data e hora; texto [VALIDAR jurídico] · SMS depende de custo validado (DEC-035) · o PIN nunca é visível ao RH, ao gestor nem a log, e ninguém o define pelo colaborador (R11 do ADR-002) · tamanho do PIN, armazenamento, tentativas e recuperação: trilha E.
- **CA1** sem aceitar o termo não há assinatura · **CA2** o estilo escolhido aparece com o nome do cadastro, com acentos · **CA3** o RH não vê nem define o PIN (teste negativo) · **CA4** recuperar o PIN exige código novo, gera evento de auditoria e avisa o titular · **CA5** o código gerado pelo RH mostra quem gerou e o recibo.
- Fonte: DEC-037 a DEC-040, DEC-044.

### Ligações e dependências futuras
- **REQ-SOL-001:** férias aprovada gera o aviso de férias para assinatura? Quem produz o aviso (RH, contabilidade, Lida)? [VALIDAR RH]
- **REQ-CTB (Parte 4):** origem dos holerites. **REQ-APP (Parte 3):** telas Pendências, Holerites, Cartão de ponto e Documentos consomem este módulo. **REQ-PNL (Parte 4):** indicador de pendências de assinatura.
- **Não é v1:** comunicados com leitura (v1.1; a tela "comunicados" do protótipo do app não entra na v1), medidas disciplinares com assinatura (v1.1, reaproveitará o REQ-DOC-004), API Onvio (v1.1), holerite explicado e validação de documentos por IA (v1.2).

---

## MÓDULO PONTO E OCORRÊNCIAS

### Fluxo
```
iPonto registra e trata → RH exporta AFD/AEJ/espelho da competência
→ RH importa na Lida (conector FontePonto) → Lida liga cada registro a pessoa/vínculo
→ Gestor confere a equipe e lança ocorrências; colaborador pede ajuste de marcação e o gestor aprova ou reprova
→ RH confere e corrige no iPonto → [reimporta na Lida?  VALIDAR]
→ RH libera o espelho → colaborador confere e assina (motor REQ-DOC-004) ou contesta
→ Cortes (REQ-SOL-003) → RH fecha a competência → ocorrências no pacote do mês (REQ-SOL-006)
```
O período de apuração é do **dia 1 ao dia 30**, e o colaborador confere até o último dia (Q-034, Q-026). A ordem entre as correções no iPonto e a assinatura do cartão segue aberta [VALIDAR RH].

**Limites (DEC-017; DEC-012; CLAUDE.md §3):** o iPonto registra. A Lida não cria, não altera e não registra marcação, e não calcula horas extras, banco de horas, adicional, DSR, descontos nem valor algum de folha.

### REQ-PON-001 · Conector `FontePonto` e importação por arquivo — P0
- **Problema:** o ponto está no iPonto e o controle de faltas e pendências vive em planilha (briefing dor 1). Não há API do iPonto confirmada.
- **Como funciona:** o RH envia à Lida, por empresa e competência, os arquivos exportados do iPonto. A leitura fica atrás do conector `FontePonto`, com contrato interno estável; uma futura API troca só o conector.
- **Regras:** formatos de entrada AFD, AEJ e espelho em PDF (integracoes.md; a Portaria 671/2021 exige o AFD do REP e o AEJ do programa de tratamento); quais o iPonto da Peniel exporta, CSV e API [VALIDAR fornecedor iPonto] · leiaute e versão do AFD/AEJ dependem de amostra real fictícia/anonimizada; nada de leiaute "de memória" [VALIDAR fornecedor iPonto] · arquivo com mais de um CNPJ [VALIDAR fornecedor iPonto] · toda importação guarda o arquivo original, autor, data, empresa, competência e totais lidos, rejeitados e não vinculados (proposta, REQ-NUC-007) · arquivo com erro de leitura é rejeitado inteiro, com motivo (proposta) [VALIDAR RH].
- **Campos:** empresa_id*, competencia*, tipo_arquivo* (AFD | AEJ | espelho_pdf), arquivo_original*, importado_por*, importado_em*, total_lidos, total_rejeitados, total_nao_vinculados, situacao* (processando | importada | rejeitada | substituida).
- **CA1** importar um AFD fictício válido da "Construtora Exemplo Ltda" para 10/2026 cria a importação com totais corretos e o arquivo original guardado · **CA2** arquivo corrompido ou de leiaute desconhecido é rejeitado inteiro, sem marcação parcial · **CA3** só o RH com escopo na empresa importa; gestor, colaborador e contador recebem "sem permissão", inclusive chamando a rota direto (teste negativo) · **CA4** trocar o conector de arquivo por um simulado não exige mudança nas telas (teste de contrato).
- Fonte: DEC-017; integracoes.md; CLAUDE.md §4.

### REQ-PON-002 · Ligação das marcações a pessoa, empresa e obra — P0
- **Problema:** 3 CNPJs com colaboradores e obras em vários estados; cada registro precisa cair no vínculo certo.
- **Como funciona:** na importação, a Lida liga cada colaborador do arquivo a uma pessoa e a um vínculo CLT ativo na empresa da importação. Chave de ligação (CPF, PIS ou matrícula) [VALIDAR fornecedor iPonto].
- **Regras:** registro sem pessoa vai para **"não vinculados"** e nunca cria pessoa (proposta) · **PJ não marca ponto** (Q-023) · obra do dia vem do local principal e das alocações temporárias (REQ-NUC-002); local da marcação no arquivo [VALIDAR fornecedor iPonto] · desligado no meio da competência: registros até a data do desligamento entram (proposta) [VALIDAR RH].
- **CA1** registro com CPF fictício sem cadastro aparece em "não vinculados" e nenhuma pessoa é criada · **CA2** colaborador alocado na "Obra Fictícia Rio Verde" de 05 a 20/10 aparece no filtro dessa obra só nesses dias · **CA3** relatórios de ponto filtram por empresa e obra.
- Fonte: REQ-NUC-001/002/004; DEC-017.

### REQ-PON-003 · Espelho por competência e versões — P1
- **Problema:** o cartão de ponto é impresso e passa pelo gestor; nem sempre volta (briefing dor 2).
- **Como funciona:** cada colaborador CLT tem, por competência, um espelho com o que veio do iPonto. Visões: RH ("Ponto e ocorrências"), gestor ("Ponto da equipe", só a equipe pelo REQ-NUC-006) e colaborador ("cartão de ponto", só o próprio). Reimportar a mesma empresa e competência cria nova versão; a anterior fica "substituída" com o arquivo original (proposta, REQ-NUC-005; REQ-SOL-002).
- **Regras:** o que aparece (PDF do iPonto, tela montada dos arquivos ou ambos) [VALIDAR RH] [VALIDAR fornecedor iPonto]; proposta: o documento que recebe ciência é o PDF oficial do iPonto · a Lida não calcula totais; se aparecerem, vêm prontos do iPonto e com a indicação "fonte: iPonto" · competência = período de apuração do dia 1 ao dia 30 (Q-034); se é o mês civil inteiro, com dia 31 e fevereiro, e se vale para as 3 empresas [VALIDAR contabilidade] · diferença entre versões só para arquivo estruturado; PDF mostra só a troca de versão (proposta).
- **CA1** o espelho mostra competência, empresa, data da importação, versão e origem · **CA2** reimportação cria a versão 2 e a 1 segue consultável pelo RH · **CA3** colaborador só vê o próprio; trocar o ID na URL retorna "sem permissão" (teste negativo) · **CA4** gestor vê só a própria equipe, em qualquer obra; fora do escopo não abre, nem pela URL (teste negativo) · **CA5** contador não abre espelho individual pela tela de ponto (teste negativo) [VALIDAR contabilidade].
- Fonte: DEC-017; integracoes.md; design-system.md (menus); REQ-NUC-006.

### REQ-PON-004 · Conferência, assinatura e contestação do colaborador — P1
- **Problema:** o cartão de ponto é impresso, assinado e cobrado à mão.
- **Como funciona:** depois da importação (e, conforme a ordem a validar, das correções), o RH libera o espelho. O colaborador confere até o último dia do período e **assina** pelo **motor do REQ-DOC-004** (tipo "cartão/espelho de ponto", REQ-DOC-001; Q-016) ou **contesta**: o gestor avalia e o RH confere e corrige, em **até 2 dias** (Q-020). Lembretes e cobrança seguem o REQ-DOC-006; celular com problema, o REQ-DOC-007; desligado, o REQ-DOC-009.
- **Regras:** a assinatura fica presa à versão; espelho substituído pede nova assinatura (proposta), de todos ou só de quem teve o espelho alterado [VALIDAR RH, Q-029] · se a contestação impede ou acompanha a assinatura [VALIDAR jurídico, Q-041] · assinatura eletrônica no lugar do papel no cartão de ponto [VALIDAR jurídico]; até a resposta, o RH pode manter o papel em paralelo · prazo para assinar: 3 dias úteis (Q-019).
- **CA1** colaborador fictício recebe "Cartão de ponto 10/2026", abre e assina; o RH vê data/hora e versão · **CA2** espelho substituído após a assinatura volta a "aguardando assinatura" e a anterior fica no histórico · **CA3** colaborador não assina nem contesta espelho de outra pessoa pela rota (teste negativo) · **CA4** a notificação não traz horários, faltas nem dado do espelho · **CA5** a contestação vai ao gestor da equipe e ao RH e mostra o prazo de 2 dias.
- Fonte: integracoes.md; DEC-017; briefing dor 2; REQ-DOC-004.

### REQ-PON-005 · Ocorrências e ajustes de jornada — P1
- **Problema:** faltas, atrasos e ajustes chegam por WhatsApp e planilha, perto do fechamento (briefing dores 1 e 3).
- **Como funciona:** ocorrência = solicitação do tipo **"Ajuste de jornada/ocorrência"** (REQ-SOL-001), com ciclo, versões, prazos e fila dos REQ-SOL-002 a 005. Dois caminhos: (a) o **gestor informa** a ocorrência pelo app; (b) o **colaborador pede ajuste** de marcação (dia, horário, justificativa) → o gestor aprova ou reprova → o RH corrige **no iPonto** (Q-028, Q-029). A aprovação do gestor **não altera o ponto oficial**. Se esses caminhos também passam pela diretoria: Q-044.
- **Tipos (Q-027):** atestado médico; falta justificada; falta injustificada; folga compensada; serviço externo; viagem a trabalho; ausência de marcação; horas extras; folga por viagem a trabalho; folga por 7 dias seguidos de jornada. E **folga concedida pela empresa**, com motivo (N12).
- **Campos (propostos) [VALIDAR RH]:** vinculo_id*, competencia*, datas*, tipo*, motivo*, horario_informado (se o tipo pedir), anexo, solicitante*, estado* (REQ-SOL-002).
- **Regras:**
  - Informa o gestor do vínculo (equipe, em qualquer obra; DEC-047). RH lançar direto [VALIDAR RH].
  - A Lida não altera marcação nem calcula horas ou valores. Marcação errada: o RH corrige no iPonto; reimportação e nova assinatura [VALIDAR RH, Q-029].
  - **Horas extras e banco de horas:** a Peniel trabalha com 20% (adicional noturno), 50%, 100% e interjornada; a de 100% é sempre paga e a de 50% vai para banco se o colaborador quiser. **N11 (DEC-048):** o resumo do mês para a contabilidade registra as horas por percentual e a **escolha do colaborador** (HE 50% para banco ou pagamento); a Lida **não calcula** horas (DEC-012, DEC-017): registra o que vier do iPonto ou for informado. Como e quando ele escolhe: Q-049.
  - **Atestado como anexo da ocorrência na v1** (Q-030). É **dado de saúde**: criptografado, sem acesso do gestor depois do envio (proposta) [VALIDAR RH], abertura auditada (RNF-02; REQ-NUC-007) e **revisão do `seguranca-lgpd` antes da construção**. O RH vê os atestados como **recebidos, pendentes de conferência e processados** (N4).
- **CA1** gestor abre ocorrência a partir do espelho com os campos preenchidos e ela aparece na fila do RH (REQ-SOL-005) · **CA2** gestor não abre ocorrência para pessoa fora da equipe, nem montando a requisição na mão (teste negativo) · **CA3** ocorrência aprovada não se edita; a mudança cria versão 2 com motivo e notifica o RH · **CA4** a marcação exibida é sempre a importada.
- Fonte: REQ-SOL-001 a 005; integracoes.md ("gestor lança ocorrências antes do corte"); DEC-017.

### REQ-PON-006 · Corte e fechamento da competência — P1
- **Como funciona:** usa o corte por tipo do REQ-SOL-003, por empresa: **ponto no último dia útil** do mês; **horas extras, faltas e ocorrências até o 1º dia útil** do mês seguinte (Q-011). Antes de cada corte, a Lida lembra gestores e RH das pendências; depois, o RH fecha a competência de ponto da empresa.
- **Regras:** ocorrência aberta depois do corte vai para a competência seguinte, salvo exceção do RH; abaixo da antecedência entra "fora do prazo" e conta no indicador do gestor (REQ-SOL-003) · antecedência dos lembretes [VALIDAR RH] · fechar com pendências (não vinculados, ocorrências em análise, assinaturas pendentes): lista e exige justificativa (proposta) [VALIDAR RH, Q-031] · competência fechada não aceita importação nem ocorrência; reabrir só o RH, com motivo e auditoria (proposta) [VALIDAR RH].
- **CA1** ocorrência de outubro aberta no 2º dia útil de novembro cai na competência seguinte; aberta no 1º dia útil, entra em outubro · **CA2** fechar com pendência mostra a lista por tipo e exige justificativa, que fica no histórico · **CA3** competência fechada recusa importação e ocorrência; gestor não reabre, nem pela API (teste negativo).
- Fonte: REQ-SOL-003; integracoes.md; briefing dor 1.

### REQ-PON-007 · Painel de pendências do ponto — P1
- **Problema:** as pendências da folha ficam em planilha (briefing dor 1; "maior impacto: centralizar pendências").
- **Como funciona:** por empresa e competência, o RH vê: importações feitas e faltando, não vinculados, ocorrências por estado, ciências pendentes e contestadas, gestores com pendência e fora do prazo, dias até o corte. O gestor vê o mesmo recorte só da equipe. Filtros por empresa, obra, gestor e competência; ação em massa "lembrar pendentes" (proposta).
- **CA1** o RH responde numa tela "quem ainda não deu ciência no ponto de 10/2026 na Obra Fictícia Rio Verde" · **CA2** gestor vê só a equipe; filtro de outra obra não retorna dados (teste negativo) · **CA3** as ocorrências fora do prazo por gestor batem com o CA2 do REQ-SOL-003.
- Fonte: briefing (dor 1, métricas); REQ-SOL-003/005.

### REQ-PON-008 · Ocorrências no pacote do mês — P1
- **Como funciona:** ao fechar a competência, as ocorrências aprovadas entram no **pacote do mês** da empresa (REQ-SOL-006), com as demais solicitações e, se a contabilidade pedir, os arquivos ou espelhos do iPonto.
- **Regras:** a Lida envia fatos, não valores calculados (CLAUDE.md §3) · enquanto o leiaute do Domínio não for confirmado, planilha padronizada ou PDF (integracoes.md); colunas e anexos [VALIDAR contabilidade] · evitar envio em dobro se a contabilidade já recebe o ponto direto [VALIDAR contabilidade] · devolução da contabilidade gera pendência para o RH (REQ-SOL-006).
- **CA1** o pacote de 10/2026 da empresa fictícia lista todas as ocorrências aprovadas da competência e nenhuma de outra empresa · **CA2** contador só vê pacotes das empresas liberadas (teste negativo) · **CA3** o pacote não tem valor monetário nem total de horas calculado pela Lida · **CA4** o resumo mostra a escolha do colaborador para a HE 50% (N11).
- Fonte: REQ-SOL-006; integracoes.md (Domínio); DEC-012.

### REQ-PON-009 · Permissões, auditoria e LGPD do ponto — P0
| Ação | RH | Gestor | Colaborador | Contador | Administrador |
|---|---|---|---|---|---|
| Importar / reimportar | Sim (empresas no escopo) | Não | Não | Não | Não (proposta) |
| Ver espelho | Todos do escopo | Só a equipe | Só o próprio | Só via pacote [VALIDAR contabilidade] | Não (proposta) |
| Lançar ocorrência | [VALIDAR RH] | Sim, só a equipe | Só pedido de ajuste da própria marcação | Não | Não |
| Assinar / contestar | Não | Não | Só o próprio | Não | Não |
| Fechar / reabrir competência | Sim | Não | Não | Não | Não |
- **Regras:** abrir espelho de terceiro e baixar AFD/AEJ ficam na auditoria (proposta, REQ-NUC-007) · retenção de AFD, AEJ, espelhos, ciências e ocorrências [VALIDAR jurídico] · nenhum dado de ponto em log técnico, notificação ou exemplo (CLAUDE.md §5.5).
- **CA1** passam os testes negativos dos REQ-PON-001 CA3, 003 CA3/CA4/CA5, 004 CA3, 005 CA2, 006 CA3, 007 CA2 e 008 CA2 · **CA2** o RH responde "quem abriu o espelho de 10/2026 da pessoa fictícia X".
- Fonte: REQ-NUC-006/007/008; RNF-02; papéis da Parte 1.

### Dependências futuras (não é v1)
- **v1.1 Afastamentos:** atestados e afastamentos saem da ocorrência genérica; o espelho mostra o período afastado, sem detalhe de saúde para o gestor.
- **v1.1 Medidas disciplinares:** falta ou atraso recorrente pode originar advertência ou suspensão, com assinatura pelo REQ-DOC-004.
- **v1.2 Lida IA / holerite explicado:** dúvidas de horas extras e faltas.
- **API do iPonto:** novo conector `FontePonto`, sem mudar regras.

---

## 2. Requisitos não funcionais desta parte
Valem os RNF-01 a RNF-04 da Parte 1. Novos:
- **RNF-05 Imutabilidade:** documento enviado, arquivo de ponto importado e evidência de ato não são alterados nem apagados pela interface ou pela API; correção é nova versão (REQ-NUC-005/007).
- **RNF-06 Conectores de arquivo:** `FontePonto` e `FontePagamentos` com contrato interno e teste de contrato com conector simulado (integracoes.md; CLAUDE.md §4).
- **RNF-07 Sigilo operacional:** nenhum conteúdo de documento, dado de ponto ou evidência em log técnico, notificação, exemplo ou commit (CLAUDE.md §5.5; REQ-SOL-007).

## 3. Perguntas para a gestora de RH
**Situação em 08/12/2026** (detalhe em `briefing-rh-02-respostas.md`; listas por destinatário em `docs/produto/perguntas-pendentes/`):
- **Respondidas:** Q-016, Q-022 (DEC-036, 040, 041), Q-027, Q-028, Q-030.
- **Parciais:** Q-019, Q-020, Q-021, Q-023, Q-026, Q-029, Q-033, Q-034, Q-040.
- **Abertas:** Q-017, Q-018, Q-024, Q-025, Q-031, Q-032, Q-035 a Q-039, Q-041, Q-042.

As tabelas abaixo guardam o texto original das perguntas.

A Aminadabe conduz todas as conversas, inclusive com a contabilidade, o fornecedor do iPonto e o jurídico. **★ = bloqueia a construção.**

**RH (Aminadabe)**
| ID | Pergunta |
|---|---|
| Q-016 | Holerite e aviso de férias: o colaborador **assina**, dá **ciência** ou o documento só fica disponível? Que outros documentos vocês colhem assinatura hoje (termos, recibos, contrato ou aditivo do PJ)? Algum vai igual para todos? |
| Q-017 | Quem faz o aviso de férias hoje (RH ou contabilidade)? Ele deve nascer da solicitação de férias aprovada? |
| Q-018 | Quando a contabilidade manda os holerites, o RH confere antes de liberar ao colaborador ou pode ir direto? |
| Q-019 | Qual o prazo para assinar ou dar ciência em cada tipo, inclusive o espelho? Depois do prazo ainda pode? Quantos lembretes, com que intervalo e com quantos dias de antecedência do corte? |
| Q-020 | O colaborador pode marcar "não concordo" com motivo? Em quais documentos (inclusive o espelho)? Quem trata a contestação do ponto, gestor ou RH? O que o RH faz hoje quando alguém se recusa? |
| Q-021 | O gestor deve ser avisado de quem atrasou e pode cobrar pela Lida? Pode abrir aviso de férias ou espelho da equipe? Holerite, presumimos que não: confirma? O administrador da conta pode abrir documento sensível? |
| Q-022 | Há colaboradores sem celular, sem sinal na obra ou com dificuldade de leitura? Como colher a assinatura e a ciência deles (aparelho na obra, papel digitalizado, outro)? |
| Q-023 | Colaborador afastado recebe holerite e documentos pela Lida? Algum PJ registra ponto no iPonto e deve ter espelho na Lida? |
| Q-024 | Como colher hoje o último holerite e o último cartão de ponto de quem é desligado? Aceitam manter um acesso restrito por alguns dias depois do desligamento só para isso (muda o REQ-NUC-006)? |
| Q-025 | A notificação pode dizer o tipo do documento ("Seu holerite está disponível")? O colaborador deve baixar o comprovante do que assinou? |
| Q-026 ★ | Ordem do mês: o colaborador dá ciência no espelho antes ou depois de o gestor lançar as ocorrências e os ajustes serem tratados? |
| Q-027 ★ | Quais tipos de ocorrência o gestor lança e que informações cada um pede? Pode compartilhar a planilha de hoje com nomes trocados? |
| Q-028 | O colaborador pode pedir ajuste de ponto (ex.: esqueceu de marcar) ou só o gestor? O RH lança ocorrência direto? |
| Q-029 ★ | Ajuste aprovado: quem corrige no iPonto e quando, e o RH reexporta e reimporta na Lida? Ou a ocorrência vai só como informação à contabilidade? Ao reimportar, pede-se nova ciência de todos ou só de quem teve o espelho alterado? |
| Q-030 | Até o módulo de afastamentos (v1.1), atestados entram como anexo de ocorrência ou ficam fora da Lida? O gestor pode ver o atestado? |
| Q-031 | O RH pode fechar a competência com pendências (ciência faltando, ocorrência em análise)? Quem pode reabrir? |
| Q-032 | No espelho, a Lida deve mostrar o PDF gerado pelo iPonto, uma tela montada a partir dos arquivos, ou os dois? |

**Contabilidade**
| ID | Pergunta |
|---|---|
| Q-033 ★ | Como chegam os holerites: um PDF por pessoa ou um PDF único? O arquivo traz CPF ou matrícula? |
| Q-034 ★ | O período de apuração do ponto é o mês civil ou outro (ex.: 21 a 20), igual nas 3 empresas? O corte das ocorrências de ponto é o mesmo das demais solicitações (Q-011) ou tem data própria? |
| Q-035 | Em que formato querem as ocorrências do mês (colunas, leiaute do Domínio)? Querem também AFD/AEJ ou espelho? Hoje recebem o ponto direto do iPonto ou da gestora? |
| Q-036 | O contador precisa ver quem assinou os holerites ou consultar espelhos individuais na Lida, ou basta o pacote do mês? |

**Fornecedor do iPonto**
| ID | Pergunta |
|---|---|
| Q-037 ★ | Quais arquivos o iPonto da Peniel exporta (AFD, AEJ, espelho PDF, CSV), por CNPJ e por período? Um arquivo pode misturar CNPJs? O iPonto é o programa de tratamento que gera o AEJ? Existe API? |
| Q-038 ★ | Podem enviar amostra fictícia ou anonimizada de cada formato, com a versão do leiaute? Como o colaborador é identificado no arquivo (CPF, PIS ou matrícula)? |
| Q-039 | O espelho em PDF sai por colaborador ou num arquivo único? Traz os totais já tratados? O iPonto mobile informa a obra ou local da marcação no arquivo? |

**Jurídico**
| ID | Pergunta |
|---|---|
| Q-040 ★ | A assinatura e a ciência eletrônicas feitas no app (login por CPF + código, novo código para assinar, abertura obrigatória do documento) bastam para holerite, aviso de férias e cartão de ponto, substituindo o papel? Ou precisa de fornecedor de assinatura ou certificado ICP-Brasil? Que evidências o comprovante deve conter? Papel digitalizado vale? |
| Q-041 | Qual o efeito de uma recusa (ex.: aviso de férias)? A ciência do espelho pode ser registrada com discordância, e a discordância deve constar no documento? |
| Q-042 | Por quanto tempo guardar documentos assinados (inclusive substituídos e de desligados), AFD, AEJ, espelhos, ciências e ocorrências? |

## 3A. Ressalvas de segurança
Parecer em `docs/controle/qa/2026-12-08-PRD-P2-seguranca-lgpd.md`. As cinco que travavam a aprovação foram decididas: A1 (DEC-049, 050), A2 e A3 (DEC-051), A7 e A8 (DEC-053). Seguem como **propostas**: marcar no comprovante a assinatura feita logo após troca de PIN, conferência da foto pelo RH e hash encadeado. A4 a A6 e A9 a A12 valem antes de construir ou antes de dado real.

## 4. Riscos desta parte
- **RISK-019 · Validade jurídica indefinida.** Sem a Q-040, a Peniel pode seguir imprimindo "por garantia" e a dor 2 não diminui. Mitigação: levar Q-040 a Q-042 ao jurídico antes da entrega 3 (DEC-028); fornecedor externo só com decisão do fundador e atrás de conector.
- **RISK-020 · Exportação do iPonto desconhecida.** Sem Q-037 e Q-038, REQ-PON-001/002 não podem ser construídos. Mitigação: amostra antes da entrega 4; `FontePonto` isola a troca.
- **RISK-021 · Formato dos holerites.** PDF único sem CPF (Q-033) obriga o RH a separar à mão. Mitigação: lista de não associados e associação manual assistida.
- **RISK-022 · Dupla manutenção iPonto × Lida.** Se o ajuste for corrigido no iPonto e reimportado (Q-029), o RH pode ter mais trabalho que hoje. Mitigação: fechar o ciclo com a Aminadabe antes das telas; medir o tempo administrativo no piloto.
- **RISK-023 · Colaborador sem acesso.** Público de fábrica e obra sem celular ou sinal quebra a coleta digital (Q-022). Mitigação: caminho alternativo registrado como tal; RNF-01.
- **RISK-024 · Custo de notificação em lote.** Envio mensal e lembretes por WhatsApp/SMS para ~70 pessoas somam ao RISK-015. Mitigação: priorizar aviso no app e e-mail; teto de lembretes.
- **RISK-025 · Vazamento de holerite por notificação ou URL.** Mitigação: REQ-DOC-006 CA5, testes negativos do REQ-DOC-008 e revisão do `seguranca-lgpd`.
- **RISK-026 · Dado de saúde em anexo de ocorrência.** Atestado anexado pode chegar ao gestor. Mitigação: só entra se a Q-030 confirmar, com as regras do REQ-PON-005 e revisão do `seguranca-lgpd`.
- **RISK-027 · Expectativa de cálculo.** Usuários podem esperar horas extras e descontos calculados pela Lida. Mitigação: "fonte: iPonto" e "cálculo: contabilidade" nas telas; holerite explicado só na v1.2.
- **RISK-028 · Escopo de comunicados.** A Parte 1 aponta "Aviso/comunicado formal" para esta parte, mas comunicados com leitura são v1.1. Mitigação: v1 cobre só documento individual com ciência/assinatura; ajuste da Parte 1 abaixo.

## 5. Observações para a Parte 1 (não editada aqui)
1. **REQ-SOL-001, "Aviso/comunicado formal":** feito na revisão da Parte 1 (DEC-047).
2. **REQ-NUC-006, "desligado perde o acesso na data do desligamento":** conflita com a coleta do último espelho e de documentos pendentes (REQ-DOC-009; Q-024). Se o RH escolher acesso restrito temporário, a regra do REQ-NUC-006 muda.
3. **REQ-SOL-003, corte por tipo:** feito na revisão da Parte 1 (DEC-047).
4. **REQ-SOL-001, quem abre o ajuste:** feito na revisão da Parte 1 (DEC-047).
