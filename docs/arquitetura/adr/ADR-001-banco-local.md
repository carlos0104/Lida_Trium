# ADR-001 — Banco de desenvolvimento local

- Data: 28/11/2026 · Status: **Aceito pelo fundador** · Decisões relacionadas: DEC-025, DEC-032

## Contexto
Até a homologação tudo roda no notebook do Carlos (Windows, Node 26). O servidor do CRM Trium usa PostgreSQL 17.10 e o desenvolvimento do CRM usa o pacote `embedded-postgres` (Postgres 17 só do projeto, porta 5433).

## Decisão
- Mesmo padrão do CRM: `embedded-postgres` 17.10, sem instalar PostgreSQL no Windows.
- Porta **5434** (não colide com o CRM), dados em `.pgdata/` (fora do Git, UTF-8).
- Bancos `lida_dev` e `lida_test`.
- Dois papéis, como na DEC-025: `lida` (dono, só migração e seed) e `lida_app` (aplicação: sem superusuário, sem CREATEROLE, **respeita a RLS**).
- Senhas só de desenvolvimento, no `.env` local (modelo em `.env.example`). Nunca reaproveitar em homologação ou produção.

## Alternativas descartadas
- PostgreSQL nativo no Windows: instalação e serviço a mais, senha de superusuário na máquina.
- Docker Desktop: consome memória que os terminais do Claude no Maestri já usam.

## Consequências
- `npm install` uma vez; depois `npm run db` (ou `banco.cmd`) e deixar aberto.
- Verificado em 28/11/2026 (Linux): primeira subida cria bancos e papel; segunda subida reaproveita os dados; `npm run db:check` retorna `PostgreSQL 17.10 · lida_app · superusuário: false · ignora RLS: false`. Confirmado no Windows do Carlos em 28/11/2026 (Node 26.13.1): mesmo resultado do `db:check`.
- Adendo de 29/11/2026 (ADR-002, DEC-034): o `lida` local passa a ser superusuário **só para administrar o cluster**. Migração, seed e testes usam `lida_dono` (sem superusuário, sem BYPASSRLS), e o login usa `lida_auth` (NOLOGIN). A mudança em `db.mjs` e `db-check.mjs` é a primeira OT da Entrega 1.
