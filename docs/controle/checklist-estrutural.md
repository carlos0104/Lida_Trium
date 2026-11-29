# Checklist estrutural (trilha E) — DEC-031

Obrigatório para qualquer mudança em banco, migration, login, permissões, RLS, integração ou deploy. Substitui a revisão humana do Rafael. O Dev preenche, o Revisor confere, o **Carlos aprova**.

- Entrega / OT: · Commit: · Data:

## Dev preenche
- [ ] O que muda e por quê (2 linhas):
- [ ] Tabelas, rotas e permissões afetadas:
- [ ] Migration reversível ou com plano de volta descrito
- [ ] Toda tabela nova tem a coluna de tenant (`organizacao_id`, DEC-034) + política RLS
- [ ] Nenhum segredo, `.env` ou dado real no commit
- [ ] Rodou só em `lida_teste` / local

## Revisor confere (anexar saída)
- [ ] Teste: tenant A não lê tenant B
- [ ] Teste: gestor fora do escopo não abre pessoa (tela, URL e API)
- [ ] Teste: colaborador não vê dado de outro
- [ ] `seguranca-lgpd`: APROVADO / APROVADO COM RESSALVAS (ressalvas listadas)
- [ ] Suíte completa passando

## Deploy (só quando houver publicação)
- [ ] Snapshot da VPS e backup do banco do CRM feitos hoje
- [ ] Plano de rollback escrito e testado em teste
- [ ] Quem administra a VPS do CRM foi avisado (primeiro deploy)

## Aprovação
- [ ] **Carlos aprova** · data: · observações:
