# Relatório da noite — 14/12/2026

Escrito pelo Maestro por ordem do fundador ("siga sozinho até o fim da fila"). Nada foi rodado no `lida_dev` do Carlos nem na porta 5434; tudo só no cluster temporário (5499).

## Resumo
A fila inteira foi feita: OT-005c, N4 (OT-005d), Revisor no diff, aprovações do Carlos registradas e **merge da `noite-2026-12-08` na `main`** (commit `73e7afc`). Revisor **LIBERADO**; governança **LIBERADO PARA O FUNDADOR**; sem bloqueio. A suíte na `main` mesclada: **110 de 110**, exit 0, porta 5499 livre depois. Falta só o que é seu de manhã: o passo a passo do `lida_dev` (abaixo) e enviar as perguntas.

## O que foi feito (com evidência)
| Item | Resultado | Evidência |
|---|---|---|
| OT-005b (DEC-064 + M2) | Revisor LIBERADO, 108 de 108 | `docs/controle/qa/2026-12-14-OT-005b-revisor.md`, `-revisor-testes.txt` |
| OT-005c: aviso no `down.sql` da 005b (N1) e checklists | Feito; fora de `docs/` só 2 linhas de comentário | commit `63f9447`, `qa/2026-12-14-OT-005c-testes.txt` |
| OT-005d: N4 (`db:check` exige RLS ligada e forçada em `sis_fila_email`, com teste) | Feito, 110 de 110 | commit `8f3124b`, `qa/2026-12-14-OT-005d-testes.txt` |
| Revisor, 3ª passada (só o diff) | Devolveu **só por documentação** (os extratos que fiz omitiam R2 e M1); corrigi em `b6d6daa`; ele confirmou e passou a **LIBERADO** | `qa/2026-12-14-OT-005cd-revisor.md`, `-revisor-testes.txt` |
| Pareceres da `seguranca-lgpd` (OT-004, 005, 005b) em arquivo próprio | Feito, literais, com as erratas do Revisor | `qa/2026-12-08-OT-004-seguranca-lgpd.md`, `qa/2026-12-10-OT-005-seguranca-lgpd.md`, `qa/2026-12-14-OT-005b-seguranca-lgpd.md` |
| Q-054 e Q-055 | Incluídas nos `.docx` de `Lida_envio` (itens 24 e 10), com o motivo; backup dos originais na pasta temporária | `Perguntas-aminadabe.docx`, `Perguntas-juridico.docx` |
| Governança, parecer final | LIBERADO PARA O FUNDADOR, sem bloqueio | relato do agente; `estado.md` e `changelog.md` |
| Aprovações registradas | DEC-057 confirmada, E-OT-002 a 005 aprovados, merge autorizado: **DEC-068**, `ca290ed` | `decisoes.md`, `checklists/E-OT-00[2-5].md` |
| Varredura do diff `main..branch` por segredo ou dado real | Nada | feita pelo Maestro (chaves, CPF formatado, e-mails fora de domínio fictício, `.env` rastreado: só o `.env.example`) |
| Merge na `main` | `73e7afc`, sem conflito (`merge-tree` exit 0, árvore idêntica à da branch) | |
| Suíte na `main` mesclada | **110 de 110**, 9 arquivos, exit 0; `db:check` OK; 5499 livre depois | `docs/controle/qa/2026-12-14-merge-main-testes.txt` |

## O que ficou travado ou aberto (nada bloqueia o merge)
- **B8:** na máquina com CPU alta (57% a 100%) a suíte falha com erro intermitente no login (3 falhas em 4 execuções do DEV). Com CPU normal, 0 falhas em 5 (Revisor). Medir no servidor antes do deploy.
- **Antes da homologação:** prazo de purga da fila de e-mail (Pendência 10, LGPD, RISK-043), `VACUUM sis_fila_email` (N3), respostas da Q-054 (Aminadabe) e da Q-055 (jurídico).
- **Antes do 2º tenant ou do deploy:** R1 (**segundo cliente bloqueado**, DEC-061, RISK-039), R6, R7 do ADR-002, M1, M3 (alias `+tag`), B1 a B8 e N2, npm audit (RISK-042).
- **Nada é enviado de verdade:** não há canal de e-mail nem de SMS; o aviso de troca de contato fica na fila.
- **Sem tela** (fatia 5 não feita) e **sem cadastro de usuários por API ou seed**: contas do portal só nascem pelos auxiliares de teste.
- **Cosmético:** nos extratos da OT-005 e da 005b, a frase da errata aparece também logo depois do bullet "Como o Revisor registrou a chamada".

## Passo a passo do seu `lida_dev` (você roda; eu não toquei nele)
Antes de começar, saiba o seguinte:
- O `lida_dev` hoje **não foi migrado** (as migrações da Entrega 1 só rodaram em cluster temporário). Se for isso mesmo, **não existe conta para ligar**: o passo 4 só importa se você já tiver criado contas lá.
- A migração da OT-005b (`20261214000001_ot005b`) **apaga os avisos de telefone sem volta** e as contas do portal passam a exigir pessoa ligada. Por isso o backup do passo 1.
- Os comandos abaixo são os do repositório (`scripts/` e `apps/lida-api/package.json`). A consulta do passo 3 eu **não executei**, porque a 5434 está fora do meu alcance; se ela der erro de sintaxe, me chame.

1. **Backup.** Pare o banco (Ctrl+C no terminal do `npm run db`) e copie a pasta `.pgdata` da raiz do repositório para um lugar seguro (ex.: `C:\Users\Peniel\Documents\Lida_backup_pgdata_2026-12-15`). Só depois suba o banco de novo.
2. **Código.** `git checkout main`, `git pull`, `npm install`. No `.env`, confira que existem as cinco chaves do `lida-api` (`JWT_SECRET`, `JWT_REFRESH_SECRET`, `AUTH_SECRETS_KEY`, `AUTH_HMAC_KEY`, `LIDA_DADOS_KEY`), todas diferentes entre si. Para gerar cada uma: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Não cole as chaves em nenhum chat nem commit.
3. **S5 (objetos antigos do `lida`).** Com o banco de pé (`npm run db` aberto), liste o que no schema `public` de `lida_dev` não pertence ao `lida_dono`. Esperado: lista vazia.
   ```
   node --input-type=module -e "import 'dotenv/config'; import pg from 'pg'; const c=new pg.Client({host:'localhost',port:5434,user:'lida',password:process.env.PG_DEV_PASSWORD,database:'lida_dev'}); await c.connect(); console.log((await c.query(\"select n.nspname, c.relname, pg_get_userbyid(c.relowner) as dono from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and pg_get_userbyid(c.relowner)<>'lida_dono'\")).rows); await c.end()"
   ```
   Se vier algo, **pare** e me traga o resultado (passar o dono ou apagar, só se forem dados fictícios).
4. **Ligar contas a pessoas (só se já houver contas no `lida_dev`).** Toda conta admin, RH ou gestor precisa de uma linha em `rh_pessoas` com o `usuario_id` dela, criada na **mesma transação** da conta (o banco confere no fim da transação). Modelo: `criarUsuario` em `apps/lida-api/test/ajuda.ts` (linha 56). Contas sem pessoa não entram depois da migração. Se o `lida_dev` está vazio, pule este passo.
5. **Migrar.** `npm run migrar -w lida-api` (recusa quem não for `lida_dono` sem superusuário; aplica as 5 migrações).
6. **Passo do administrador.** `npm run db:donos-auth` (passa as 9 funções ao `lida_auth`). Enquanto não rodar, a troca de e-mail falha fechada, de propósito.
7. **Conferir.** `npm run db:check` deve terminar sem "FALHA" (agora também confere a RLS forçada da fila).
8. **Se algo der errado:** pare o banco e restaure a cópia do passo 1. Evite o `down.sql` da 005b: ele reabre o M2 (volta a guardar o telefone antigo) e exige o seu aval.

## O que precisa de você
1. Enviar `Perguntas-aminadabe.docx` e `Perguntas-juridico.docx` (`C:\Users\Peniel\Documents\Lida_envio`).
2. Rodar o passo a passo acima.
3. Decidir, antes da homologação, o **prazo de purga da fila** de e-mail (Pendência 10).
4. Conferir que o merge na `main` (`73e7afc`) é o que você esperava. Se quiser desfazer, é um `git revert -m 1 73e7afc`.
