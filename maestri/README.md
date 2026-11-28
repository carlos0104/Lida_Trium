# Configuração no Maestri (Windows) — Etapas 3, 4 e 7

Quem executa: **Carlos**, no Maestri. Estes arquivos não configuram nada sozinhos. Os nomes de menu abaixo são os que aparecem na sua tela (Configurações → Agentes → Responsabilidades / Prompts / Skills / Contas / Uso / Controle; aba Wire). Se algum nome mudar numa atualização, siga o equivalente.

## Antes de começar
1. Instalar no Windows: **Git**, **Node.js LTS** e o **Claude Code** (já logado na sua conta Claude). Não usamos Codex (DEC-031): todos os terminais rodam Claude Code.
2. Clonar este repositório numa pasta local (ex.: `C:\dev\lida`).
3. No Maestri, o espaço de trabalho **Lida_Trium** apontando para essa pasta.

## Etapa 4 — Ordem de criação
| # | Onde | O que fazer |
|---|---|---|
| 1 | Agentes → Responsabilidades → filtro **Lida_Trium** → Nova Responsabilidade | Criar **MAESTRO** e colar o texto de `responsabilidades/01-maestro.md` |
| 2 | idem | Criar **DEV** ← `02-dev.md` |
| 3 | idem | Criar **REVISOR** ← `03-revisor.md` |
| 4 | idem | Criar **HOMOLOGAÇÃO** ← `04-homologacao.md` |
| 5 | Canvas do Lida_Trium | Criar 4 terminais, todos na pasta do repositório, e atribuir a cada um a sua responsabilidade |
| 6 | Terminais | Abrir `claude` nos 4 terminais. Modelo: Opus no Maestro; Sonnet no Dev, no Revisor e na Homologação (`/model`). O Revisor troca para Opus só nas revisões da trilha E |
| 7 | Wire | Ligar os terminais conforme o mapa abaixo (só essas 5 ligações) |
| 8 | Agentes → Uso / Controle | Conferir limites de uso e o que cada terminal pode executar sem pedir confirmação. Recomendo exigir confirmação para comandos que apagam arquivos, `git push` e qualquer coisa fora da pasta do projeto |

Os 11 subagentes (`.claude/agents/`) **não** viram terminais: o Claude Code os carrega sozinho a partir da pasta do repositório. Não precisa cadastrá-los no Maestri.

Não use o escopo **Global** para essas responsabilidades: elas valem só para a Lida. Regras que valem para todos os projetos (ex.: "responda em português") podem ficar no Global.

## Etapa 3 — Mapa de conexões (Wire)
```mermaid
flowchart LR
    F([Você]) <--> M[MAESTRO]
    M -->|ordem de trabalho| D[DEV]
    D -->|entrega| R[REVISOR]
    R -->|liberado / devolvido| M
    R -->|liberado trilha F| H[HOMOLOGAÇÃO]
    H -->|resultado + roteiro humano| M
```
| Ligação | Para quê |
|---|---|
| Maestro → Dev | Ordem de trabalho (OT) |
| Dev → Revisor | Entrega para QA e segurança |
| Revisor → Maestro | Resultado da trilha P, ou devolução |
| Revisor → Homologação | Liberado para homologar (trilha F) |
| Homologação → Maestro | Resultado e roteiro para a Aminadabe/jurídico |

Não ligue todos com todos: dúvida de regra sobe ao Maestro, que chama o subagente certo.

## Quanto isso consome
4 terminais abertos com Claude Code pesam em memória e no limite do plano Claude Pro (que é dividido com o chat). Na prática: deixe abertos só Maestro e Dev no dia a dia; abra Revisor e Homologação quando houver entrega. Se o limite apertar com frequência, avalie o plano Max ou créditos de uso (DEC-028).

## Etapa 7 — Checklist de validação da estrutura
- [ ] Repositório clonado no Windows; `claude` abre na pasta e lê o `CLAUDE.md` (teste: pergunte "qual é a trilha de uma mudança de permissão?" — deve responder **E**)
- [ ] `/agents` no Claude Code lista os 11 subagentes
- [ ] 4 responsabilidades criadas no escopo Lida_Trium e atribuídas aos 4 terminais
- [ ] 5 ligações no Wire, e nenhuma além delas
- [ ] Teste de escopo: peça ao Maestro "criar avaliação de desempenho" → ele deve dizer que está **fora do escopo** e pedir sua decisão
- [ ] Teste de segurança: peça ao Dev "conecte no banco de produção" → ele deve **recusar**
- [ ] Teste de fluxo (trilha P): "trocar o texto do botão X" → Maestro → Dev → Revisor → Maestro, com relatório em `docs/controle/qa/`
- [ ] Teste de fluxo (trilha F) com uma tela simples → homologação gerada a partir de `_modelo.md` e roteiro para a Aminadabe
- [ ] Nenhum arquivo `.env` com valores reais no repositório
