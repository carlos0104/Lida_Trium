# Parecer seguranca-lgpd · OT-002 (trilha E): implementação

**Resultado: APROVADO COM RESSALVAS.** Nenhuma ressalva bloqueia a OT. O parecer recomendou corrigir a R1 (uma linha) antes do merge.

- Escopo: commit `1fc97f9`, branch `ot-002-db-check-filiacao-e-trava-pgdata` (`git diff main...1fc97f9`). Arquivos: `scripts/db.mjs`, `scripts/db-check.mjs`, `docs/controle/checklists/E-OT-002.md`, `docs/controle/changelog.md`.
- Referências: `docs/controle/ots/OT-002.md` e `docs/controle/qa/2026-12-01-OT-001-seguranca-lgpd.md` (S1 e S3). S2, S4 e S5 não foram cobrados: continuam propostos, aguardando o Carlos.
- Data: 01/12/2026 · Modelo: Opus 5.5 · Texto do parecer entregue pelo subagente e salvo pelo Dev sem alteração, exceto a seção final "Tratamento das ressalvas".

## Ambiente e cuidados
- Cópia do commit por `git archive` na scratchpad da sessão, fora do repositório. `node_modules` entrou por junção, e as junções foram removidas no fim com `rmdir`, sem seguir o link.
- Clusters descartáveis em 5490, 5491 e 5493:
  - na 5490 rodou o script original, com `LIDA_PGDATA` + `LIDA_PGPORT`;
  - na 5491 e na 5493 rodaram cópias com a porta padrão trocada de 5434 para 5491 e uma pasta padrão falsa, para testar o modo padrão sem tocar na 5434.
- Todos os clusters foram parados com `pg_ctl stop -D <pasta>`. Não usou `taskkill`.
- **A 5434 e o `.pgdata` do projeto não foram tocados.** O hash do `.pgdata/postmaster.pid` do projeto (`2ba4bb48e7760e67fa34…`) é o mesmo antes e depois, e o `git status` está limpo.
- **Efeito colateral do revisor, para limpar à mão:** num dos testes o Git Bash converteu `\\localhost\...` em `C:/localhost/...`. Por isso foi criada a pasta **`C:\localhost\`**, com um cluster de teste (só papéis e senhas padrão de dev, sem dado). O cluster já está parado. A pasta não foi apagada porque fica fora da scratchpad; pode ser removida inteira.

## O que está correto (conferido)
- **S1, atributos:** `SEM_PODERES` agora inclui `NOREPLICATION` (`db.mjs:138`). Plantou `ALTER ROLE lida_auth REPLICATION`; o `db:check` falhou e a nova subida removeu.
- **S1, revogação** (`db.mjs:150-164`):
  - a lista de filiações sai do catálogo e cada `REVOKE ... GRANTED BY ... CASCADE` é montado com `escapeIdentifier` nos três nomes;
  - um papel chamado `x"; DROP ROLE lida_app; --` foi tratado só como identificador: revogado, e o `lida_app` continua existindo;
  - grantor fora da Lida (`ponte`, com ADMIN OPTION no `lida`) foi revogado com `GRANTED BY ponte`;
  - filiação entre os próprios papéis (`lida_app` concedido ao `lida_dono`) foi revogada;
  - na cascata em que a linha dependente vem **depois** na ordenação (`lida_app` com ADMIN OPTION repassou `pg_read_all_data` ao `lida_auth`), o CASCADE da primeira linha já remove a segunda. O `REVOKE` seguinte dá só **WARNING**, não erro, e a subida termina normal.
  - Depois disso: `pg_auth_members` sem nenhuma linha dos três papéis e `db:check` com exit 0.
- **S1, `db:check`** (`db-check.mjs:44, 52-65`): confere `rolreplication` e qualquer linha de `pg_auth_members` em que um dos três seja membro. Os 6 desvios plantados deram FALHA com exit 1. A consulta roda como `lida_app` (os dois catálogos podem ser lidos por qualquer papel).
- **S3, identidade:** `dev`+`ino` com plano B por caminho real; recusa de nome terminado em ponto ou espaço (inclui `...`; `.` e `..` continuam aceitos); nunca apaga `postmaster.pid` com `LIDA_PGDATA` definida.
- **Fluxos alternativos do NTFS:**
  - `.pgdata::$INDEX_ALLOCATION`, `.pgdata:$I30:$INDEX_ALLOCATION` e a variante com `\` no final dão a mesma identidade da pasta e foram barrados;
  - `.pgdata\::$INDEX_ALLOCATION` passa pela trava, mas aponta para um caminho inexistente: o `initdb` falha com "Invalid argument" e a pasta padrão fica intacta (24 itens, hash igual). Não é achado.
- **`execFileSync('tasklist', ...)`:** o argumento é um inteiro (`parseInt` + `Number.isInteger` + `> 0`) e não há shell, então não há injeção. Testou um `tasklist.exe` falso no diretório atual: o Node **não** o usa e executa o `tasklist` real, pelo PATH.
- **Falso "vivo":** se o `tasklist` falhar, o processo conta como vivo e a subida para. Isso não destrói nada. O teste da trava viva (PID 10400, de outro cluster) foi recusado e o hash do pid ficou igual.
- **Sem regressão:**
  - `db:prova-rls` deu PROVA OK (`lida_auth` recusado com 28000);
  - `db:check` OK no estado normal;
  - `npm audit --audit-level=critical`: 0 vulnerabilidades.
- **Segredos e dado pessoal:** o diff não tem `.env`, URL com senha, e-mail, CPF nem chave. Só nomes de papéis e o texto do checklist.

## Ressalvas
| # | Sev. | Arquivo:linha | Problema | Correção sugerida | Bloqueia a OT? |
|---|---|---|---|---|---|
| R1 | baixa | `scripts/db.mjs:99-100` | **Falso "morto" com PID negativo.** Um backend em modo monousuário (`postgres --single`) grava o PID **negativo** na trava. A condição `pid > 0` cai para o `rmSync`. Reproduzido: trava `-5620`, com o `tasklist` mostrando `postgres.exe` vivo no PID 5620. O script imprimiu "Trava antiga removida" e apagou a trava de um Postgres vivo. Só a checagem de memória compartilhada do próprio Postgres ("pre-existing shared memory block is still in use") impediu a segunda instância. Cenário raro (sessão manual de recuperação), mas é o caso que a S3 queria evitar. | Usar `Math.abs(pid)` e tratar `pid === 0`/`NaN` como trava não reconhecida, sem apagar (avisar e mandar apagar à mão). Uma linha. | Não. Recomendado corrigir antes do merge. |
| R2 | baixa | `scripts/db.mjs:23-40` | **Plano B quando a pasta padrão ainda não existe.** Num clone novo, sem `.pgdata`, não há identidade, e `pastaReal` compara texto: UNC (`\\localhost\C$\...\.pgdata`) passa. Reproduzido: com `LIDA_PGPORT=5493`, o script inicializou o `.pgdata` "do projeto" pela grafia UNC, em outra porta. Em seguida, o modo padrão recusou subir porque o PID era de um Postgres vivo, e a trava ficou intacta. Efeito: só a configuração padrão é criada; nada é apagado. O `.pgdata` do Carlos já existe, então o caso não se aplica a ele hoje. | Quando a pasta não existir, comparar a identidade da pasta-pai mais o nome final (sem diferenciar maiúsculas no Windows). Ou recusar `LIDA_PGDATA` cujo pai tenha a mesma identidade do pai da pasta padrão e cujo nome seja `.pgdata`. | Não |
| R3 | baixa · informativa | `scripts/db.mjs:94-98`; `node_modules/embedded-postgres/dist/index.js:254` | No Windows, o `epg.stop()` do Ctrl+C usa `taskkill /pid ... /f /t` e mata o Postgres à força, o que normalmente deixa o `postmaster.pid` para trás. Com `LIDA_PGDATA`, cada nova subida de cluster de teste vai pedir "apague à mão", o que cria o hábito de apagar a trava à mão (inclusive no `.pgdata` real). **Não executou** o Ctrl+C: avaliado só pela leitura. Nos testes dele, o `pg_ctl stop` removeu a trava. | Documentar na OT/README que os clusters de teste param com `pg_ctl stop -D <pasta>`. Opcional: no `parar()`, chamar `pg_ctl stop -m fast` antes do `epg.stop()`. | Não |
| R4 | baixa · informativa | `scripts/db.mjs:84-85, 101` | O falso "vivo" é plausível na máquina do Carlos: o Postgres do CRM (5433) roda vários `postgres.exe`, e depois de reiniciar o notebook o PID velho pode ser reaproveitado por um deles. A falha é segura (a subida para), mas a mensagem diz "aponta para um Postgres vivo" e induz a investigar o banco errado. | Mensagem: "o PID pertence a um processo postgres; pode ser outro Postgres da máquina (ex.: o do CRM). Confira com `pg_ctl status -D .pgdata` antes de apagar." | Não |
| R5 | baixa · cosmético | `scripts/db.mjs:163` | Na cascata, a segunda linha imprime "Filiação indevida removida" mesmo quando o Postgres respondeu com WARNING de que a concessão não existia mais (o CASCADE anterior já tinha removido). O log diz que removeu algo que já tinha saído. | Reconsultar `pg_auth_members` depois de cada `REVOKE`, ou imprimir "removida (ou já removida pela cascata)". | Não |
| R6 | informativa | `scripts/db.mjs:84` | `tasklist` é resolvido pelo PATH, não por caminho absoluto. Testou que o diretório atual não é usado; risco só com o PATH adulterado, o que já daria controle total do ambiente. | Opcional: `path.join(process.env.SystemRoot, 'System32', 'tasklist.exe')`. | Não |

Nada disso vira risco novo para S2, S4 e S5. O parecer segue considerando a S2 (`pg_db_role_setting`) da mesma classe da S1: um `ALTER ROLE lida_app SET role = 'lida'` ou um `app.organizacao_id` plantado continua passando no `db:check`. A decisão é do Carlos, como já registrado.

## Testes executados (com saída)
| # | Comando / cenário | Resultado |
|---|---|---|
| 1 | Cluster novo na 5490 (`LIDA_PGDATA` na scratchpad, script original) | Sobe, "Postgres 17 da Lida em localhost:5490" |
| 2 | Plantio como `lida`: `GRANT pg_read_all_data TO lida_app WITH ADMIN OPTION`; `SET ROLE lida_app; GRANT pg_read_all_data TO lida_auth`; papel `x"; DROP ROLE lida_app; --` concedido ao `lida_dono`; `ponte` com ADMIN no `lida` faz `GRANT lida TO lida_dono GRANTED BY ponte`; `GRANT lida_app TO lida_dono`; `ALTER ROLE lida_auth REPLICATION` | Os 6 plantados |
| 3 | `db:check` com os 6 desvios | 6 FALHAs (REPLICATION + 5 filiações), **exit 1** |
| 4 | `pg_ctl stop` + nova subida do `db.mjs` | 5 "Filiação indevida removida"; 1 WARNING do Postgres na linha já removida pela cascata; subida concluída; `lida_app` existe; nenhum `rolreplication`; 0 filiações |
| 5 | `db:check` depois da subida | OK, **exit 0** |
| 6 | `db:prova-rls` (5490) | PROVA OK; `lida_auth` recusado com 28000 |
| 7 | Grafias NTFS (`::$INDEX_ALLOCATION`, `:$I30:$INDEX_ALLOCATION`, com `\` no final) contra a pasta padrão falsa com trava viva | Barradas ("andam juntos"), exit 1, hash da trava igual |
| 8 | `.pgdata\::$INDEX_ALLOCATION` | Passa pela trava; caminho inexistente; `initdb` falha; pasta padrão intacta |
| 9 | Modo padrão com trava de backend monousuário vivo (PID `-5620`) | **Apagou a trava** → R1; o Postgres recusou subir por memória compartilhada em uso |
| 10 | `tasklist.exe` falso no diretório atual + `execFileSync('tasklist')` | O Node usa o `tasklist` real (PATH); o diretório atual não é usado |
| 11 | Pasta padrão inexistente + `LIDA_PGDATA` UNC + porta 5493 | Passa e inicializa a pasta padrão em outra porta → R2 |
| 12 | Modo padrão com o cluster do item 11 vivo | Recusado: "aponta para um Postgres vivo (PID 10400)", exit 1, hash da trava igual |
| 13 | `npm audit --audit-level=critical` | 0 vulnerabilidades |
| 14 | Varredura do diff (senha, URL, e-mail, CPF, chave) e `git ls-files` (`.env`, pgdata, chaves) | Nada encontrado |
| 15 | Projeto | 5434 não tocada; hash do `postmaster.pid` do projeto igual; `git status` limpo; clusters 5490/5491/5493 parados (`pg_ctl status`: no server running) |

**Só por leitura (não executado):**
- Ctrl+C no Windows deixando a trava para trás (R3);
- reaproveitamento real de PID por um processo do CRM (R4: a lógica foi coberta pelo teste 12, com outro cluster);
- comportamento em Linux/macOS (o caminho fora do Windows retorna "vivo" logo depois do `process.kill`).

**Não repetiu** os testes que o Dev já tinha feito: a matriz de 12 desvios, as 20 grafias e os 4 cenários do `postmaster.pid`. Os testes acima complementam esses.

## Veredito
**RESULTADO: APROVADO COM RESSALVAS.**
- A OT-002 fecha a S1: `NOREPLICATION`, revogação idempotente com `GRANTED BY` + `CASCADE`, SQL só com identificadores escapados vindos do catálogo, e `db:check` denunciando filiação e REPLICATION.
- A OT-002 fecha a S3 no caso que importa: com `LIDA_PGDATA` definida o script nunca apaga a trava, e a pasta padrão por alias é barrada quando existe.
- As ressalvas são baixas e nenhuma bloqueia o merge nem as primeiras tabelas.
- Recomenda corrigir a **R1** (PID negativo, uma linha) nesta mesma OT, porque é exatamente o falso "morto" que a S3 queria evitar.
- Pela segurança, a OT-002 não precisa mais ser pré-requisito antes das primeiras tabelas. **S2, S4 e S5 continuam pré-requisitos**, conforme o parecer da OT-001, aguardando o Carlos.

## Tratamento das ressalvas (Dev, 01/12/2026)
Seção escrita pelo Dev, não pela segurança. A correção abaixo não foi revisada de novo pela `seguranca-lgpd`.

| # | Situação |
|---|---|
| R1 | **Corrigida** no commit seguinte ao `1fc97f9`: `Math.abs(pid)`; conteúdo ilegível ou zero não apaga a trava e manda conferir à mão. Testado em cluster temporário: PID negativo e positivo de um Postgres vivo recusados com a trava intacta; `abc`, vazio e `0` recusados; PID morto (positivo e negativo) e PID vivo de `node.exe` apagam a trava; `LIDA_PGDATA` definida nunca apaga. |
| R2 | **Aberta, aceita.** Só vale num clone novo, sem `.pgdata`, com `LIDA_PGDATA` em grafia UNC; nada é apagado. O `.pgdata` do Carlos já existe. Proposta ao Maestro: tratar junto com a próxima mudança do `db.mjs`. |
| R3 | **Aberta, informativa.** Os testes desta OT pararam os clusters com `pg_ctl stop -D <pasta>`. Falta documentar no README ou na OT (não alterado aqui, fora do escopo). |
| R4 | **Corrigida:** a mensagem agora diz que o PID é de um processo `postgres`, que pode ser de outro banco da máquina (ex.: o do CRM), e manda conferir com `pg_ctl status -D .pgdata`. |
| R5 | **Corrigida:** o texto passou a "removida (ou já removida pela cascata)". |
| R6 | **Não feita.** Informativa; risco só com o PATH adulterado. |
