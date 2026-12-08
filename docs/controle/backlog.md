# Backlog

Status: Concluído · Em desenvolvimento · Planejado · Pendente · Bloqueado · Aguardando aprovação · Proposto — aguardando o fundador

## Pré-requisitos (antes da Entrega 1)
| ID | Item | Responsável | Status |
|---|---|---|---|
| PRE-01 | Aprovar o PRD Parte 1 | Carlos | Concluído (DEC-033; revisado pela DEC-047) |
| PRE-02 | PRD Parte 2 (documentos/assinatura, ponto/ocorrências) | Produto + Maestro | Planejado |
| PRE-03 | PRD Parte 3 (admissão digital, app do colaborador) | Produto + Maestro | Planejado |
| PRE-04 | PRD Parte 4 (portal gestor/RH, central do contador, RNF) | Produto + Maestro | Planejado |
| PRE-05 | ADRs: estrutura do repositório, autenticação, RLS/tenant, conectores, armazenamento de arquivos | Arquiteto | Planejado |
| PRE-06 | Acessos (Coolify, bancos, DNS) e snapshot da VPS | Carlos (com quem administra a VPS do CRM) | Adiado até a homologação (DEC-032) |
| PRE-09 | Ambiente local no Windows: Node.js (22+) instalado; **PostgreSQL 17**, mesma versão do servidor do CRM (17.10). Proposta: seguir o padrão do CRM com o pacote `embedded-postgres` (Postgres 17 só do projeto, sem instalar nada), na porta **5434** para não chocar com o CRM (5433). Alternativa: instalador nativo do PostgreSQL 17. Decidido no ADR-001 | Carlos | Concluído (28/11, verificado no Windows) |
| PRE-07 | Respostas do Briefing 02 (Q-010 a Q-015) | Aminadabe | Concluído (07/12) |
| PRE-10 | Revisão do ADR-002: PIN e aparelho de terceiro, salário na segunda trava, escopo do gestor por equipe (DEC-038 a 040 e 047). Antes das tabelas de salário e do login do colaborador | Arquiteto + DBA + seguranca-lgpd; Carlos aprova | Planejado |
| PRE-08 | Respostas dos parceiros (contabilidade, iPonto, clínica) | Aminadabe | Pendente |

## Entregas da v1 (DEC-028; 3 a 4 semanas cada, testadas na Peniel)
| # | Entrega | Requisitos | Status |
|---|---|---|---|
| E1 | Empresas, obras, pessoas e login | REQ-NUC-001 a 008 | Bloqueado (PRE-01, 05, 06) |
| E2 | Pedidos e aprovações com envio à contabilidade | REQ-SOL-001 a 007 | Planejado |
| E3 | Assinatura e ciência | REQ-DOC (Parte 2) | Planejado |
| E4 | Importação e conferência do ponto | REQ-PON (Parte 2) | Planejado |
| E5 | Admissão digital | REQ-ADM (Parte 3) | Planejado |
| E6 | Ouvidoria e NR-01 psicossocial | DEC-029, DEC-030 | Planejado · **ordem em aberto** (proposta: logo após E1) |

## Propostos — aguardando o fundador
| ID | Pedido | Registrado em | Observação | Status |
|---|---|---|---|---|
| PROP-01 | Módulo de avaliação de desempenho | 2026-11-28 | Hoje consta como fora do escopo (`CLAUDE.md` §3). Requisitos não definidos. | Proposto — aguardando o fundador |
