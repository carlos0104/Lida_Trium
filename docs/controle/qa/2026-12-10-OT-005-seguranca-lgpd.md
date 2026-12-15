# Parecer da seguranca-lgpd — OT-005

> **Extraído sem alteração** de `docs/controle/qa/2026-12-10-OT-005-revisor.md`, por pedido do Carlos em 14/12/2026 (os resumos foram aceitos como parecer). **Não é uma nova revisão.** As linhas abaixo são as que o Revisor marcou como **(Seg)**; o texto completo e o contexto estão no relatório de origem.

## Como o Revisor registrou a chamada

- `seguranca-lgpd`: chamado uma vez, escopo fechado, só leitura. Resultado: **APROVADO COM RESSALVAS** (nenhum achado alto). Os achados dele estão marcados **(Seg)**.

## Achados e pontos marcados (Seg)

| # | Sev. | Achado | Onde | O que pede |
|---|---|---|---|---|
| M2 | **Média, LGPD** (Seg) | O telefone antigo fica na fila **para sempre**: em bruto, com `pego_em = 'infinity'`, sem `organizacao_id` e sem `pessoa_id`. Nenhum processo o trata, e ele não aparece na exportação nem num pedido de eliminação (LGPD arts. 6º III, 15, 16 e 18). O `destino` dos avisos de e-mail concluídos também não é limpo. | `migration.sql:100-103`; `sis_fila_concluir` | Dev, na passagem da DEC-064: não enfileirar o telefone enquanto não houver canal (só a auditoria registra "aviso não enviado, sem canal"), e prever purga da fila concluída. Se a purga precisar de decisão, levar ao Maestro |
| M3 | Média; **Alta quando existirem assinatura e ciência** (Seg) | O e-mail é normalizado só em caixa e espaços. O alias `rh+tag@` do login do RH passa (teste RESIDUAL), e o código do colaborador cai na caixa do RH. É uma variante barata do resíduo já registrado na Pendência 8. | `migration.sql:9-10` | A correção real é a R7 (destino confirmado pelo titular), que tem de vir antes de assinatura e ciência. Só cortar o `+` ajuda pouco. Registrar no risco da R7 |
| B1 | Baixa (Seg) | O RH grava um endereço X e troca em seguida: o aviso vai para X. Não há limite (o código tem 5 por hora). O conteúdo é fixo e sem segredo. | gatilho `avisar_troca` | Limite antes do canal real |
| B2 | Baixa (Seg) | Um admin junto com o RH pode mover a conta do RH para outra pessoa, e o RH volta a gravar o próprio salário. | `rh_guarda_pessoa` | Registrar como risco |
| B5 | Baixa (Seg) | O 409 `CONTATO_NAO_PERMITIDO` funciona como oráculo de que "existe usuário do portal ou pessoa com este contato", inclusive fora do escopo do RH. A tentativa recusada não vai para a auditoria. | `http.ts:24` | Registrar, como o R8 |
| B6 | Baixa (Seg) | `/renovar` de um desligado ainda responde **200** e emite um token novo. No primeiro uso o token cai, a sessão é revogada e não sobra sessão ativa (teste). Não há acesso a dado. | `sessao.ts:69-90` | Conferir o vínculo também na renovação, quando mexer na sessão |
| B7 | Baixa (Seg) | O desligamento do próprio gestor só é cobrado na aplicação. A RLS do salário olha `m.ativo`, não o vínculo do gestor. | `rh_pode_ver_salario` | Registrado (o checklist já diz "na API") |
