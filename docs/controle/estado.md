# Estado do projeto — 14/12/2026

**Resumo:** a Lida está desenhada e prototipada e a **Entrega 1 (núcleo) já tem API e testes** na branch `noite-2026-12-08` (sem tela, sem merge na `main`, sem uso em produção). **Merge na `main` feito em 14/12/2026 (`73e7afc`, suíte 110 de 110).** OT-005 a 005d **liberadas pelo Revisor** (110 de 110 na porta 5499) e pela governança; o fundador aprovou os checklists E-OT-002 a 005 e a DEC-057 (DEC-068) e autorizou o merge da branch (OT-002 + 004 + 005 + 005b + 005c + 005d). Fase 3 (PRD) em andamento.

| Fase | Situação | Evidência |
|---|---|---|
| 0 Briefing | Concluída | Briefing e retorno do RH (`docs/produto/briefing-rh-peniel.md`) |
| 1 Pesquisa | Aprovada; falta a Caju na matriz (D-210) | Benchmarks GPSvc/SmartVC (projeto Claude) |
| 2 Estratégia | Aprovada, com MVP revisado | DEC-014 |
| 3 PRD | **Parte 1 aprovada (DEC-033)**; Parte 2 revisada em 08/12, aguardando aprovação (5 ressalvas de segurança travam); Partes 3 e 4 não escritas | `docs/produto/prd-v1-parte1.md`, `prd-v1-parte2.md` |
| 4 UX/UI | Adiantada: protótipo v3 com todas as telas da v1 e design system v0.4 | `docs/produto/design-system.md` |
| 5 Arquitetura | Decisões iniciais (DEC-025 a 028); ADR-001 aceito; **ADR-002 (estrutura, autenticação, RLS) aceito (DEC-034)**; REQ-NUC-006 revisado (DEC-035) | `docs/arquitetura/adr/`, `docs/controle/checklists/E-ADR-002.md`, `docs/produto/decisoes.md` |
| 6 em diante | Não iniciadas | — |

## Por módulo (v1)
| Módulo | Situação |
|---|---|
| Núcleo | Especificado (PRD P1) e prototipado |
| Solicitações e aprovações | Especificado (PRD P1) e prototipado |
| Documentos, assinatura e ciência | Especificado (PRD P2, aguardando aprovação) e prototipado |
| Ponto e ocorrências | Especificado (PRD P2, aguardando aprovação) e prototipado |
| Admissão digital | Prototipado · PRD Parte 3 pendente |
| App do colaborador (PWA) | Prototipado · PRD Parte 3 pendente |
| Portal do gestor/RH | Prototipado · PRD Parte 4 pendente |
| Central do contador | Prototipado · PRD Parte 4 pendente |
| Ouvidoria | Decidido (DEC-029) e prototipado |
| NR-01 psicossocial | Decidido (DEC-030) e prototipado |

## Noite de 08/12
- Branch `noite-2026-12-08`: OT-002 mergeada, Entrega 1 parcial e devolvida pelo Revisor (R1 a R8). Relatório: `docs/controle/relatorio-noite-2026-12-08.md`.

## 10/12
- Decisões sobre a Entrega 1: DEC-058 a DEC-063. **OT-005** (correções + npm audit) enviada ao DEV na branch `noite-2026-12-08`; depois, Revisor. O merge na `main` depende da aprovação do fundador.
- **Segundo cliente bloqueado** (DEC-061, RISK-039).
- ~~Depois da revisão da OT-005: ordem ao DEV para a DEC-064 e nova passagem pelo Revisor~~ (feito em 14/12, OT-005b).
- ~~Continuam do Carlos: confirmar a DEC-057 e aprovar os checklists E-OT-002 a 005~~ (feito em 14/12, DEC-068).
- **Enviar à Aminadabe:** Q-054 (gestor de mais de uma empresa).

## 14/12
- OT-005b (DEC-064 e M2) implementada e revisada: LIBERADO (`docs/controle/qa/2026-12-14-OT-005b-revisor.md`). Revisor liberou tecnicamente o merge da branch inteira.
- **Antes do merge:** ~~aprovações do Carlos e DEC-057~~ (feitas em 14/12, DEC-068); merge autorizado pelo fundador. O aviso no `down.sql` da 005b (N1) e o N4 já foram feitos (OT-005c e 005d).
- **Antes de migrar o `lida_dev` do Carlos:** toda conta admin, RH ou gestor com pessoa ligada; depois `npm run db:donos-auth` e `npm run db:check`; conferir objetos antigos do `lida` (S5).
- **Antes da homologação:** prazo de purga da fila (Pendência 10, LGPD) e `VACUUM sis_fila_email` (N3); resposta da Aminadabe (Q-054) e do jurídico (Q-055).
- **Antes do 2º tenant ou do deploy:** M1, M3, B1 a B8, R6, R7, RISK-039, RISK-041 e RISK-042 (npm audit).

## Pendências de 08/12
- **Carlos:** aprovar a classificação de N1 a N19; decidir as ressalvas A1, A2, A3, A7 e A8 e os três pontos do parecer; depois, aprovar o PRD Parte 2.
- **Trilha E (OT-003):** revisão do ADR-002 proposta (versão 2). Faltam as decisões do Carlos (P-R1 a P-R9), revisão final do DBA e da segurança e o checklist estrutural.
- **Risco a provar:** funções com dono `lida_auth` podem colidir com o `db:check` da OT-002 (seção 6 da revisão).
- **Selo do PDF:** decidir certificado e titular (`docs/produto/selo-pdf-opcoes.md`).
- **Enviar:** perguntas de `docs/produto/perguntas-pendentes/`.
- **PDF de exemplo** da assinatura (roteiro, §6 item 6): não produzido.

## Bloqueios para começar o código
1. ~~Aprovação do PRD Parte 1~~ (DEC-033) e ~~ADR-002~~ (DEC-034): resolvidos. **OT-001** (`docs/controle/ots/OT-001.md`), dono do banco local sem superusuário: implementada e revisada (aprovada com ressalvas, 29/11); Carlos aplicou no `.pgdata` dele (A3) e aprovou o checklist em 01/12 (saída anexada em `docs/controle/qa/`); parecer da `seguranca-lgpd` salvo (aprovado com ressalvas); governança conferiu em 01/12; mergeada na `main` em 01/12/2026. Falta a aprovação do fundador para dar a OT por encerrada. **OT-002** (`docs/controle/ots/OT-002.md`, A1 e A2, com S1 e S3 da segurança) enviada ao **DEV**; é pré-requisito antes das primeiras tabelas, junto com S2, S4 e S5 (S2 e S5 aguardam o Carlos)
1a. Antes do piloto: Q-043 (quantos colaboradores sem e-mail) — **Aminadabe**; código de ativação entregue pelo RH (DEC-035), na trilha E
2. Arquitetura em módulos (DEC-026) — **Carlos** (desenvolvimento só pelo Carlos, DEC-031)
3. Ambiente local no Windows (Node.js + PostgreSQL) — **Carlos**. Acessos à VPS só antes da homologação (DEC-032)
4. Ordem das entregas: ouvidoria e NR-01 logo após a base, ou no fim da v1 — **Carlos**
