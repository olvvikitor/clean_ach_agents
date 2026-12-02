# Estrutura de pastas (preset nestjs-react)

O código é organizado **por módulo de domínio** (`produtos`, `pedidos`, `clientes`…), e dentro de cada módulo **por camada**. Cada pasta tem um único dono, e é isso que permite os agentes trabalharem em paralelo sem se ver.

## Backend: `apps/api` (NestJS)

```
apps/api/src/
├── modules/
│   └── produtos/
│       ├── domain/                              ← domain-architect
│       │   ├── entities/produto.entity.ts
│       │   ├── value-objects/preco.vo.ts
│       │   ├── errors/produto-nao-encontrado.error.ts
│       │   ├── events/produto-criado.event.ts
│       │   ├── repositories/produto.repository.ts     (contrato: abstract class)
│       │   └── use-cases/criar-produto.use-case.ts    (contrato: abstract class + Input/Output)
│       ├── application/                         ← application
│       │   ├── services/criar-produto.service.ts      (implementa o use-case)
│       │   └── mappers/produto.mapper.ts
│       ├── infrastructure/                      ← infrastructure
│       │   ├── repositories/prisma-produto.repository.ts
│       │   ├── mappers/produto-prisma.mapper.ts
│       │   └── gateways/<servico-externo>.gateway.ts
│       ├── presentation/                        ← presentation
│       │   ├── controllers/produtos.controller.ts
│       │   ├── presenters/produto.presenter.ts
│       │   └── filters/produto-erros.filter.ts
│       ├── tests/
│       │   ├── domain/produto.entity.spec.ts               ← domain-architect
│       │   ├── application/criar-produto.service.spec.ts   ← application
│       │   ├── application/fakes/produto-repository.fake.ts
│       │   ├── infrastructure/prisma-produto.repository.spec.ts ← infrastructure
│       │   └── presentation/produtos.controller.spec.ts    ← presentation
│       └── produtos.module.ts                   ← integrator
├── shared/{domain,application,infrastructure,presentation}/<pasta>/*.ts
├── app.module.ts                                ← integrator
└── main.ts                                      ← integrator
apps/api/prisma/schema.prisma, migrations/       ← infrastructure
```

### Por que os contratos são `abstract class` e não `interface`

O DI do NestJS não injeta `interface` do TypeScript, porque ela some na compilação. Uma `abstract class` é TypeScript puro (o domínio continua sem importar nada do Nest) e serve de token de injeção:

```ts
// domain/repositories/produto.repository.ts  (domain-architect)
export abstract class ProdutoRepository {
  abstract salvar(produto: Produto): Promise<void>;
  abstract buscarPorId(id: string): Promise<Produto | null>;
}

// domain/use-cases/criar-produto.use-case.ts  (domain-architect)
export type CriarProdutoInput = { nome: string; precoEmCentavos: number };
export type CriarProdutoOutput = { id: string };
export abstract class CriarProdutoUseCase {
  abstract executar(input: CriarProdutoInput): Promise<CriarProdutoOutput>;
}

// application/services/criar-produto.service.ts  (application)
export class CriarProdutoService extends CriarProdutoUseCase {
  constructor(private readonly produtos: ProdutoRepository) { super(); }
  async executar(input: CriarProdutoInput) { /* ... */ }
}

// presentation/controllers/produtos.controller.ts  (presentation)
@Controller('produtos')
export class ProdutosController {
  constructor(private readonly criarProduto: CriarProdutoUseCase) {}
}

// produtos.module.ts  (integrator)
@Module({
  controllers: [ProdutosController],
  providers: [
    { provide: ProdutoRepository, useClass: PrismaProdutoRepository },
    {
      provide: CriarProdutoUseCase,
      useFactory: (repo: ProdutoRepository) => new CriarProdutoService(repo),
      inject: [ProdutoRepository],
    },
  ],
})
export class ProdutosModule {}
```

Assim **domain e application não importam NestJS**. Só presentation, infrastructure e o `.module.ts` conhecem o framework.

## Contratos: `packages/contracts`

```
packages/contracts/src/
├── produtos/
│   ├── produto.schema.ts            (zod: request, response, erros)
│   └── index.ts
└── index.ts
```

O controller valida com o schema (ex.: `nestjs-zod` ou um `ZodValidationPipe` em `shared/presentation/pipes/`). O frontend infere os tipos com `z.infer`.

## Frontend: `apps/web` (React + Vite)

```
apps/web/src/
├── modules/
│   └── produtos/
│       ├── api/produtos.api.ts              (cliente HTTP tipado pelos contracts)
│       ├── hooks/use-produtos.ts            (TanStack Query)
│       ├── components/produto-card.tsx
│       ├── pages/lista-produtos.page.tsx
│       ├── mocks/produtos.mock.ts           (handlers MSW gerados dos contracts)
│       ├── routes.tsx
│       └── tests/lista-produtos.test.tsx
├── shared/{components,hooks,lib,styles}/
├── mocks/{browser,handlers}.ts              ← integrator (junta os mocks dos módulos)
├── main.tsx, app.tsx, router.tsx            ← integrator
```

Componentes em kebab-case (`produto-card.tsx`), exportando `ProdutoCard`.

## Testes

- API: Jest (padrão do Nest). Arquivos `*.spec.ts` em `modules/<modulo>/tests/<camada>/`.
- Web: Vitest + Testing Library. Arquivos `*.test.tsx` em `modules/<modulo>/tests/`.

## Mudando o contrato de pastas

Edite `folderContract` no `.clean-arch/config.json`. Cada regra tem `owner` (papel do agente) e `pattern` (`*` = um segmento, `**` = qualquer profundidade, `{a,b}` = alternativas). Os trechos casados por `*` precisam ser kebab-case quando `naming` é `kebab-case`. Com `folderContractScope: "all"`, o contrato vale também para você e para a sessão principal, não só para os agentes.
