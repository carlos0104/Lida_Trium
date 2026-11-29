# Checklist estrutural (trilha E) — ADR-002

Modelo: `docs/controle/checklist-estrutural.md` (DEC-031). Esta é a **etapa de desenho**: não há código, migration nem deploy. As seções "Dev preenche" e "Revisor confere" do modelo se aplicam a cada OT da Entrega 1 que implementar este ADR, cada uma com seu próprio checklist.

- Entrega / OT: Entrega 1 (DEC-028: empresas, obras, pessoas e login), antes da primeira OT · Commit: — (ADR ainda não commitado) · Data: 28/11/2026
- Documento: `docs/arquitetura/adr/ADR-002-estrutura-auth-rls.md`

## Desenho conferido (Maestro)
- [x] O que muda e por quê: define a estrutura do código, a autenticação (RH/gestor/admin com senha + TOTP; colaborador com CPF + código de uso único) e o padrão de RLS da Lida, herdando o CRM Trium (HEAD e16236f) com divergências justificadas.
- [x] Tabelas, papéis e permissões afetados: papéis `lida_dono`, `lida_app`, `lida_auth` (NOLOGIN); tabelas da base `sis_*` (usuários, credenciais, membros, organizações, sessões, códigos, limites, auditoria) e padrão para `rh_*`; nenhuma tabela criada nesta etapa.
- [x] Migration reversível: o ADR exige caminho de volta no cabeçalho e o teste 19 (ida → volta → ida em `lida_test`); migration sem volta automática exige `pg_dump` antes.
- [x] Toda tabela nova tem coluna de tenant + política RLS (ENABLE + FORCE, `isolamento_organizacao`, FK composta); exceção única com `USING (true)`: `sis_limites_requisicao` (chaves HMAC, sem dado pessoal).
- [x] Nenhum segredo, `.env` ou dado real nos documentos: conferido; exemplos fictícios; quatro chaves só em variável de ambiente (R4).
- [x] Rodou só local: a prova do DBA rodou em `lida_test` (localhost:5434), numa transação com ROLLBACK, e a contagem final confirma que não sobrou nada (seção "Evidência" do parecer do DBA). Nenhum acesso à VPS nem a produção.

## Revisões da trilha E
- [x] `arquiteto`: rascunho + incorporação das ressalvas (R7 decidido: identidade única por pessoa; com filiação em outro tenant, só o titular troca a credencial).
- [x] `dba`: **APROVADO COM RESSALVAS** (11), provadas no Postgres local (B0–B23). Bloqueantes incorporadas ao corpo do ADR.
- [x] `seguranca-lgpd`: **APROVADO COM RESSALVAS** (22; 13 bloqueiam a Entrega 1, todas incorporadas ao corpo; as demais estão em "Pendências antes de dado real" com responsável).
- [x] Testes obrigatórios definidos: **19** (seção 4 do ADR), que viram o "Revisor confere" de cada OT. **Nenhum foi executado ainda**: não há código.

## Condições que esta aprovação cria
- [ ] Primeira OT da Entrega 1, antes de qualquer migration: `lida_dono` sem superusuário, `lida_auth` NOLOGIN, `listen_addresses = localhost`, `db-check` ampliado (Consequências do ADR). Hoje o `lida` local é superusuário e passa por cima do FORCE (prova B0–B2).
- [x] Linha nova no ADR-001 (Consequências) registrada pelo Maestro em 29/11/2026.
- [x] Riscos do parecer de segurança numerados em `docs/controle/riscos.md` (RISK-029 a RISK-036).
- [ ] Código de ativação entregue pelo RH para quem não tem e-mail, desenhado na trilha E e implementado **antes do piloto** (DEC-035); depende da Q-043.
- [ ] Nenhum dado real antes de fechar a tabela "Pendências antes de dado real" (DEC-028).

## Decisões do Carlos para fechar o desenho (Pontos em aberto do ADR)
Precisam de resposta **antes da primeira migration**: P1 (nome da coluna de tenant), P2 (prefixos), P3 (canal do código na v1), P5 (sessões). Os demais (P4, P6–P17) podem vir até antes de dado real ou do segundo tenant, como indicado no ADR.

## Aprovação
- [x] **Carlos aprova** · data: 29/11/2026 (DEC-034) · observações:
  - P1 `organizacao_id`, P2 `sis_`/`rh_` e P5 (30 dias / 8 h, absolutas): aprovados como recomendado.
  - P3 aprovado com condição: e-mail só durante o desenvolvimento. Antes do piloto, a v1 precisa de um caminho sem custo para quem não tem e-mail, com código de ativação gerado pelo RH e entregue em mãos. Isso revisa o REQ-NUC-006 (DEC-035).
  - P4 fica como pergunta bloqueante para a Aminadabe (Q-043).
  - `tenant_id` foi trocado por `organizacao_id` no CLAUDE.md, nos subagentes e no checklist modelo.
