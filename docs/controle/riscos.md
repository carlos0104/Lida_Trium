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
