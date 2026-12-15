# Riscos e problemas

| ID | Risco | Mitigação | Status |
|---|---|---|---|
| RISK-001 | Competir de frente com Senior, Gupy, Sólides | Nicho a partir da dor real da Peniel | Aberto |
| RISK-002 | Dados sensíveis (LGPD) | Privacy by design, DPIA, revisão jurídica antes do piloto | Aberto |
| RISK-003 | Escopo inflado | MVP fechado; tudo novo entra como "Proposto" | Aberto |
| RISK-005 | Integração subestimada | Conectores por arquivo primeiro | Aberto |
| RISK-006 | Ponto eletrônico (Portaria 671, REP-P) | Sem registro próprio; iPonto registra | Mitigado (DEC-017) |
| RISK-007 | Um único desenvolvedor e **nenhum revisor humano independente** (DEC-031) | Revisor em sessão separada (Opus na trilha E) + `seguranca-lgpd` obrigatório + checklist estrutural assinado pelo Carlos; revisão externa pontual (pentest/LGPD) antes de dados reais | Aberto |
| RISK-018 | A Lida roda na mesma VPS do CRM em produção | Snapshot da VPS e backup do CRM antes de cada publicação; quem administra a VPS é avisado antes do primeiro deploy | Aberto |
| RISK-009 | Piloto pequeno não representa o mercado | Validar também com a empresa do sócio | Aberto |
| RISK-014 | Gestores voltarem ao WhatsApp | Solicitação em 3 toques no celular; RH não aceita fora da Lida após a transição | Aberto |
| RISK-015 | Custo do código por SMS/WhatsApp no login | Sessão longa no app; código por e-mail como alternativa | Aberto |
| RISK-016 | Agentes de IA alterando o que já está em produção na VPS do CRM | Sem credencial de produção para agentes; deploy executado por humano; snapshot antes | Aberto |
| RISK-017 | Limite de uso do Claude Pro consumido com coordenação entre agentes | Trilhas P/F/E; só Maestro e Dev abertos no dia a dia | Aberto |
| RISK-019 | Validade jurídica da assinatura/ciência no app indefinida (PRD P2) | Q-040 a Q-042 ao jurídico antes da entrega 3; fornecedor externo só com decisão do fundador | Aberto |
| RISK-020 a RISK-028 | Riscos de documentos e ponto descritos no PRD Parte 2, §4 (`docs/produto/prd-v1-parte2.md`) | Mitigações no PRD; viram linhas próprias aqui quando a Parte 2 for aprovada | Aberto (PRD P2 aguardando aprovação) |
| RISK-029 | Colaborador sem e-mail pressiona por atalho inseguro de login (ADR-002) | R11 proíbe os atalhos; código de ativação entregue pelo RH antes do piloto (DEC-035); Q-043 | Aberto |
| RISK-030 | Celular compartilhado em obra com sessão de 30 dias | "Sair" que revoga no servidor, "Meus aparelhos", RH encerra sessões; P6 antes de dado real | Aberto |
| RISK-031 | Tomada de conta pela troca do e-mail/destino do código, inclusive entre tenants | 2FA recente, derruba sessões, avisa o destino antigo; só o titular troca com filiação em outro tenant (R7) | Aberto |
| RISK-032 | API comprometida grava outro `app.usuario_id` e anula a política restritiva e o gatilho de `sis_membros` | Limite aceito (P16); revisão externa de segurança antes de dado real (RISK-007) | Aberto |
| RISK-033 | Chaves de autenticação só em `.env` no notebook, sem cofre nem rotação | Quatro chaves separadas, validadas no `env.ts`; cofre e rotação antes da homologação | Aberto |
| RISK-034 | IP e dispositivo em auditoria imutável por 5 anos sem base legal/retenção validadas | P12 e R18 antes do primeiro dado real; menção no aviso de privacidade | Aberto |
| RISK-035 | Ouvidoria herdar a captura de IP da base (DEC-029) | Helpers com opção de não gravar IP (R19); ADR próprio da ouvidoria | Aberto |
| RISK-036 | Superusuário no banco local esconde erro de RLS | Primeira OT da Entrega 1: `lida_dono` sem superusuário e `db-check` ampliado (ADR-002) | Aberto |
| RISK-037 | Assinatura negada: o RH controla o código que cria ou troca o PIN (parecer P2, A1) | Registro e recibo do código, aviso de troca, marca nas assinaturas seguintes; a decidir antes de aprovar o PRD P2 | Aberto |
| RISK-038 | Bloqueio malicioso do PIN por quem sabe o CPF do colega (parecer P2, A3) | Contadores separados e bloqueio temporário; a decidir | Aberto |
| RISK-039 | **Segundo cliente (bloqueado, DEC-061):** o RH de uma organização pode entrar como colaborador em outra (achado R1), porque o CPF reaproveita a identidade e o destino do código | Não cadastrar segundo cliente até desenhar a troca do destino do código (R7 do ADR-002) e passar pela trilha E | **Bloqueio ativo** |
| RISK-040 | O RH cadastra como contato de um colaborador um e-mail ou telefone próprio que a Lida não conhece e entra como essa pessoa (a DEC-060 só barra contatos de usuários do portal) | Auditoria do cadastro e das trocas de contato; avaliar confirmação no destino junto com o R7 do ADR-002 | Aberto |
| RISK-041 | Antes de ir ao servidor: funções do `lida_auth` abertas ao `lida_app` inteiro (R6) e limites por IP viram limite global atrás do proxy (R7 do Revisor) | Resolver na trilha E antes do primeiro deploy (DEC-063) | Aberto |
| RISK-042 | **Pendência do deploy (DEC-067):** 4 vulnerabilidades altas no `npm audit`, em pacotes da CLI do Prisma | Manter o 6.19.3; imagem de produção sem a CLI; reavaliar o audit antes do primeiro deploy | Aberto (antes do deploy) |
| RISK-043 | **LGPD, fila de e-mail (Pendência 10 da OT-005, Revisor 14/12):** o e-mail antigo do aviso de troca fica em `sis_fila_email` sem organização nem pessoa, e o `destino` de itens concluídos não é limpo; números apagados na OT-005b ainda existem em linhas mortas/WAL/backups até o `VACUUM` (N3). Proposto pela Governança, confirmado pelo Maestro em 14/12 | Fundador decide o prazo de purga antes da homologação; `VACUUM sis_fila_email`; `db:check` conferir a RLS forçada da fila (N4) | Aberto (antes da homologação) |
| RISK-044 | **Resíduos do contato (M3, B2/N2 do Revisor):** alias `rh+tag@` do login passa; o RH no escopo, direto no banco, religa a conta do portal de um gestor a outra pessoa. Sem rota da API que mexa em `usuario_id`. Proposto pela Governança, confirmado pelo Maestro em 14/12 | R7 (destino confirmado pelo titular) antes de assinatura e ciência; desenho do R6 | Aberto (antes do 2º tenant/deploy) |
