# TRIUM TECH LAB — Organograma (Etapa 1)

Os 31 papéis existem como **responsabilidades**. Na execução eles vivem em três lugares, para caber no Maestri e no limite de uso do Claude:

- **Terminal no Maestri** (sempre aberto, consome recurso): 4 nós.
- **Subagente do Claude Code** (`.claude/agents/`, só gasta quando é chamado): 11.
- **Papel embutido** (as instruções estão dentro de um terminal ou subagente) ou **inativo** (ativa quando a versão entrar).

```mermaid
flowchart TD
    F([Fundador · Carlos]) --> M[00 Maestro · terminal]
    M --> P[02 Produto · subagente]
    M --> A[08/09 Arquiteto · subagente]
    M --> G[20 Governança · subagente]
    P --> N1[03 Negócio DP]
    P --> N2[04 Negócio RH]
    P --> N3[07 Negócio Ouvidoria]
    A --> D[10 Dev / Tech Lead · terminal]
    D --> DBA[14 DBA]
    D --> UX[11 UX/UI]
    D --> R[19 Revisor QA · terminal]
    S[18 Segurança e LGPD] --> R
    R --> H[25 Homologação · terminal]
    H --> N1 & N2 & N3
    H --> G
    G --> OPS[21 DevOps]
    OPS --> M
    G --> M
    M --> F
    H -. aceite humano .-> HUM([Aminadabe · Jurídico])
    R -. trilha E .-> CAR([Carlos · checklist estrutural])
```

## Mapa dos 31 papéis

| # | Papel | Onde vive | Situação |
|---|---|---|---|
| 00 | Master Orchestrator (Maestro) | Terminal **Maestro** | Ativo |
| 01 | COO | Embutido no Maestro (prioridade, cronograma, gargalos) | Ativo |
| 02 | CPO / Product Owner | Subagente `produto` | Ativo |
| 03 | Especialista DP | Subagente `negocio-dp` (modo regra) | Ativo |
| 04 | Especialista RH | Subagente `negocio-rh` (modo regra) | Ativo |
| 05 | Especialista Recrutamento | `docs/equipe/inativos/negocio-recrutamento.md` | **Inativo** até o Recrutamento entrar (DEC-024) |
| 06 | Especialista EPI/SST | `docs/equipe/inativos/negocio-epi-sst.md` | **Inativo** até a v1.1 (DEC-015) |
| 07 | Especialista Ouvidoria e Compliance | Subagente `negocio-ouvidoria` (modo regra) | Ativo |
| 08 | CTO | Subagente `arquiteto` | Ativo |
| 09 | Software Architect | Subagente `arquiteto` | Ativo |
| 10 | Tech Lead Geral | Terminal **Dev** | Ativo |
| 11 | UX/UI Designer | Subagente `ux-ui` | Ativo |
| 12 | Frontend Engineer | Terminal **Dev** | Ativo |
| 13 | Backend Engineer | Terminal **Dev** | Ativo |
| 14 | Database Architect / DBA | Subagente `dba` | Ativo |
| 15 | API & Integration Engineer | Subagente `arquiteto` (conectores) | Ativo sob demanda |
| 16 | AI Engineer | Subagente `arquiteto` | Sob demanda; IA de produto só na v1.2 |
| 17 | Data Engineer | Subagente `dba` (indicadores, auditoria) | Ativo sob demanda |
| 18 | Security Engineer | Subagente `seguranca-lgpd` | Ativo |
| 19 | QA Engineer | Terminal **Revisor** + subagente `qa` | Ativo |
| 20 | Governance & Compliance | Subagente `governanca` | Ativo |
| 21 | DevOps / SRE | Subagente `devops` | Ativo (sem credencial de produção) |
| 22 | Documentação técnica | Subagente `governanca` | Ativo |
| 23 | Release Manager | Subagente `governanca` (checklist de release) | Ativo |
| 24 | Suporte técnico | `docs/equipe/inativos/suporte.md` | **Inativo** até haver usuário no piloto |
| 25 | Business Validation Lead | Terminal **Homologação** | Ativo |
| 26 | Validador DP | Subagente `negocio-dp` (modo validação) | Ativo |
| 27 | Validador RH | Subagente `negocio-rh` (modo validação) | Ativo |
| 28 | Validador Recrutamento | `docs/equipe/inativos/negocio-recrutamento.md` | **Inativo** |
| 29 | Validador EPI/SST | `docs/equipe/inativos/negocio-epi-sst.md` | **Inativo** |
| 30 | Validador Ouvidoria | Subagente `negocio-ouvidoria` (modo validação) | Ativo |

### Por que especialista e validador são o mesmo agente
Os dois seriam o mesmo modelo lendo as mesmas regras, então separar não dá independência. O agente trabalha em dois modos: **regra** (antes de construir: define processo e escreve os cenários de aceite) e **validação** (depois: roda os cenários na tela e registra a evidência). A visão independente vem de dois lugares: o **Revisor**, que roda em sessão separada com o Opus, sem o contexto de quem escreveu o código, e as **pessoas reais** (Aminadabe, jurídico).
