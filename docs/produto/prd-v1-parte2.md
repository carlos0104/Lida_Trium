# FASE 3 — PRD Lida v1 · Parte 2: Documentos, assinatura e ciência; Ponto e ocorrências

28/11/2026 · Status: **PRD (PARTE 2) AGUARDANDO APROVAÇÃO** · Base: rascunhos do `negocio-rh` (REQ-DOC) e do `negocio-dp` (REQ-PON), conferidos contra as fontes.
Produto: **Lida**. Assistente de IA: **Lida IA**.

**Convenções**
- Prioridade: P0 (sem isso o sistema não funciona), P1 (essencial para o MVP), P2 (pode aguardar), P3 (futuro).
- Itens **[VALIDAR RH]**, **[VALIDAR jurídico]**, **[VALIDAR contabilidade]**, **[VALIDAR fornecedor iPonto]** e **[VALIDAR custo]** são propostas que precisam de confirmação. Não são regra definida. "Proposta" = sem fonte; sugerida pelo produto.
- Mapa do PRD e papéis de usuário: ver Parte 1, §0 e §1. Esta parte **não cria papel novo**.

**Escopo desta parte (CLAUDE.md §3; DEC-014; DEC-017; DEC-028 entregas 3 e 4)**
- Dentro: enviar documento individual a uma pessoa ou a um lote, colher assinatura ou ciência pelo celular, acompanhar, cobrar e guardar a evidência; importar o ponto do iPonto, conferir, dar ciência, lançar ocorrências e fechar a competência.
- Fora da v1 (só dependência futura): comunicados com leitura (v1.1), medidas disciplinares (v1.1), afastamentos (v1.1), API Onvio (v1.1), holerite explicado e validação de documentos por IA (v1.2), API do iPonto (quando houver). Sempre fora: registro de ponto próprio, selfie, localização (DEC-017) e cálculo de folha (DEC-012).

---

## MÓDULO DOCUMENTOS, ASSINATURA E CIÊNCIA

### Fluxo
```
RH cria envio (1 pessoa ou lote) → documento congelado (hash) → notificação só com link
→ colaborador abre no celular → assina / dá ciência   [→ "não concordo" com motivo: VALIDAR]
→ evidência gravada → RH acompanha quem falta → lembretes e cobrança
            ↘ RH cancela com motivo (correção = novo envio) ↗
```
O motor (REQ-DOC-004) também atende a ciência do espelho de ponto (REQ-PON-004).

### REQ-DOC-001 · Tipos de documento e modo de coleta — P1
- **Problema:** holerite, cartão de ponto e aviso de férias são impressos, passam pelo gestor e nem sempre voltam.
- **Como funciona:** catálogo de tipos mantido pelo RH; cada tipo tem um **modo de coleta**: assinatura, ciência ou só disponibilizar. Tipos iniciais (das fontes): **holerite**, **cartão/espelho de ponto** (modo ciência, DEC-017; usado pelo REQ-PON-004) e **aviso de férias**. Outros tipos [VALIDAR RH].
- **Regras:** modo do holerite e do aviso de férias [VALIDAR RH] e validade de cada modo [VALIDAR jurídico] · tipo vale para CLT, PJ ou ambos; holerite e aviso de férias só CLT (proposta, coerente com REQ-NUC-004); documentos do PJ (contrato, aditivo?) [VALIDAR RH] · mudar o modo de um tipo não altera envios já feitos (proposta, mesma lógica do REQ-NUC-003) · holerite é sensível (contém salário, REQ-NUC-007).
- **Campos:** nome*, modo_coleta* (assinatura | ciencia | disponibilizar), aplica_a* (CLT | PJ | ambos), prazo_padrao_dias [VALIDAR RH], sensivel*, ativo*.
- **CA1** o modo do tipo vem pré-selecionado ao criar um envio · **CA2** tipo só CLT não aceita destinatário PJ · **CA3** mudar o modo não muda a situação de envios antigos.
- Fonte: briefing dor 2; DEC-017; CLAUDE.md §3.

### REQ-DOC-002 · Envio individual e em lote — P1
- **Problema:** ~70 CLT recebem documentos mensais quase ao mesmo tempo; enviar um a um não resolve a dor 2.
- **Como funciona:** o RH escolhe tipo, empresa, competência/referência, destinatários (uma pessoa ou lote filtrado por empresa, local/obra, gestor ou tipo de vínculo) e arquivo por destinatário. Antes de confirmar, vê o resumo: quantas pessoas, quantas sem arquivo, quantas sem acesso ao app. Cada pessoa vira um **item** com situação própria (REQ-DOC-006).
- **Regras:** recebe quem tem vínculo ativo na empresa do documento; afastado [VALIDAR RH]; em desligamento/desligado, ver REQ-DOC-009 · gestor não cria envio na v1 (proposta: o menu do gestor no protótipo não tem "Documentos") [VALIDAR RH] · arquivo único para todos os destinatários [VALIDAR RH] · mensagem do envio sem dado sensível (REQ-SOL-007).
- **Campos:** tipo_documento_id*, empresa_id*, competencia_ou_referencia*, destinatarios*, arquivo por destinatário*, prazo_resposta [VALIDAR RH], mensagem_curta, criado_por*, criado_em*.
- **CA1** um envio para 70 pessoas fictícias numa operação gera 70 itens · **CA2** o resumo aponta quem ficou sem arquivo · **CA3** gestor não acessa a criação de envio, nem pela URL ou API (teste negativo) · **CA4** RH não envia para vínculo de empresa fora do seu escopo (teste negativo).
- Fonte: briefing dor 2; REQ-NUC-001/002/004/006; design-system.md (menus).

### REQ-DOC-003 · Importação de holerites em PDF — P1
- **Problema:** os holerites vêm da contabilidade (Domínio); a Lida não calcula folha.
- **Como funciona:** PDFs entram pela Central do contador (REQ-CTB, Parte 4) ou por upload do RH, atrás do conector **`FontePagamentos`** (arquivo na v1). A Lida associa cada holerite a uma pessoa e gera o envio do REQ-DOC-002. Não altera o conteúdo do PDF.
- **Regras:** formato do arquivo (um PDF por pessoa ou único; CPF ou matrícula) [VALIDAR contabilidade] · associação por CPF (proposta); o que não casa fica em **"não associados"** para o RH e nunca é enviado (proposta) · o RH confere e libera antes de o colaborador ver (proposta, pelos erros nas prévias citados no briefing) [VALIDAR RH] · holerite errado já enviado: REQ-DOC-005.
- **Campos:** competencia*, empresa_id*, arquivo_origem*, origem* (central_contador | upload_rh), situacao_associacao* (associado | nao_associado), vinculo_id, importado_por*, importado_em*.
- **CA1** o lote de uma competência fictícia associa cada PDF ao CPF certo e lista os não associados · **CA2** nenhum não associado aparece para colaborador algum · **CA3** contador só importa para empresas liberadas a ele, nem pela API (teste negativo).
- Fonte: integracoes.md (Onvio; princípio de conector); briefing; DEC-012.

### REQ-DOC-004 · Motor de assinatura e ciência — P0
- **Problema:** o mesmo ato (abrir e confirmar um documento) se repete no holerite, no aviso de férias, no espelho de ponto e, na v1.1, nas medidas disciplinares. Precisa ser um só.
- **Como funciona:** serviço interno com contrato estável. Recebe pessoa/vínculo, documento congelado (REQ-DOC-005), modo (assinatura | ciência), prazo e módulo de origem; devolve situação e evidência. Usado pelo REQ-DOC-002 e pelo REQ-PON-004. O motor só registra: o que um ato dispara é regra de quem chama (ex.: discordância do ponto, REQ-PON-004).
- **Regras:**
  - **Ciência:** um toque em "Li e estou ciente". **Assinatura:** confirmação com novo código de uso único do REQ-NUC-006 (proposta) [VALIDAR jurídico]; custo no RISK-015.
  - Botão de assinar/dar ciência só ativa depois de abrir o documento (proposta) [VALIDAR jurídico].
  - Tipo de assinatura eletrônica (simples, avançada, ICP-Brasil ou fornecedor externo) não está nas fontes [VALIDAR jurídico]. Fornecedor externo só com decisão do fundador e atrás de conector (CLAUDE.md §4).
  - Evidência por ato: pessoa, vínculo, hash do documento, modo, data/hora do servidor, IP, dispositivo e método de autenticação (proposta, alinhada ao REQ-NUC-007) [VALIDAR jurídico]. IP e dispositivo são do colaborador logado; o anonimato da DEC-029 vale só para a Ouvidoria.
  - Ato registrado não é desfeito pelo colaborador nem editado ou apagado pelo RH (proposta, coerente com REQ-NUC-005).
  - **Recusa** ("não concordo" com motivo obrigatório, item vai à fila do RH como recusado): proposta inteira [VALIDAR RH]; efeito jurídico [VALIDAR jurídico]. O motivo só o RH vê e nunca vai em notificação (REQ-SOL-007).
- **CA1** o REQ-PON-004 pede ciência de um espelho fictício pelo mesmo contrato e recebe situação e evidência, sem fluxo paralelo · **CA2** cada ato mostra hash, data/hora, IP, dispositivo e método · **CA3** colaborador não assina nem dá ciência em item de outra pessoa trocando o ID na URL ou na API (teste negativo) · **CA4** o RH não altera nem apaga um ato registrado · **CA5** se a recusa for aprovada, recusa sem motivo não é aceita.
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
  - Prazo por tipo, assinar depois do vencimento (proposta: pode, marcado "fora do prazo"), frequência e teto de lembretes [VALIDAR RH].
  - Aviso ao gestor com os pendentes da equipe [VALIDAR RH]; pendências de documento nos lembretes antes do corte do REQ-SOL-003 [VALIDAR RH].
  - Notificações no app, e-mail e WhatsApp só com aviso e link (REQ-SOL-007). Nunca levam valor, salário, desconto, período de férias, horários ou motivo de recusa. Citar o tipo ("holerite") no texto [VALIDAR RH]. Custo do lote mensal [VALIDAR custo].
- **CA1** o RH vê numa tela quantos e quais faltam no holerite de uma competência fictícia, com filtro por obra · **CA2** abrir o documento muda o item para "visualizado" · **CA3** cobrança em massa só alcança pendentes · **CA4** o item mostra o histórico de cobranças (quando, canal, quem) e o lembrete para quando o item é respondido ou cancelado · **CA5** nenhuma notificação de teste contém valor, salário, data de férias ou horário (teste automatizado) e o link exige login.
- Fonte: briefing dor 2 e métricas; REQ-SOL-003/007; design-system.md.

### REQ-DOC-007 · Assinar pelo celular — P1
- **Problema:** público de fábrica e obra, Android básico e 3G.
- **Como funciona:** a pendência aparece em Início e Pendências do app (barra inferior); o colaborador toca, vê o PDF dentro do app e confirma. Depois o documento fica consultável por ele (navegação no REQ-APP, Parte 3).
- **Regras:** da notificação ao ato em até 3 toques (meta de produto, a mesma do RISK-014) · PDF legível em tela pequena com zoom, sem app externo (proposta) · botões grandes (`.btn lg`) · colaborador sem celular ou com dificuldade de leitura: aparelho na obra, papel digitalizado registrado como "assinado em papel" ou outro caminho [VALIDAR RH]; validade do papel digitalizado [VALIDAR jurídico].
- **CA1** em Android básico com 3G simulado, um holerite fictício é aberto e assinado em até 3 toques a partir da notificação · **CA2** o documento assinado fica consultável pelo colaborador com a data do ato · **CA3** colaborador não vê documento de outra pessoa (teste negativo, REQ-DOC-008).
- Fonte: RNF-01; briefing ("celular primeiro"); design-system.md; DEC-027.

### REQ-DOC-008 · Acesso, auditoria e comprovante — P0
| Papel | Vê |
|---|---|
| RH | Todos os documentos das empresas no escopo |
| Gestor | Situação das pendências da própria equipe (tipo, competência, situação); conteúdo só dos tipos liberados [VALIDAR RH]; holerite não (proposta; Parte 1: financeiro restrito) [VALIDAR RH] |
| Colaborador | Só os próprios documentos |
| Contador | Só o que importou pela Central, das empresas liberadas; ver assinaturas [VALIDAR contabilidade] |
| Administrador da conta | Configurações; conteúdo de documento sensível não (proposta) [VALIDAR RH] |
- **Regras:** escopo do gestor igual ao REQ-NUC-006 · abertura de documento sensível por quem não é o titular gera auditoria (REQ-NUC-007); abertura pelo titular gera "visualizado" · arquivos criptografados em repouso (RNF-02) e isolados por tenant (RNF-04; DEC-025) · **comprovante:** o RH baixa o PDF original + folha de evidência (dados do REQ-DOC-004), por item ou em massa por envio, pessoa ou período (proposta); conteúdo mínimo [VALIDAR jurídico]; toda exportação é auditada · colaborador baixa o próprio comprovante (proposta, REQ-NUC-008) [VALIDAR RH] · mudança de permissão ou RLS segue a trilha E (CLAUDE.md §6; DEC-031).
- **CA1** o RH responde "quem viu o holerite da competência X da pessoa fictícia Y" · **CA2** colaborador A não abre documento de B trocando o ID na URL ou na API (teste negativo) · **CA3** gestor vê pendências da equipe e não de pessoa fora dela, nem pela URL, e não abre PDF de holerite (testes negativos) · **CA4** contador não vê documentos de empresa não liberada (teste negativo) · **CA5** o RH exporta numa operação os holerites assinados de uma competência fictícia com evidência, e a exportação aparece na auditoria; gestor não exporta (teste negativo).
- Fonte: papéis da Parte 1; REQ-NUC-006/007/008; RNF-02/04; DEC-025; DEC-031.

### REQ-DOC-009 · Desligamento e retenção — P1
- **Regras:** o REQ-NUC-006 tira o acesso do colaborador na data do desligamento (ex-colaborador é v2). Itens pendentes nessa data e documentos do fim do vínculo (ex.: último holerite, último espelho de ponto): cancelar, colher por outro meio ou manter acesso restrito até responder [VALIDAR RH]. A última opção conflita com o REQ-NUC-006 (ver Observações para a Parte 1) · retenção por tipo conforme REQ-NUC-008 [VALIDAR jurídico]; nada é apagado pela interface antes do prazo (proposta).
- **CA1** no dia do desligamento, os pendentes da pessoa seguem a regra definida e aparecem na lista do RH · **CA2** documento assinado de desligado segue consultável pelo RH.
- Fonte: REQ-NUC-006/008; CLAUDE.md §3.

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
→ Gestor confere a equipe e lança ocorrências (solicitação "Ajuste de jornada/ocorrência")
→ RH analisa → [ajuste aprovado tratado no iPonto e reimportado?  VALIDAR]
→ RH libera o espelho → colaborador dá ciência (motor REQ-DOC-004)   [contesta?  VALIDAR]
→ Corte (REQ-SOL-003) → RH fecha a competência → ocorrências no pacote do mês (REQ-SOL-006)
```
A ordem entre "gestor lança ocorrências" e "colaborador dá ciência" não está nas fontes [VALIDAR RH].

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
- **Regras:** registro sem pessoa vai para **"não vinculados"** e nunca cria pessoa (proposta) · PJ fora do ponto (proposta, coerente com REQ-NUC-004); PJ que registra no iPonto [VALIDAR RH] · obra do dia vem do local principal e das alocações temporárias (REQ-NUC-002); local da marcação no arquivo [VALIDAR fornecedor iPonto] · desligado no meio da competência: registros até a data do desligamento entram (proposta) [VALIDAR RH].
- **CA1** registro com CPF fictício sem cadastro aparece em "não vinculados" e nenhuma pessoa é criada · **CA2** colaborador alocado na "Obra Fictícia Rio Verde" de 05 a 20/10 aparece no filtro dessa obra só nesses dias · **CA3** relatórios de ponto filtram por empresa e obra.
- Fonte: REQ-NUC-001/002/004; DEC-017.

### REQ-PON-003 · Espelho por competência e versões — P1
- **Problema:** o cartão de ponto é impresso e passa pelo gestor; nem sempre volta (briefing dor 2).
- **Como funciona:** cada colaborador CLT tem, por competência, um espelho com o que veio do iPonto. Visões: RH ("Ponto e ocorrências"), gestor ("Ponto da equipe", só a equipe pelo REQ-NUC-006) e colaborador ("cartão de ponto", só o próprio). Reimportar a mesma empresa e competência cria nova versão; a anterior fica "substituída" com o arquivo original (proposta, REQ-NUC-005; REQ-SOL-002).
- **Regras:** o que aparece (PDF do iPonto, tela montada dos arquivos ou ambos) [VALIDAR RH] [VALIDAR fornecedor iPonto]; proposta: o documento que recebe ciência é o PDF oficial do iPonto · a Lida não calcula totais; se aparecerem, vêm prontos do iPonto e com a indicação "fonte: iPonto" · competência = período de apuração (mês civil ou outro) [VALIDAR contabilidade] · diferença entre versões só para arquivo estruturado; PDF mostra só a troca de versão (proposta).
- **CA1** o espelho mostra competência, empresa, data da importação, versão e origem · **CA2** reimportação cria a versão 2 e a 1 segue consultável pelo RH · **CA3** colaborador só vê o próprio; trocar o ID na URL retorna "sem permissão" (teste negativo) · **CA4** gestor vê equipe e obra sob sua responsabilidade; fora do escopo não abre, nem pela URL (teste negativo) · **CA5** contador não abre espelho individual pela tela de ponto (teste negativo) [VALIDAR contabilidade].
- Fonte: DEC-017; integracoes.md; design-system.md (menus); REQ-NUC-006.

### REQ-PON-004 · Conferência e ciência do colaborador — P1
- **Problema:** o cartão de ponto é impresso, assinado e cobrado à mão.
- **Como funciona:** depois da importação (e, conforme a ordem a validar, das ocorrências), o RH libera o espelho para ciência. O colaborador recebe a pendência e registra ciência pelo **motor do REQ-DOC-004** (tipo "cartão/espelho de ponto", modo ciência, REQ-DOC-001). Lembretes, cobrança e notificações seguem o REQ-DOC-006; colaborador sem acesso, o REQ-DOC-007; desligado, o REQ-DOC-009. Aqui ficam só as regras do ponto.
- **Regras:** a ciência fica presa à versão; espelho substituído pede nova ciência (proposta), de todos ou só de quem teve o espelho alterado [VALIDAR RH] · contestação ("não concordo" com motivo) e quem trata, gestor ou RH [VALIDAR RH]; se a discordância impede ou acompanha a ciência [VALIDAR jurídico] · ciência eletrônica no lugar da assinatura em papel do cartão de ponto [VALIDAR jurídico]; até a resposta, o RH pode manter o papel em paralelo · prazo da ciência [VALIDAR RH].
- **CA1** colaborador fictício recebe "Cartão de ponto 10/2026", abre e dá ciência; o RH vê data/hora e versão · **CA2** espelho substituído após a ciência volta a "aguardando ciência" e a ciência anterior fica no histórico · **CA3** colaborador não dá ciência em espelho de outra pessoa pela rota (teste negativo) · **CA4** a notificação não traz horários, faltas nem dado do espelho.
- Fonte: integracoes.md; DEC-017; briefing dor 2; REQ-DOC-004.

### REQ-PON-005 · Ocorrências e ajustes de jornada — P1
- **Problema:** faltas, atrasos e ajustes chegam por WhatsApp e planilha, perto do fechamento (briefing dores 1 e 3).
- **Como funciona:** ocorrência = solicitação do tipo **"Ajuste de jornada/ocorrência"** (REQ-SOL-001), com ciclo, versões, prazos, aprovação e fila dos REQ-SOL-002 a 005. O gestor abre a partir do espelho, com pessoa, competência e dia preenchidos.
- **Tipos:** não definidos nas fontes [VALIDAR RH]; configuráveis pelo RH (proposta). Exemplos para a conversa, **não regra**: falta, atraso, saída antecipada, esquecimento de marcação, folga/compensação.
- **Campos (propostos) [VALIDAR RH]:** vinculo_id*, competencia*, datas*, tipo*, motivo*, horario_informado (se o tipo pedir), anexo, solicitante*, estado* (REQ-SOL-002).
- **Regras:**
  - Abre o gestor do vínculo ou o responsável pela obra da alocação ativa no dia (REQ-SOL-001; REQ-NUC-006). Colaborador pedir ajuste ou RH lançar direto [VALIDAR RH].
  - A Lida não altera marcação nem calcula horas ou valores. Ajuste aprovado: o RH trata no iPonto e reimporta (REQ-PON-003), **ou** a ocorrência segue só como informação à contabilidade [VALIDAR RH]. É a decisão de maior impacto no desenho.
  - **Atestado como anexo** (até o módulo de afastamentos da v1.1): se entra [VALIDAR RH]. Se entrar, é **dado de saúde**: criptografado, sem acesso do gestor depois do envio, abertura auditada (RNF-02; REQ-NUC-007), e **exige revisão do `seguranca-lgpd` antes da construção**.
- **CA1** gestor abre ocorrência a partir do espelho com os campos preenchidos e ela aparece na fila do RH (REQ-SOL-005) · **CA2** gestor não abre ocorrência para pessoa fora da equipe, nem montando a requisição na mão (teste negativo) · **CA3** ocorrência aprovada não se edita; a mudança cria versão 2 com motivo e notifica o RH · **CA4** a marcação exibida é sempre a importada.
- Fonte: REQ-SOL-001 a 005; integracoes.md ("gestor lança ocorrências antes do corte"); DEC-017.

### REQ-PON-006 · Corte e fechamento da competência — P1
- **Como funciona:** o dia de corte é **o mesmo do REQ-SOL-003**, por empresa (valor depende da Q-011). Antes do corte, a Lida lembra gestores e RH das pendências do ponto; depois, o RH fecha a competência de ponto da empresa.
- **Regras:** ocorrência aberta depois do corte vai para a competência seguinte, salvo exceção do RH; abaixo da antecedência entra "fora do prazo" e conta no indicador do gestor (REQ-SOL-003) · corte próprio para o ponto [VALIDAR contabilidade]; se houver, afeta a Parte 1 (ver Observações) · antecedência dos lembretes [VALIDAR RH] · fechar com pendências (não vinculados, ocorrências em análise, ciências pendentes): lista e exige justificativa (proposta) [VALIDAR RH] · competência fechada não aceita importação nem ocorrência; reabrir só o RH, com motivo e auditoria (proposta) [VALIDAR RH].
- **CA1** com corte fictício no dia 25, ocorrência aberta no dia 26 cai na competência seguinte · **CA2** fechar com pendência mostra a lista por tipo e exige justificativa, que fica no histórico · **CA3** competência fechada recusa importação e ocorrência; gestor não reabre, nem pela API (teste negativo).
- Fonte: REQ-SOL-003; integracoes.md; briefing dor 1.

### REQ-PON-007 · Painel de pendências do ponto — P1
- **Problema:** as pendências da folha ficam em planilha (briefing dor 1; "maior impacto: centralizar pendências").
- **Como funciona:** por empresa e competência, o RH vê: importações feitas e faltando, não vinculados, ocorrências por estado, ciências pendentes e contestadas, gestores com pendência e fora do prazo, dias até o corte. O gestor vê o mesmo recorte só da equipe. Filtros por empresa, obra, gestor e competência; ação em massa "lembrar pendentes" (proposta).
- **CA1** o RH responde numa tela "quem ainda não deu ciência no ponto de 10/2026 na Obra Fictícia Rio Verde" · **CA2** gestor vê só a equipe; filtro de outra obra não retorna dados (teste negativo) · **CA3** as ocorrências fora do prazo por gestor batem com o CA2 do REQ-SOL-003.
- Fonte: briefing (dor 1, métricas); REQ-SOL-003/005.

### REQ-PON-008 · Ocorrências no pacote do mês — P1
- **Como funciona:** ao fechar a competência, as ocorrências aprovadas entram no **pacote do mês** da empresa (REQ-SOL-006), com as demais solicitações e, se a contabilidade pedir, os arquivos ou espelhos do iPonto.
- **Regras:** a Lida envia fatos, não valores calculados (CLAUDE.md §3) · enquanto o leiaute do Domínio não for confirmado, planilha padronizada ou PDF (integracoes.md); colunas e anexos [VALIDAR contabilidade] · evitar envio em dobro se a contabilidade já recebe o ponto direto [VALIDAR contabilidade] · devolução da contabilidade gera pendência para o RH (REQ-SOL-006).
- **CA1** o pacote de 10/2026 da empresa fictícia lista todas as ocorrências aprovadas da competência e nenhuma de outra empresa · **CA2** contador só vê pacotes das empresas liberadas (teste negativo) · **CA3** o pacote não tem valor monetário nem total de horas calculado pela Lida.
- Fonte: REQ-SOL-006; integracoes.md (Domínio); DEC-012.

### REQ-PON-009 · Permissões, auditoria e LGPD do ponto — P0
| Ação | RH | Gestor | Colaborador | Contador | Administrador |
|---|---|---|---|---|---|
| Importar / reimportar | Sim (empresas no escopo) | Não | Não | Não | Não (proposta) |
| Ver espelho | Todos do escopo | Só equipe/obra | Só o próprio | Só via pacote [VALIDAR contabilidade] | Não (proposta) |
| Lançar ocorrência | [VALIDAR RH] | Sim, só a equipe | [VALIDAR RH] | Não | Não |
| Dar ciência | Não | Não | Só o próprio | Não | Não |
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
1. **REQ-SOL-001, linha "Aviso/comunicado formal — RH — Parte 2":** ajustar. Na v1, a Parte 2 cobre só documento individual com assinatura/ciência (ex.: aviso de férias, REQ-DOC); comunicado em massa com confirmação de leitura é v1.1 (CLAUDE.md §3; DEC-014).
2. **REQ-NUC-006, "desligado perde o acesso na data do desligamento":** conflita com a coleta do último espelho e de documentos pendentes (REQ-DOC-009; Q-024). Se o RH escolher acesso restrito temporário, a regra do REQ-NUC-006 muda.
3. **REQ-SOL-003, dia de corte por empresa:** o ponto reaproveita esse corte. Se a Q-034 indicar corte ou período próprio para o ponto, o REQ-SOL-003 precisa aceitar corte por tipo de solicitação.
4. **REQ-SOL-001, "Ajuste de jornada/ocorrência — Gestor":** os campos estão no REQ-PON-005. Se a Q-028 liberar colaborador ou RH, ajustar a coluna "Quem abre".
