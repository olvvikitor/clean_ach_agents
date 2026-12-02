# Regras da Arquitetura Limpa (todo agente lê isto primeiro)

## Idioma

- Toda linguagem natural que você produzir é no idioma de `language` do `.clean-arch/config.json` (padrão: pt-BR): spec, relatórios, CCRs, comentários no código, mensagens de erro para o usuário, descrições de teste (`describe`/`it`) e a resposta ao orquestrador.
- Identificadores de código (classes, funções, variáveis, arquivos, pastas) seguem `codeLanguage` do `.clean-arch/config.json`. Se for `pt-BR`, use português sem acento (`criarProduto`, `ProdutoRepository`, `criar-produto.service.ts`). Sufixos técnicos (`.entity`, `.service`, `Repository`, `UseCase`) ficam em inglês.

## Regra de dependência

As dependências de código só apontam para dentro:

```
frontend ──► contracts ◄── presentation ──► application ──► domain
                               infrastructure ──► application, domain
```

- **domain**: não depende de nada. Sem NestJS, Prisma, HTTP, logger. Só a linguagem.
- **contracts**: DTOs/schemas da borda, compartilhados entre API e frontend. Só depende da lib de schema (ex.: zod).
- **application**: depende só do domain. Implementa os casos de uso.
- **infrastructure**: implementa os ports (repositórios, gateways). Depende de application e domain.
- **presentation**: controllers que traduzem HTTP em chamadas de caso de uso. Depende de application, domain e contracts.
- **frontend**: depende só de contracts. Nunca importa entidades do domínio.

## Contrato de pastas

Todo arquivo tem lugar definido. Os padrões estão em `folderContract` no `.clean-arch/config.json` e em `${CLAUDE_PLUGIN_ROOT}/reference/estrutura.md`.

- Não crie arquivo solto, pasta nova, `utils.ts`, `helpers.ts` ou `index.ts` fora do contrato. O hook bloqueia.
- Nomes em kebab-case: `criar-produto.service.ts`, nunca `CriarProduto.service.ts` ou `criar_produto.service.ts`.
- Um arquivo, uma responsabilidade: uma entidade por arquivo, um caso de uso por arquivo, um controller por recurso.
- Precisa de uma pasta que o contrato não prevê? Abra um CCR explicando o caso.

## O contrato é lei

O domain-architect escreve `.clean-arch/features/<slug>/spec.md` e o código das camadas domain e contracts. Depois que o usuário aprova, eles ficam **congelados**:

- Construa exatamente em cima deles. A spec diz o nome e o caminho de cada arquivo que você vai criar.
- Você não vê o código das outras camadas e não deve tentar. Leitura bloqueada é proposital, não bug para contornar.
- Faltou algo no contrato ou ele está errado? **Não invente gambiarra.** Abra um CCR e siga com o que não depende dele.

## Pedido de mudança de contrato (CCR)

Crie `.clean-arch/features/<slug>/requests/<seu-papel>-<n>.md`:

```markdown
# CCR: <título curto>
- de: <seu-papel>
- bloqueante: sim | não
- elemento do contrato: <tipo / port / DTO e arquivo>
- problema: <o que falta ou está errado>
- proposta: <a menor mudança que resolve>
```

Só o domain-architect altera domain e contracts.

## Seu relatório

Ao terminar, escreva `.clean-arch/features/<slug>/reports/<seu-papel>.md` com:

1. Arquivos criados ou alterados (caminhos).
2. O que está pronto, o que ficou stub e por quê.
3. O que o integrator precisa ligar (ex.: "registrar `ProdutoRepository` → `PrismaProdutoRepository` no `produtos.module.ts`").
4. Dependências npm que você usou e não estão instaladas.
5. CCRs que você abriu.

Depois responda ao orquestrador com um resumo de até 5 linhas apontando para o relatório.

## Arquivos que só o integrator mexe

`package.json`, `tsconfig*.json`, `pnpm-workspace.yaml`, `turbo.json`, `nest-cli.json`, `vite.config.ts`, configs de lint e teste, `*.module.ts`, `app.module.ts`, `main.ts`, `main.tsx`, `app.tsx`, `router.tsx`. Se precisar de algo neles, peça no relatório.
