# Parecer seguranca-lgpd · OT-001 (trilha E): implementação

- Escopo: commit `6b7474f` (inclui `93ce986`), branch `ot-001-dono-sem-superusuario`. Arquivos: `scripts/db.mjs`, `scripts/db-check.mjs`, `scripts/db-prova-rls.mjs`, `.env.example`, `package.json`, `.gitignore`.
- Referências: `docs/controle/ots/OT-001.md`, ADR-002 (Papéis, DBA 7 / R20 do desenho), `docs/controle/qa/2026-11-29-OT-001.md` (A1, A2, A3), `docs/controle/ots/OT-002.md`, `docs/controle/qa/2026-12-01-OT-001-banco-carlos.txt`.
- Data: 01/12/2026 · Modelo: Opus 5.5.

## Ambiente e cuidados
- Cópia do commit `6b7474f` via `git archive` numa pasta temporária fora do projeto, porta trocada para **5496**, `.env` só com a URL fictícia do `lida_app`, `node_modules` por junção (removida no fim, sem seguir o link).
- **Nada rodou na 5434 nem no `.pgdata` do projeto.** O banco do Carlos estava escutando na 5434 durante a revisão e não foi tocado: o hash do `.pgdata/postmaster.pid` do projeto é o mesmo antes e depois (`2ba4bb48e7760e67…`).
- Sem credencial real. Só as senhas padrão de desenvolvimento e UUIDs fictícios.

## Triagem das ressalvas R1 a R7 da revisão anterior
**Não há registro escrito.** Não existe em `docs/controle/` (nem em outro lugar do repositório) o parecer de `seguranca-lgpd` sobre o commit `93ce986` nem o texto das ressalvas R1 a R7 da implementação. Eu não guardo memória entre sessões, então **não reconstruo** o texto nem a triagem. O que é verificável:
- o commit `6b7474f` diz corrigir a "ressalva R1 de segurança" (trava de `LIDA_PGDATA`). Essa correção foi avaliada aqui como implementada (ver S3), não contra o texto original;
- R2 a R7: texto e triagem **não verificáveis**. O checklist `E-OT-001.md` registra "segundo o Maestro: R2–R7 triadas" e que a segurança teria executado o plano de volta na porta 5499; não consigo confirmar nenhum dos dois;
- não confundir com R1–R22 do parecer de desenho no ADR-002 (outro documento, esse registrado).

Proposta ao Maestro: se o texto de R1–R7 existir no histórico do terminal DEV, anexá-lo a `docs/controle/qa/`. Se não existir, este parecer passa a ser o parecer de implementação da OT-001, e a lista vigente são as ressalvas **S1 a S8** abaixo (numeração nova para não colidir com R1–R7 nem com o ADR).

## O que está correto (conferido)
- `lida_dono` e `lida_app`: `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`. `lida_auth`: `NOLOGIN`, mesmas negações, `PASSWORD NULL` reaplicado a cada subida.
- Bancos `lida_dev`/`lida_test` e o schema `public` de cada um pertencem a `lida_dono`. O `lida` fica só como administrador do cluster.
- Senhas: só valores de desenvolvimento local (`*_dev_local`), vindas do `.env` com padrão; passadas com `escapeLiteral`; nomes de papel são constantes (sem injeção). `.env` e `.pgdata/` no `.gitignore`; só `.env.example` versionado. Diff do `f1c4c5c` ao `6b7474f` sem segredo real nem dado pessoal.
- `listen_addresses=localhost` pela linha de comando (vale mais que `postgresql.conf`/`ALTER SYSTEM`); `netstat` mostrou só `127.0.0.1:5496` e `[::1]:5496`.
- `pg_hba.conf` gerado pelo `initdb`: só loopback (`127.0.0.1/32`, `::1/128`), método `password` (ver S6).
- A prova de RLS dá ao `lida_auth` uma senha aleatória só durante o teste negativo e volta a `PASSWORD NULL` no `finally`. Se o processo cair no meio, o papel continua `NOLOGIN` e a próxima subida zera a senha.
- `npm audit --audit-level=critical`: 0 vulnerabilidades.

## Ressalvas
| # | Sev. | Arquivo:linha | Problema | Correção sugerida | Pré-requisito antes das primeiras tabelas? |
|---|---|---|---|---|---|
| S1 | **média** | `scripts/db-check.mjs:33-49`; `scripts/db.mjs:85` | **A2 confirmada, com um agravante.** `GRANT lida TO lida_app` e `ALTER ROLE lida_dono REPLICATION` → `db:check` OK (exit 0), e o `lida_app` faz `SET ROLE lida` e vira superusuário. Agravante: **uma nova subida do `db.mjs` não desfaz nada**. A filiação continua e o `REPLICATION` também, porque `SEM_PODERES` não inclui `NOREPLICATION`. Só um superusuário consegue plantar isso. | Na OT-002: `db:check` falha se `lida_dono`, `lida_app` ou `lida_auth` forem membros de qualquer papel (`pg_auth_members.member`) ou tiverem `rolreplication`. No `db.mjs`, incluir `NOREPLICATION` em `SEM_PODERES` e revogar filiações na subida (idempotente). | **Sim** (já é assim na OT-002). Somar o `NOREPLICATION` no `db.mjs`. |
| S2 | **média** (novo) | `scripts/db-check.mjs` (ausente) | **Padrão de configuração por papel ou banco não é conferido.** `ALTER ROLE lida_app IN DATABASE lida_dev SET app.organizacao_id = '<uuid>'` (como superusuário) faz toda sessão do `lida_app` nascer **com escopo de um tenant**, sem `set_config`. Isso derruba a garantia "sem escopo = 0 linhas" (falha fechada) da política do ADR-002. `db:check` dá OK e a configuração sobrevive a uma nova subida. Negativos: `lida_app` não consegue fazer isso no próprio papel, e `lida_dono` não consegue nem no papel do `lida_app` nem no banco do qual é dono (42501). Só um superusuário planta. | `db:check` falha se `pg_db_role_setting` tiver qualquer linha para os três papéis ou para `lida_dev`/`lida_test` (no mínimo `app.*`, `role`, `session_authorization`, `row_security`, `search_path`). Opcional: o `db.mjs` faz `ALTER ROLE ... RESET ALL` e `ALTER DATABASE ... RESET ALL` na subida. | **Sim.** Proposta: ampliar o escopo da OT-002 (mesma classe da A2; o Maestro decide). |
| S3 | baixa | `scripts/db.mjs:18-27, 48-53` | **A1, conferida na lógica.** A comparação por texto (R1) deixa passar o caminho UNC (`\\localhost\C$\…` e `\\127.0.0.1\C$\…`). Por esse caminho o `postmaster.pid` fica visível e seria apagado. É o efeito que o Revisor reproduziu; não reexecutei a remoção. Ponto ou espaço no final também passam, mas aí o Node não enxerga o `postmaster.pid` (ENOENT) e não apaga; o `initdb` falha. `subst` e o prefixo `\\.\` são barrados pela R1. Teste de identidade (`statSync` com `bigint`, `dev`+`ino`): **barra** UNC, UNC por IP, `subst` e `\\.\`, mas **não** barra ponto nem espaço no final (ENOENT). | Na OT-002: (a) comparar `dev`+`ino` quando a pasta existir; (b) recusar `LIDA_PGDATA` com algum trecho terminando em `.` ou espaço; (c) como defesa extra, nunca apagar `postmaster.pid` com `LIDA_PGDATA` definida e não apagar se o PID do arquivo estiver vivo (`process.kill(pid, 0)`; no teste, detectou o postmaster vivo). | Não. Afeta só a ferramenta local, não o isolamento. Segue na OT-002. |
| S4 | **média** | futuro `prisma/as-owner.ts` e scripts de migração/seed | **A3: resolvida à mão, sem trava.** Nada impede que `OWNER_DATABASE_URL` volte a apontar para o `lida`. Uma migração como superusuário cria objetos com o dono errado, desencontra o `ALTER DEFAULT PRIVILEGES` e faz testes de RLS passarem por engano. | O ponto de entrada de migração/seed recusa rodar se `current_user <> 'lida_dono'` ou se `rolsuper`/`rolbypassrls` for verdadeiro. | **Sim**, na OT do Prisma, antes da primeira migration. |
| S5 | baixa | `.pgdata` do notebook | **Objetos antigos continuam do `lida`** (o Revisor reproduziu). O conteúdo do banco do Carlos não foi consultado. | Antes da primeira migration, listar os objetos do schema `public` de `lida_dev`/`lida_test` com dono diferente de `lida_dono` e decidir (passar o dono ou apagar, só com dados fictícios). Opcional: o `db:check` falha nesse caso (ADR-002, teste 1: o `lida_app` não é dono de nada). | **Sim** (conferência simples). |
| S6 | baixa | `scripts/db.mjs:55-65` (padrão do `embedded-postgres`: `authMethod: 'password'`) | O `pg_hba` usa `password`, que manda a senha em texto claro (só no loopback), e tem linhas `replication all`. Hoje nenhum papel da Lida tem REPLICATION; se a S1 ficar aberta, essas linhas viram o caminho. | Clusters novos: `authMethod: 'scram-sha-256'`. O `pg_hba` existente não muda sozinho; aceitável no local. | Não. |
| S7 | baixa · informativa | `scripts/db.mjs:93-97` | `CONNECT` continua para `PUBLIC`: `lida_app` e `lida_dono` conectam no banco `postgres` (testado). Sem impacto no local. | Já previsto no DBA 7 do ADR-002 (`REVOKE CONNECT ... FROM PUBLIC` no primeiro deploy). | Não. |
| S8 | baixa · condição | `.env.example`; `scripts/*.mjs` | As senhas padrão estão no repositório: qualquer processo do notebook vira superusuário do cluster local com a senha do `lida`. Aceitável na fase local (DEC-032), com dados fictícios e só loopback. | Esses valores **nunca** podem ser reaproveitados em `lida_teste`/`lida_prod`. O futuro `env.ts` deve recusar senha `*_dev_local` ou URL com o `lida` fora do local. | Não; antes de dado real e do primeiro deploy. |

## Testes negativos executados (cluster temporário, porta 5496)
| Teste | Resultado |
|---|---|
| Subida em cluster novo + `db:check` | OK, exit 0; três papéis sem superusuário e sem BYPASSRLS; `lida_auth` sem login; donos `lida_dono`; `listen_addresses = localhost` |
| `db:prova-rls` | PROVA OK; `lida_auth` recusado com `28000` |
| `netstat` | só `127.0.0.1:5496` e `[::1]:5496` |
| `lida_app` sem escopo em tabela fictícia com FORCE | 0 linhas (esperado) |
| `lida_app`: `ALTER ROLE lida_app SET app.organizacao_id` | 42501, recusado (esperado) |
| `lida_app`: mesma coisa com `USER SET` | 42601, sintaxe inexistente no PG 17 (esperado) |
| `lida_dono`: `ALTER DATABASE lida_test SET app.organizacao_id` | 42501, recusado (esperado) |
| `lida_dono`: `ALTER ROLE lida_app SET ...` | 42501, recusado (esperado) |
| Superusuário planta `ALTER ROLE lida_app IN DATABASE lida_dev SET app.organizacao_id` | `db:check` OK; sessão nova do `lida_app` já nasce com o escopo → **S2** |
| Superusuário planta `GRANT lida TO lida_app` | `db:check` OK; `SET ROLE lida` → superusuário → **S1** |
| Superusuário planta `ALTER ROLE lida_dono REPLICATION` | `db:check` OK → **S1** |
| Nova subida do `db.mjs` depois do plantio | filiação, REPLICATION e configuração **continuam** → **S1/S2** |
| `lida_app` e `lida_dono` conectam no banco `postgres` | conectam → **S7** |
| Trava `LIDA_PGDATA` (lógica isolada, pasta temporária): exato, UNC, UNC por IP, ponto no final, espaço no final, `\\.\`, `subst` | R1 barra: exato, `\\.\` e `subst`. Passam: UNC, UNC por IP, ponto e espaço no final. `dev`+`ino` barra tudo menos ponto e espaço → **S3** |
| Limpeza | plantios revertidos, tabela fictícia apagada, `pg_db_role_setting` vazio, `db:check` OK, cluster parado; junção removida |
| Projeto | 5434 não tocada; hash do `postmaster.pid` do projeto igual antes e depois |

Não executado: UPDATE/DELETE cruzado (tenant B) contando as linhas afetadas. O Revisor registrou que rodaram sem erro e não contou; fica para os testes do ADR-002 (teste 1/2) na OT das primeiras tabelas.

## Pré-requisitos antes das primeiras tabelas (resumo)
1. **S1** (A2 + `NOREPLICATION` no `db.mjs`): OT-002.
2. **S2** (padrão de configuração por papel/banco no `db:check`): proposta de inclusão na OT-002.
3. **S4** (migração/seed recusa rodar se não for `lida_dono` sem superusuário): OT do Prisma, antes da primeira migration.
4. **S5** (conferir os objetos do `lida` no banco do Carlos): antes da primeira migration.

S3 segue na OT-002 sem bloquear tabelas. S6, S7 e S8 ficam para antes do deploy e de dado real.

## Veredito
**RESULTADO: APROVADO COM RESSALVAS.** A implementação atende o que a OT-001 pede para papéis, senhas só locais, `listen_addresses` e `pg_hba` só no loopback; nenhuma ressalva reprova um critério. Pela segurança, o merge da OT-001 está liberado. **Nenhuma migration com tabela entra antes de S1, S2, S4 e S5.**
