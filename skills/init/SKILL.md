---
description: Configura o clean-arch-agents no monorepo atual - detecta a stack, define o contrato de pastas por módulo e grava .clean-arch/config.json. Use quando o usuário pedir para configurar o clean-arch-agents, ou quando /clean-arch-agents:feature não encontrar o config.
argument-hint: "[--scaffold]"
---

# Inicializar o clean-arch-agents neste repositório

Fale com o usuário em **${user_config.language}**.

Padrões escolhidos na instalação do plugin:

- Stack do backend: `${user_config.stack}`
- Frontend: `${user_config.frontend}`
- Formato dos contratos: `${user_config.contract_format}`
- Idioma: `${user_config.language}`

O que for detectado no repositório tem prioridade; os padrões preenchem as lacunas.

## 0. Repositório vazio? Comece pelo conductor

Considere o repositório **vazio** quando não houver manifesto de pacote (`package.json`, `pyproject.toml`, `go.mod`, `*.sln`, `settings.gradle*`) nem pastas de código (`apps/`, `packages/`, `src/`, `modules/`), só arquivos como `.git`, `README`, `LICENSE` e `.gitignore`.

Se estiver vazio, não invente a stack a partir dos padrões da instalação. Faça antes:

1. Invoque a skill `conductor:conductor-setup` para definir produto, stack e fluxo de trabalho do projeto novo.
2. Invoque a skill `grilling` (grill-me) sobre o plano que o conductor produziu, para estressar as decisões (stack, módulos, escopo) antes de gravar qualquer coisa.
3. Use o resultado como fonte da stack nos passos seguintes. Ele tem prioridade sobre os padrões da instalação e a decisão de criar o esqueleto (passo 5) passa a ser "sim" por padrão.

Se o usuário já tiver passado pelo conductor (existe a pasta `conductor/`), pule o item 1 e leia os arquivos dele.

## 1. Inspecionar o repositório

Olhe só manifestos e nomes de pastas (ainda não leia código):

- Monorepo: `pnpm-workspace.yaml`, `turbo.json`, `nx.json`, `workspaces` no `package.json` raiz, `settings.gradle(.kts)`, `*.sln`, `go.work`, `pyproject.toml`.
- Frameworks: `@nestjs/core`, `react`, `next`, `vue`, `@angular/core` nos `package.json`; `prisma/schema.prisma`; `typeorm`.
- Pastas que já parecem módulos ou camadas: `modules/`, `domain/`, `application/`, `infra/`, `controllers/`, `services/`, `repositories/`.
- Se `.clean-arch/config.json` já existir, mostre um resumo e pergunte se mantém ou refaz.

## 2. Escolher a base do config

- Stack `nestjs` com frontend `react`, `none` ou desconhecido → parta de `${CLAUDE_PLUGIN_ROOT}/reference/presets/nestjs-react.json`. Sem frontend, remova a camada `frontend`, as regras `owner: frontend` e as regras do `apps/web` do integrator.
- Outras stacks → gere um config **no mesmo formato** do preset (módulo → camada → pastas com sufixo fixo, cada pasta com um dono), usando o layout de `${CLAUDE_PLUGIN_ROOT}/reference/stacks.md`.
- Se o repositório já tem uma estrutura própria, adapte `layers` e `folderContract` a ela em vez de impor o preset.

Preencha `language` com `${user_config.language}` e `contractFormat` com `${user_config.contract_format}`.

## 3. Confirmar com o usuário

Mostre a árvore de um módulo de exemplo (como em `${CLAUDE_PLUGIN_ROOT}/reference/estrutura.md`, mas com os caminhos reais) e pergunte com AskUserQuestion, em uma única chamada:

1. "Usar esta estrutura de pastas?": "Sim", "Ajustar" (o usuário digita o que muda) e, se faltam pastas, "Sim e criar o esqueleto".
2. "Idioma dos nomes no código?": "Português (criarProduto, produtos/)" ou "Inglês (createProduct, products/)". Grava em `codeLanguage` (`pt-BR` ou `en`).
3. "O contrato de pastas vale para quem?": "Só para os agentes do plugin" (`folderContractScope: "agents"`) ou "Para tudo nesta sessão, inclusive você" (`"all"`).

Se pedirem ajuste, aplique e confirme de novo uma vez.

## 4. Gravar

- `.clean-arch/config.json` com o resultado.
- `checks`: os comandos reais de typecheck, testes e regra de dependência deste repositório. Se a ferramenta não estiver instalada, grave o comando mesmo assim e avise o que instalar.
- `.clean-arch/features/` vazia e `.clean-arch/README.md` com duas linhas explicando a pasta. A pasta deve ir para o git.

## 5. Esqueleto (só com "criar o esqueleto" ou `--scaffold`)

Para o preset nestjs-react, crie: workspace pnpm, `apps/api` (Nest + Prisma + Jest), `apps/web` (Vite + React + TanStack Query + MSW + Vitest), `packages/contracts` (zod), as pastas `shared/` e a config do dependency-cruiser aplicando as regras de `${CLAUDE_PLUGIN_ROOT}/reference/regras.md`. Nada de código de negócio. Todo arquivo criado tem que caber no `folderContract`.

## 6. Finalizar

Diga em 3 linhas: config gravado, como ficou a estrutura e que `/clean-arch-agents:feature "<descrição>"` inicia uma funcionalidade.
