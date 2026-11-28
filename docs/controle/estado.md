# Estado do projeto — 28/11/2026

**Resumo:** a Lida está desenhada e prototipada, mas **sem código de produção**. Fase 3 (PRD) em andamento.

| Fase | Situação | Evidência |
|---|---|---|
| 0 Briefing | Concluída | Briefing e retorno do RH (`docs/produto/briefing-rh-peniel.md`) |
| 1 Pesquisa | Aprovada; falta a Caju na matriz (D-210) | Benchmarks GPSvc/SmartVC (projeto Claude) |
| 2 Estratégia | Aprovada, com MVP revisado | DEC-014 |
| 3 PRD | **Parte 1 aguardando aprovação**; Partes 2 a 4 não escritas | `docs/produto/prd-v1-parte1.md` |
| 4 UX/UI | Adiantada: protótipo v3 com todas as telas da v1 e design system v0.4 | `docs/produto/design-system.md` |
| 5 Arquitetura | Decisões iniciais (DEC-025 a 028); ADRs não escritos | `docs/produto/decisoes.md` |
| 6 em diante | Não iniciadas | — |

## Por módulo (v1)
| Módulo | Situação |
|---|---|
| Núcleo | Especificado (PRD P1) e prototipado |
| Solicitações e aprovações | Especificado (PRD P1) e prototipado |
| Documentos, assinatura e ciência | Prototipado · PRD Parte 2 pendente |
| Ponto e ocorrências | Prototipado · PRD Parte 2 pendente |
| Admissão digital | Prototipado · PRD Parte 3 pendente |
| App do colaborador (PWA) | Prototipado · PRD Parte 3 pendente |
| Portal do gestor/RH | Prototipado · PRD Parte 4 pendente |
| Central do contador | Prototipado · PRD Parte 4 pendente |
| Ouvidoria | Decidido (DEC-029) e prototipado |
| NR-01 psicossocial | Decidido (DEC-030) e prototipado |

## Bloqueios para começar o código
1. Aprovação do PRD Parte 1 — **Carlos**
2. Alinhar divisão de trabalho e arquitetura em módulos (DEC-026, DEC-028) — **Carlos, Rafael, Anderson**
3. Acessos: GitHub, projeto Lida no Coolify, bancos `lida_teste`/`lida_prod`, DNS, snapshot da VPS — **Rafael**
4. Ordem das entregas: ouvidoria e NR-01 logo após a base, ou no fim da v1 — **Carlos**
