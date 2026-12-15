# Parecer da seguranca-lgpd — OT-005b (diff f574b18..7acdd3e)

> **Extraído sem alteração** de `docs/controle/qa/2026-12-14-OT-005b-revisor.md`, por pedido do Carlos em 14/12/2026 (os resumos foram aceitos como parecer). **Não é uma nova revisão.** As linhas abaixo são as que o Revisor marcou como **(Seg)**; o texto completo e o contexto estão no relatório de origem.

## Como o Revisor registrou a chamada

- **`seguranca-lgpd`:** chamado uma vez, escopo só deste diff, só leitura. Resultado: **APROVADO COM RESSALVAS**. Os achados dele aparecem abaixo como **(Seg)**.
Este relatório deixou de fora três pontos de severidade **Baixa** que o `seguranca-lgpd` apontou nesta passada. Nenhum muda o veredito:

## Achados e pontos marcados (Seg)

| Tentativa | Resultado |
|---|---|
| Pessoa sem usuário (`usuario_id` NULL) | não ganha a exceção, porque `IS DISTINCT FROM NULL` dá verdadeiro (Seg) |

**Leitura do código:** a exceção só compara a conta com o mesmo `usuario_id`. Com `UNIQUE (organizacao_id, usuario_id)` em `rh_pessoas`, essa conta só pode ser a da própria pessoa (Seg). O segundo `EXISTS` da função, que trata o contato de outra pessoa, não mudou.

- A nova `rh_registrar_telefone_sem_aviso` não é `SECURITY DEFINER`, tem `search_path` fixo e grava pela política `auditoria_insercao` (Seg).

| # | Sev. | Achado | O que pede |
|---|---|---|---|
| N1 | Média, operacional (Seg) | O `down.sql` da 005b **reabre o M2**: volta a gravar o telefone em bruto e exige o `funcoes-auth.mjs` anterior. | Dev: aviso no topo do `down.sql` ("reabre o M2; só com aval do Carlos") |
| N3 | Baixa (Seg) | Os números apagados ainda ficam em linhas mortas, no WAL e em backups até o `VACUUM`. | Antes da homologação: `VACUUM sis_fila_email` |
| N4 | Baixa (Seg) | O `NO FORCE` / `FORCE` da RLS na migração depende de ela rodar inteira de uma vez. | O `db:check` poderia conferir que `sis_fila_email` está com a RLS forçada |
| — | Média, LGPD (Seg), já aberta | Pendência 10: o e-mail antigo continua na fila sem organização nem pessoa, e não há purga do `destino`. | Decisão do fundador antes da homologação (via Maestro) |

- **(Seg) Baixa, informativo:** a exceção da DEC-064 também permite ligar uma conta a uma pessoa cujo e-mail de contato já é o login dessa conta. Quem pode fazer a ligação continua o mesmo (`rh_guarda_pessoa`).

- **(Seg) Baixa:** entre a migração e o `db:donos-auth`, a função do aviso pertence ao `lida_dono`, e a troca de e-mail falha (fecha em vez de abrir). Está documentado.

- **(Seg) Baixa:** o `down.sql` da 005b restaura a trava antiga sem conferir as linhas já gravadas. Pessoas que usam o próprio login só serão barradas na próxima alteração.

## Errata do Revisor (copiada do relatório)

Este relatório deixou de fora três pontos de severidade **Baixa** que o `seguranca-lgpd` apontou nesta passada. Nenhum muda o veredito:
- **(Seg) Baixa, informativo:** a exceção da DEC-064 também permite ligar uma conta a uma pessoa cujo e-mail de contato já é o login dessa conta. Quem pode fazer a ligação continua o mesmo (`rh_guarda_pessoa`).
- **(Seg) Baixa:** entre a migração e o `db:donos-auth`, a função do aviso pertence ao `lida_dono`, e a troca de e-mail falha (fecha em vez de abrir). Está documentado.
- **(Seg) Baixa:** o `down.sql` da 005b restaura a trava antiga sem conferir as linhas já gravadas. Pessoas que usam o próprio login só serão barradas na próxima alteração.
