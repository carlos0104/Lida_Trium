# OT-002 (ajuste) — parecer da seguranca-lgpd · 08/12/2026

Revisado: commit `92fa765` (scripts e `package.json`). **Veredito: APROVADO COM RESSALVAS** (A1 bloqueava o merge).
Texto resumido pelo DEV a partir do retorno do agente. **A correção de A1 e A4 não foi revisada de novo pela segurança.**

| # | Severidade | Achado | Situação |
|---|---|---|---|
| A1 | média, **bloqueava** | `db:check` só via `SECURITY DEFINER` do `public`; o `lida_dono` pode criar outro schema e esconder uma ali (provado: exit 0) | **Corrigido** e testado: confere todos os schemas fora os do sistema |
| A2 | média | O passo do administrador confere o nome, não o corpo: um `CREATE OR REPLACE` entre a migração e o passo é aceito. Proposta: hash do corpo por item da lista | **Aberto**, para o Carlos/Revisor decidirem; avaliar na Entrega 1, com a primeira função |
| A3 | média (desenho do ADR-002) | Com `search_path = public, pg_temp` e `public` do `lida_dono`, objeto sem schema dentro da função pode ser trocado por ele. Regra proposta: tudo qualificado por schema | **Aberto**: regra de revisão para cada função; mudar o ADR é decisão do Carlos |
| A4 | baixa | `PROCEDURE` na lista falharia no `ALTER FUNCTION` | **Corrigido**: recusa com mensagem |
| A5 | baixa | Função do `lida_auth` fora da lista (só superusuário cria) não é denunciada | **Aberto** |
| A6 | baixa | Senha local padrão no script (mesma do `.env.example` e do `db.mjs`) | Aceito na fase local (S8) |

Sem achado: injeção, rollback, recusa de dono inesperado, cobertura de `pg_db_role_setting` e `ALTER SYSTEM`.
