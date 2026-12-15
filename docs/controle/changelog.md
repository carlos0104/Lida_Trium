# Changelog

## 2026-12-14
- **Merge da `noite-2026-12-08` na `main` (`73e7afc`)**, autorizado pelo fundador (DEC-068): OT-002, 004, 005, 005b, 005c e 005d. Sem conflito; suíte 110 de 110 na `main` mesclada (`qa/2026-12-14-merge-main-testes.txt`). Relatório e passo a passo do `lida_dev`: `docs/controle/relatorio-noite-2026-12-14.md`. Nada foi rodado no `lida_dev`.
- Registro (Maestro), por ordem escrita do fundador: DEC-068. Confirmada a DEC-057 (ADR-002 rev. 1), aprovados os checklists E-OT-002, 003, 004 e 005, e autorizado o merge da `noite-2026-12-08` na `main`. Governança: **LIBERADO PARA O FUNDADOR** (sem bloqueio). Pareceres da `seguranca-lgpd` aceitos como arquivos próprios.
- Revisor: extratos da `seguranca-lgpd` refeitos em `b6d6daa` **CONFIRMADOS** pela conferência literal contra os relatórios (R2, M1 e as erratas presentes; nenhuma linha que não seja literal). O veredito da OT-005c/d passa a **LIBERADO**, e o merge da branch inteira fica tecnicamente liberado. Falta só o que não é de agente: o Carlos aprovar E-OT-002 a 005 e confirmar a DEC-057, e o fundador aprovar o merge.
- OT-005c/d (Revisor, 3ª passada, diff `03179c4..8f3124b`): **DEVOLVIDO, só documentação**. Os pareceres extraídos da `seguranca-lgpd` omitem R2 (OT-004) e M1 (OT-005); erratas do Revisor acrescentadas aos relatórios da OT-005 e da 005b. Código, `db:check` (N4) e checklists conferem. B8 é a máquina carregada (110 de 110 duas vezes com CPU em 20-26%) e não bloqueia. Merge com a `main` limpo (`merge-tree`). Merge da branch liberado tecnicamente depois da correção dos pareceres. Relatório: `docs/controle/qa/2026-12-14-OT-005cd-revisor.md`.
- OT-005d (Dev), N4 do Revisor, a pedido do Carlos: o `db:check` passa a exigir RLS ligada e forçada em `sis_fila_email`, com teste que desliga e confere a recusa. Sem mudança em `src/` nem em migração. `npm test` com 110 de 110 na porta 5499. Sem merge.
- OT-005c (Dev), fechamento das ressalvas da governança: aviso no `down.sql` da 005b (N1: a volta reabre o M2) e checklists E-OT-002, E-OT-004 e E-OT-005 atualizados. Sem mudança de lógica nem de teste. Nenhuma aprovação do Carlos marcada. Sem merge.
- Governança: parecer pré-merge da branch `noite-2026-12-08` (COM RESSALVAS). `estado.md` atualizado (estava em 10/12) e propostos RISK-043 e RISK-044 (Pendência 10 / N3 e M3 / B2). Nada publicado nem mergeado.
- OT-005b (Revisor, 2ª passada, só o diff `f574b18..7acdd3e`, com `seguranca-lgpd`): **LIBERADO**. A DEC-064 vale só para a própria conta e o M2 está corrigido no telefone; nenhuma asserção foi enfraquecida. `npm test` deu 108 de 108 na porta 5499. Merge da branch tecnicamente liberado pelo Revisor; falta a aprovação do checklist pelo Carlos. Achado N1: a volta reabre o M2, pede aviso no `down.sql`. Relatório: `docs/controle/qa/2026-12-14-OT-005b-revisor.md`.
- OT-005b (Dev) na branch `noite-2026-12-08`: migração `20261214000001_ot005b`. DEC-064 implementada (a própria pessoa pode repetir o contato). M2 do Revisor: o telefone antigo não é mais guardado, os itens já gravados na fila são apagados e a auditoria registra o aviso não enviado, sem o número. `npm test` com 105 de 105 na porta 5499. Falta a nova passagem do Revisor e a aprovação do Carlos. Sem merge.
- OT-005 (Revisor, Opus, com `seguranca-lgpd`): **LIBERADO com ressalvas**. Os 8 critérios foram atendidos com teste e nenhum teste foi enfraquecido. Testes novos em `apps/lida-api/test/revisor-ot005.test.ts` (contornos, concorrência da trava de contato, volta só da OT-005 com dados na fila); `npm test` deu 101 de 101 na porta 5499, com P2028 intermitente por CPU saturada (B8). Achado médio M2 (LGPD, telefone retido na fila), a corrigir junto com a DEC-064; M3 (alias de e-mail) vai para a R7. Merge da branch na `main` só depois da DEC-064 revisada e do checklist aprovado pelo Carlos. Relatório: `docs/controle/qa/2026-12-10-OT-005-revisor.md`.

## 2026-12-10
- Fundador: DEC-064 a DEC-067 (contato da própria pessoa, exportação dos próprios dados, recontratado sem e-mail e npm audit). Registrados RISK-042 e a Q-055 (jurídico). A DEC-064 ainda **não está implementada**.
- OT-005 (Dev) na branch `noite-2026-12-08`: migração `20261210000001_ot005` (conta do portal ligada à pessoa; contato de colaborador diferente do de usuário do portal, com aviso ao contato antigo; ninguém altera o próprio cadastro; CPF não muda pela aplicação), gestor só do escopo do RH, desligamento bloqueando no próprio dia e pré-admissão fora do alcance do colaborador. `npm test` com 91 de 91 em cluster temporário. `npm audit` avaliado, nada alterado nas versões. Falta REVISOR com `seguranca-lgpd` e aprovação do Carlos. Sem merge.
- Fundador decidiu sobre o relatório da noite de 08/12: DEC-058 a DEC-063. Registrados RISK-039 a 041 e a pergunta Q-054 (Aminadabe). Aberta a OT-005 (correções da Entrega 1 e avaliação do npm audit), trilha E, na branch `noite-2026-12-08`. Sem merge.

## 2026-12-08
- Relatório da noite em `docs/controle/relatorio-noite-2026-12-08.md`: OT-002 mergeada na branch, Entrega 1 parcial (68 testes), PDF de exemplo e documentação na main.
- OT-004 (Entrega 1) na branch `noite-2026-12-08`: `apps/lida-api` com três migrações, login do portal e do colaborador, cadastros do núcleo, salário com segunda trava, auditoria e exportação; `npm test` com 68 de 68 em cluster temporário. Web não feita. Sem revisão do Revisor nem aprovação do Carlos. Pendências na OT e em `checklists/E-OT-004.md`.
- OT-002: revisão do REVISOR (Opus) **LIBERADO** para a aprovação do Carlos. Critérios 1 a 5 refeitos em cluster temporário na 5499, sem achado bloqueante. Observações O1 e O2 em `docs/controle/qa/2026-12-08-OT-002-revisor.md`. Sem merge.
- OT-002 (ajuste): provado que o `lida_dono` não transfere função ao `lida_auth` sem filiação; passo do administrador `npm run db:donos-auth` (lista fixa, ainda vazia) e `db:check` conferindo funções `SECURITY DEFINER` e `pg_db_role_setting` (S2, a confirmar pelo Carlos). S4 fica para a Entrega 1; S5 pendente. Sem merge.
- Noite 08/12: ADR-002 rev. 1 v2 aprovada provisoriamente na branch `noite-2026-12-08` (DEC-057); D3 completado; checklist em `docs/controle/checklists/E-OT-003.md`.
- OT-003: revisão 1 do ADR-002 na versão 2 (`docs/arquitetura/adr/ADR-002-rev1-pin-salario-escopo.md`), com os pareceres do DBA e da seguranca-lgpd sobre a versão 1 incorporados. A versão 2 não foi revisada e não tem checklist estrutural. Aguarda P-R1 a P-R9.
- Fundador aprovou as recomendações: DEC-048 a DEC-056 (N1 a N19, PIN, aparelho, papel e QR Code, E3a/E3b, selo, PDF de exemplo). PRDs e backlog atualizados. Revisão do ADR-002 aberta (trilha E).
- Perguntas pendentes separadas por destinatário em `docs/produto/perguntas-pendentes/` (Aminadabe, contabilidade, iPonto, clínica, jurídico, cliente), com as novas Q-047 a Q-052. Nenhuma foi enviada.
- Classificação de N1 a N19 em `docs/produto/classificacao-N1-N19.md`, aguardando o fundador. Backlog sem alteração.
- PRD Parte 2 atualizado com o Briefing de RH 02 e a assinatura (DEC-036 a 047), com o REQ-DOC-010 novo. Parecer da `seguranca-lgpd`: aprovado com ressalvas (A1, A2, A3, A7 e A8 travam a aprovação), em `docs/controle/qa/2026-12-08-PRD-P2-seguranca-lgpd.md`.
- Decisões da assinatura registradas (DEC-036 a DEC-046) e PRD Parte 1 revisado com Q-010 a Q-015 (DEC-047). Novas perguntas Q-044 a Q-046. O ADR-002 precisa de revisão pela trilha E (PIN, salário na segunda trava, escopo do gestor); não foi editado.
- Roteiro de continuidade consolidado em `docs/produto/roteiro-continuidade-2026-12-08.md`: retornos da Aminadabe, decisões do fundador sobre assinatura ainda não registradas (para DEC-036 em diante), N1–N19, perguntas pendentes e ordem de trabalho.

## 2026-12-07
- Respostas do Briefing de RH 02 recebidas (Aminadabe): texto original em `docs/produto/briefing-rh-02-original.md` e análise com impacto no PRD em `docs/produto/briefing-rh-02-respostas.md` (Q-010 a Q-015 resolvidas; Q-016 a Q-034 parcialmente; 19 pedidos novos N1 a N19 para classificar).

## 2026-12-01
- OT-002 implementada na branch `ot-002-db-check-filiacao-e-trava-pgdata`, sem merge e ainda sem revisão do REVISOR: `db:check` conferindo filiações e `REPLICATION`; `db.mjs` com `NOREPLICATION`, revogação das filiações na subida e trava de `LIDA_PGDATA` por identidade da pasta. Checklist em `docs/controle/checklists/E-OT-002.md`. S2, S4 e S5 seguem propostos.
- OT-001 mergeada na `main` (governança liberou em 01/12, depois do parecer da segurança e da aprovação do Carlos). Aprovação do fundador ainda pendente para encerrar a OT. OT-002 enviada ao DEV.
- OT-001: parecer da `seguranca-lgpd` salvo em `docs/controle/qa/2026-12-01-OT-001-seguranca-lgpd.md` (aprovado com ressalvas S1 a S8; S1, S2, S4 e S5 são pré-requisito antes das primeiras tabelas). Saída do banco do Carlos anexada em `docs/controle/qa/2026-12-01-OT-001-banco-carlos.txt`.
- OT-002 ajustada pelo parecer: A2 inclui `NOREPLICATION` no `db.mjs` (S1) e A1 passa a recusar nomes com ponto ou espaço no final e a não apagar `postmaster.pid` com `LIDA_PGDATA` definida (S3). S2, S4 e S5 ficam propostos, aguardando o Carlos.
- OT-001: Carlos aplicou no `.pgdata` dele (A3 resolvido), relatou `db:check` e `db:prova-rls` OK e aprovou o checklist estrutural em 01/12. A saída não foi anexada. A governança conferiu com ressalvas e barrou o merge até fechar o parecer da `seguranca-lgpd` e o registro da saída. A1 e A2 seguem na OT-002, que só vai ao DEV depois do merge.
- OT-001 revisada pelo REVISOR (Sonnet 5.5, aceito pelo Carlos só para esta OT): aprovada com ressalvas A1, A2 e A3. Relatório em `docs/controle/qa/2026-11-29-OT-001.md`. Sem merge até o Carlos aplicar no `.pgdata` dele e aprovar o checklist.
- OT-002 aberta (trilha E): A2 (`db:check` conferir filiação de papéis e REPLICATION) e A1 (trava de `LIDA_PGDATA` por identidade da pasta). A2 é pré-requisito antes das primeiras tabelas.

## 2026-11-29
- OT-001 implementada na branch `ot-001-dono-sem-superusuario`, ainda sem revisão do REVISOR e sem merge: `db.mjs`, `db-check.mjs`, `.env.example` e o novo `npm run db:prova-rls`. Quem já tem `.env` precisa acrescentar `DONO_DB_PASSWORD` e trocar `OWNER_DATABASE_URL` para `lida_dono`, e reiniciar o `npm run db`.
- OT-001 aberta (trilha E): `lida_dono` sem superusuário, `lida_auth` NOLOGIN, `listen_addresses = localhost` e `db-check` ampliado. Enviada ao terminal DEV.
- CLAUDE.md §2 atualizado: PRD Parte 1 aprovado, decisões até a DEC-035, ADR-001 e ADR-002 aceitos.
- DEC-034: ADR-002 aceito pelo Carlos, com o checklist estrutural. Decisões: P1 `organizacao_id`, P2 `sis_`/`rh_`, P5 sessões de 30 dias / 8 h absolutas.
- DEC-035: REQ-NUC-006 revisado. O código por e-mail fica só para o desenvolvimento; antes do piloto entra o código de ativação gerado pelo RH e entregue em mãos. Nova pergunta bloqueante Q-043 (quantos não têm e-mail).
- `tenant_id` → `organizacao_id` no CLAUDE.md, nos subagentes `arquiteto`, `dba` e `seguranca-lgpd` e no checklist estrutural.
- ADR-001 ganhou um adendo: o `lida` local administra só o cluster; migração, seed e testes usam `lida_dono`.
- Riscos RISK-019 a RISK-036 registrados (PRD Parte 2 e parecer de segurança do ADR-002).

## 2026-11-28
- DEC-033: PRD v1 Parte 1 aprovado pelo fundador.
- ADR-002 (estrutura do código, autenticação e RLS) proposto na trilha E: arquiteto → dba (aprovado com ressalvas, prova B0–B23 em `lida_test` com ROLLBACK) → seguranca-lgpd (aprovado com ressalvas) → ressalvas bloqueantes incorporadas. Checklist da etapa de desenho em `docs/controle/checklists/E-ADR-002.md`, aguardando o Carlos.
- PRD v1 Parte 2 escrito (`docs/produto/prd-v1-parte2.md`), aguardando aprovação: REQ-DOC-001 a 009 e REQ-PON-001 a 009, RNF-05 a 07, perguntas Q-016 a Q-042 (8 bloqueantes ★), riscos RISK-019 a RISK-028 e observações para a Parte 1. Rascunhos do `negocio-rh` e do `negocio-dp`, consolidados pelo `produto`.
- PRE-09 concluído: banco local da Lida rodando no Windows do Carlos (PostgreSQL 17.10, `lida_app` sem superusuário e sujeito à RLS).
- ADR-001: banco local com `embedded-postgres` 17.10 na porta 5434 (`npm run db` ou `banco.cmd`), bancos `lida_dev`/`lida_test`, papéis `lida` e `lida_app`.
- DEC-032: desenvolvimento 100% local até a homologação; acesso à VPS/Coolify adiado.
- DEC-031: projeto só com o Carlos e agentes Claude (sem Rafael, sem Codex). Revisão humana da trilha E passa a ser do Carlos com `docs/controle/checklist-estrutural.md`; Revisor roda com Opus. Novos riscos RISK-007 (revisado) e RISK-018.
- CLAUDE.md explica a diferença entre terminais do Maestri e subagentes.
- Repositório criado com a estrutura da TRIUM TECH LAB: `CLAUDE.md`, 11 subagentes, 4 responsabilidades do Maestri, organograma dos 31 papéis, documentos de produto e de controle. Sem código de aplicação.
