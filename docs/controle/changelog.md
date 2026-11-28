# Changelog

## 2026-11-28
- PRE-09 concluído: banco local da Lida rodando no Windows do Carlos (PostgreSQL 17.10, `lida_app` sem superusuário e sujeito à RLS).
- ADR-001: banco local com `embedded-postgres` 17.10 na porta 5434 (`npm run db` ou `banco.cmd`), bancos `lida_dev`/`lida_test`, papéis `lida` e `lida_app`.
- DEC-032: desenvolvimento 100% local até a homologação; acesso à VPS/Coolify adiado.
- DEC-031: projeto só com o Carlos e agentes Claude (sem Rafael, sem Codex). Revisão humana da trilha E passa a ser do Carlos com `docs/controle/checklist-estrutural.md`; Revisor roda com Opus. Novos riscos RISK-007 (revisado) e RISK-018.
- CLAUDE.md explica a diferença entre terminais do Maestri e subagentes.
- Repositório criado com a estrutura da TRIUM TECH LAB: `CLAUDE.md`, 11 subagentes, 4 responsabilidades do Maestri, organograma dos 31 papéis, documentos de produto e de controle. Sem código de aplicação.
