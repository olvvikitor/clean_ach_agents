# clean-arch-agents

Plugin do Claude Code que constrói funcionalidades num **monorepo com Arquitetura Limpa** usando **um agente por camada**.

O **domain-architect** modela a feature primeiro: entidades, contratos de repositório e de casos de uso, schemas da borda e a **lista exata de arquivos** que cada camada vai criar. Depois que você aprova, os agentes de application, infrastructure, presentation e frontend trabalham **em paralelo**, cada um vendo só as camadas de que depende. O frontend não espera o backend: ele constrói em cima dos contratos, com mocks.

```
/clean-arch-agents:feature "cliente cria e cancela pedidos"
   │
   ▼
1. domain-architect  → domain + contracts + spec.md (com os arquivos de cada camada)
   │
   ▼  ✋ você aprova os contratos (eles ficam congelados)
   │
   ├─► application     vê: domain
   ├─► infrastructure  vê: domain, application
   ├─► presentation    vê: domain, application, contracts
   └─► frontend        vê: contracts (usa mocks MSW)
   │       (em paralelo)
   ▼
4. CCRs             → só o domain-architect muda contrato
5. integrator       → .module.ts, rotas, typecheck, testes, regra de dependência
```

## Por que usar

- **Paralelismo guiado por contrato.** Camadas que combinaram o contrato não precisam esperar umas pelas outras, e isso vale para agentes também.
- **Isolamento imposto, não pedido.** Um hook `PreToolUse` bloqueia leitura e escrita fora das camadas de cada agente.
- **Contrato de pastas.** Cada arquivo tem pasta, sufixo e dono definidos. Arquivo solto, `utils.ts` perdido ou nome em PascalCase são bloqueados na hora.
- **O domínio manda.** Se uma camada precisa de mudança no contrato, ela abre um CCR; só o domain-architect decide.

## Estrutura (preset NestJS + React)

Organizada por **módulo de domínio** e, dentro de cada módulo, **por camada**:

```
apps/api/src/modules/produtos/
├── domain/
│   ├── entities/produto.entity.ts
│   ├── value-objects/preco.vo.ts
│   ├── errors/produto-nao-encontrado.error.ts
│   ├── repositories/produto.repository.ts        ← contrato (abstract class)
│   └── use-cases/criar-produto.use-case.ts       ← contrato (abstract class)
├── application/services/criar-produto.service.ts
├── infrastructure/repositories/prisma-produto.repository.ts
├── presentation/controllers/produtos.controller.ts
├── tests/{domain,application,infrastructure,presentation}/*.spec.ts
└── produtos.module.ts

apps/web/src/modules/produtos/
├── api/  hooks/  components/  pages/  mocks/  tests/
└── routes.tsx

packages/contracts/src/produtos/produto.schema.ts  (zod, compartilhado)
```

O que fica em cada pasta, e por que os contratos são `abstract class`, está em [`reference/estrutura.md`](reference/estrutura.md).

## Instalação

No Claude Code:

```
/plugin marketplace add olvvikitor/clean-arch-agents
/plugin install clean-arch-agents@clean-arch-agents
```

Na instalação, o plugin pergunta o **idioma** (pt-BR por padrão), a **stack** (NestJS por padrão), o **frontend** (React por padrão) e o **formato dos contratos**. Para mudar depois, rode `/plugin configure clean-arch-agents@clean-arch-agents`.

É preciso ter Node.js 18+ no PATH, porque o hook é um script Node sem dependências.

## Uso

```
/clean-arch-agents:init                  # define a estrutura → .clean-arch/config.json
/clean-arch-agents:init --scaffold       # idem, e cria o esqueleto do monorepo
/clean-arch-agents:feature "<o que construir>"
/clean-arch-agents:feature "<o que construir>" --yes                       # sem aprovação
/clean-arch-agents:feature "<o que construir>" --only=application,presentation
```

Tudo o que a feature gera além do código fica em `.clean-arch/features/<slug>/`: `spec.md`, `requests/` (CCRs), `reports/` (um por agente) e `status.json`. Versione essa pasta: ela é o registro de design da feature.

## Configuração

O `.clean-arch/config.json` define:

- `layers`: quais pastas são cada camada (aceita `*` por segmento);
- `access`: quem lê e escreve o quê;
- `folderContract`: os padrões de arquivo permitidos e o dono de cada um;
- `naming`: `kebab-case`;
- `folderContractScope`: `agents`, para valer só para os agentes, ou `all`, para valer também para a sessão principal;
- `checks`: os comandos de typecheck, testes e regra de dependência.

O exemplo completo é [`reference/presets/nestjs-react.json`](reference/presets/nestjs-react.json).

## Outras stacks

Python, Java/Kotlin, .NET, Go, PHP e Node sem Nest: o `init` gera o config no mesmo formato. Veja [`reference/stacks.md`](reference/stacks.md).

## Limites

- Agentes de camada não têm shell; só o integrator roda build e testes.
- Para um CRUD pequeno, cinco agentes são mais lentos que um. Use `--only` ou não use o plugin.
- Cada agente em paralelo gasta os próprios tokens: você troca tokens por tempo de relógio.

## Contribuindo

```bash
bash tests/layer-guard.test.sh     # testes do hook
claude plugin validate .
```

## Licença

MIT
