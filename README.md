# Lida — RH ligado à operação (Trium)

App de RH da Trium. Piloto: Grupo Peniel. **Estado em 28/11/2026: sem código de aplicação.** Este repositório começa com a estrutura da equipe de agentes (TRIUM TECH LAB) e a documentação de produto que eles usam como fonte da verdade.

## Por onde começar
| Para | Arquivo |
|---|---|
| Regras de todo agente (escopo, stack, trilhas, segurança) | `CLAUDE.md` |
| Montar a equipe no Maestri (Windows) | `maestri/README.md` |
| Texto das 4 responsabilidades do Maestri | `maestri/responsabilidades/` |
| Subagentes do Claude Code (carregados automaticamente) | `.claude/agents/` |
| Os 31 papéis e onde cada um vive | `docs/equipe/organograma.md` |
| Estado, backlog, riscos, changelog, QA, homologação | `docs/controle/` |
| PRD, decisões, design system, integrações | `docs/produto/` |
| Índice dos documentos compartilhados | `docs/README.md` |

## Banco local (ADR-001)
1. `npm install` (uma vez).
2. Copie `.env.example` para `.env`.
3. `npm run db` (ou dois cliques em `banco.cmd`) e deixe aberto.
4. Em outro terminal: `npm run db:check` deve mostrar `PostgreSQL 17.10 · lida_app`.

## Estrutura do código
Ainda não existe. Será definida por ADR (`docs/arquitetura/adr/`) antes da Entrega 1, seguindo DEC-022, DEC-025 e DEC-026.

## Segurança
- Nunca versionar `.env`, chaves, senhas ou dados reais de colaboradores.
- Agentes não usam credenciais de produção. Deploy é feito por pessoa.
