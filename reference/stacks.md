# Stacks

## Preset pronto

| Preset | Arquivo | Conteúdo |
| :- | :- | :- |
| `nestjs-react` | `presets/nestjs-react.json` | NestJS + Prisma + Jest na API, React + Vite + TanStack Query + MSW + Vitest no web, zod nos contracts, pnpm workspaces. Estrutura em `estrutura.md`. |

## Outras stacks (o init gera o config seguindo o mesmo formato)

Mesma ideia: módulo de domínio → camadas → pastas com sufixo fixo, cada pasta com um dono.

| Stack | Layout por módulo | Contracts | Checagem da regra de dependência |
| :- | :- | :- | :- |
| typescript-node (Express/Fastify) | igual ao preset, sem `.module.ts`; DI manual em `shared/infrastructure/container/` | zod | dependency-cruiser |
| python | `src/modules/<modulo>/{domain,application,infrastructure,presentation}/` | pydantic | import-linter |
| java-kotlin | pacote `<base>.<modulo>.{domain,application,infrastructure,presentation}` | records | ArchUnit |
| csharp-dotnet | `Modules/<Modulo>/{Domain,Application,Infrastructure,Presentation}` | records | NetArchTest |
| go | `internal/<modulo>/{domain,app,infra,http}` | structs | go-arch-lint |
| php | `src/<Modulo>/{Domain,Application,Infrastructure,Presentation}` | DTOs | deptrac |

## Mocks no frontend

| Frontend | Mocks a partir dos contracts |
| :- | :- |
| react / nextjs / vue / svelte | MSW |
| angular | interceptor do HttpClient ou MSW |
| react-native | MSW (native) |

## Formatos de contrato

- **schema-lib**: schemas na lib de validação da stack (zod, pydantic…), tipos inferidos deles. Melhor para monorepo de uma linguagem só.
- **openapi**: `contracts/openapi.yaml` é a fonte da verdade; cada lado gera seus tipos.
- **protobuf** / **graphql**: arquivos `.proto` ou SDL; codegen em cada lado.
