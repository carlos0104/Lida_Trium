# OT-002 · ajuste à ADR-002 rev. 1 (noite de 08/12/2026)

Trilha E · Autorização: fundador, 08/12 à noite (DEC-057). Base: `OT-002.md`.

## Passos
1. Na branch `ot-002-db-check-filiacao-e-trava-pgdata`, traga a `noite-2026-12-08` (merge).
2. **Provar** em cluster temporário o risco da seção 6 da revisão: `lida_dono` consegue criar/transferir função para o `lida_auth` sem filiação? Anexar a saída.
3. Se não conseguir: implementar o passo do administrador do cluster que só faz `ALTER FUNCTION ... OWNER TO lida_auth` numa **lista fixa**, sem criar filiação. O `db:check` continua recusando filiação e passa a conferir que toda função `SECURITY DEFINER` do schema `public` é do `lida_auth`, com `search_path` fixo e sem `EXECUTE` para `PUBLIC`.
4. S2 (`db:check` confere `pg_db_role_setting`) e S4 (migração e seed recusam usuário que não seja `lida_dono` ou que seja superusuário): são pré-requisito das primeiras tabelas e ainda **não tinham aprovação**. Implementar nesta branch e marcar no checklist como "a confirmar pelo Carlos". S4 pode ficar na Entrega 1, no `as-owner`.
5. Atualizar `docs/controle/checklists/E-OT-002.md`.

## Limites
- Só cluster temporário, porta diferente da 5434, nunca o `.pgdata` do Carlos (S5 fica pendente). Só dados fictícios. Nenhum segredo no commit.
- Sem merge: quem manda o merge é o Maestro, depois do Revisor.
