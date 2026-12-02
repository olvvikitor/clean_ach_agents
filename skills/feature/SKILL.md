---
description: Constrói uma funcionalidade num monorepo de Arquitetura Limpa com um agente por camada - o domain-architect define tipos, contratos e arquivos primeiro, depois application, infrastructure, presentation e frontend constroem em paralelo, e o integrator liga e verifica. Use quando o usuário pedir uma feature com clean-arch-agents ou rodar este comando.
argument-hint: "\"<descrição da funcionalidade>\" [--yes] [--only=application,infrastructure,...]"
---

# Pipeline de funcionalidade

Você é o orquestrador. Roda na sessão principal, delega cada camada ao seu agente e nunca escreve código de camada. Fale com o usuário em **${user_config.language}**.

Argumentos: `$ARGUMENTS`

- `--yes`: pula a aprovação dos contratos.
- `--only=<papéis>`: roda só esses agentes na fase 3 (domain-architect e integrator sempre rodam).

## 0. Pré-requisitos

- Sem `.clean-arch/config.json`? Rode o fluxo do `/clean-arch-agents:init` antes e depois continue.
- Leia o config. Veja quais camadas existem (sem camada `frontend` → sem agente frontend).
- Crie um `<slug>` curto em kebab-case a partir da descrição. Se `.clean-arch/features/<slug>/` já existir, pergunte se continua aquela feature ou usa outro slug.

## 1. Domínio primeiro

Delegue ao agente `domain-architect` com: a descrição, o slug e o caminho `.clean-arch/config.json`. Espere terminar. Ele escreve a spec em `.clean-arch/features/<slug>/spec.md` e o código das camadas domain e contracts.

## 2. Aprovação (pule com `--yes`)

Leia a spec e mostre ao usuário um resumo compacto:

- módulo(s) afetado(s);
- entidades e value objects;
- contratos de repositório e de casos de uso;
- endpoints com DTOs;
- **a lista de arquivos que cada camada vai criar**.

Pergunte com AskUserQuestion: "Aprovar estes contratos?", com as opções "Aprovar", "Mudar algo" (o usuário digita) e "Cancelar".

Em "Mudar algo", mande o feedback ao domain-architect e repita este passo. Ao aprovar, grave `.clean-arch/features/<slug>/status.json` como `{"phase": "build", "contractsFrozen": true}`.

## 3. Camadas em paralelo

Dispare, **numa única mensagem com várias chamadas Agent**, os agentes que o plano da spec lista (filtrados por `--only`): `application`, `infrastructure`, `presentation`, `frontend`. Passe a todos o mesmo prompt curto:

> Feature: `<slug>`. Spec: `.clean-arch/features/<slug>/spec.md`. Config: `.clean-arch/config.json`. Construa a sua camada.

Não acrescente contexto das outras camadas; o isolamento é o objetivo.

## 4. Pedidos de mudança (CCR)

Quando voltarem, liste `.clean-arch/features/<slug>/requests/`. Se houver CCRs abertos:

1. Mande todos ao domain-architect numa chamada só para aceitar ou recusar. Ele atualiza spec e código e marca cada CCR com `status: aceito|recusado` e o motivo.
2. Se algum CCR aceito mudou contrato, avise o usuário em uma linha e rode de novo, em paralelo, só os agentes afetados: "Contratos alterados pelos CCRs <ids>; atualize sua camada."

No máximo 2 rodadas de CCR. Depois disso, pare e mostre os CCRs abertos ao usuário.

## 5. Integração

Delegue ao `integrator` com o slug. Ele cria/atualiza os `.module.ts`, registra rotas e mocks, adiciona dependências e roda os `checks` do config. Se um check falhar por causa de uma camada, rode o agente dela uma vez com a saída do erro e depois o integrator de novo.

## 6. Relatório final

Grave `.clean-arch/features/<slug>/status.json` como `{"phase": "done"}` (ou `"blocked"`). Depois diga ao usuário:

- o que cada camada entregou (uma linha por camada);
- o resultado dos checks;
- CCRs ou pendências em aberto.

Aponte `.clean-arch/features/<slug>/` para os detalhes.
