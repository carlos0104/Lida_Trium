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
| PRE-10 | Revisão do ADR-002 (trilha E): PIN e aparelho de terceiro, salário na segunda trava, escopo do gestor por equipe. Antes das tabelas de salário e do login do colaborador | Arquiteto + DBA + seguranca-lgpd; Carlos aprova | Em desenvolvimento |
| PRE-08 | Respostas dos parceiros (contabilidade, iPonto, clínica) | Aminadabe | Pendente |

## Entregas da v1 (DEC-028; 3 a 4 semanas cada, testadas na Peniel)
| # | Entrega | Requisitos | Status |
|---|---|---|---|
| E1 | Empresas, obras, pessoas e login | REQ-NUC-001 a 008 | Bloqueado (PRE-01, 05, 06) |
| E2 | Pedidos e aprovações com envio à contabilidade | REQ-SOL-001 a 007 | Planejado |
| E3a | Assinatura, envio em lote e cobrança (DEC-054) | REQ-DOC-001 a 010 | Planejado |
| E3b | Pacote para clientes, separação do PDF de holerites, pedido recorrente de comprovante (DEC-054) | N8, N9, N15 (REQ-DOC-003, 008, 011) | Planejado · N8 depende do jurídico, N9 de amostra |
| E4 | Importação e conferência do ponto | REQ-PON (Parte 2) | Planejado |
| E5 | Admissão digital | REQ-ADM (Parte 3) | Planejado |
| E6 | Ouvidoria e NR-01 psicossocial | DEC-029, DEC-030 | Planejado · **ordem em aberto** (proposta: logo após E1) |

## Pedidos do Briefing 02 aprovados (DEC-048)
| Entrega | Itens |
|---|---|
| E1 | N6, N14 |
| E2 | N1, N2, N3, N5, N7, N18 |
| E3b | N8, N9, N15 |
| E4 | N4, N11, N12 |
| E5 | N13 (só registro das duas integrações) |
| v1.1 | N16, N17 |
| Depois da v1 | N19 |

## Assinatura
| ID | Item | Responsável | Status |
|---|---|---|---|
| ASS-01 | PDF de exemplo da assinatura (dados fictícios), para o jurídico e um cliente (DEC-056) | Maestro | Bloqueado (PRE-10) |
| ASS-02 | Decidir certificado e titular do selo (DEC-055) | Carlos | Aguardando aprovação |

## Propostos — aguardando o fundador
| ID | Pedido | Registrado em | Observação | Status |
|---|---|---|---|---|
| PROP-01 | Módulo de avaliação de desempenho | 2026-11-28 | Hoje consta como fora do escopo (`CLAUDE.md` §3). Requisitos não definidos. | Proposto — aguardando o fundador |
