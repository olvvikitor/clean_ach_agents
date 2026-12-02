# Stack conventions

Used by the init skill to propose a layout and a dependency-rule checker, and by the layer agents for idioms. Paths are suggestions; the project's `.clean-arch/config.json` always wins.

| Stack | Suggested layout | Contracts (schema-lib) | Dependency-rule checker |
| :- | :- | :- | :- |
| typescript-node | `packages/domain`, `packages/contracts`, `packages/application`, `packages/infrastructure`, `apps/api`, `apps/web` | zod | dependency-cruiser or eslint-plugin-boundaries |
| python | `packages/domain`, `packages/contracts`, `packages/application`, `packages/infrastructure`, `apps/api` (uv workspace) | pydantic | import-linter |
| java-kotlin | Gradle modules `domain`, `contracts`, `application`, `infrastructure`, `api` | records / Jackson DTOs | ArchUnit |
| csharp-dotnet | Projects `Domain`, `Contracts`, `Application`, `Infrastructure`, `Api` in one `.sln` | records | NetArchTest |
| go | `internal/domain`, `pkg/contracts`, `internal/app`, `internal/infra`, `cmd/api` (go.work if multi-module) | structs + json tags | go-arch-lint |
| php | `src/Domain`, `src/Contracts`, `src/Application`, `src/Infrastructure`, `src/Presentation` | DTO classes | deptrac |

Frontend mock tooling when it can't call a real API yet:

| Frontend | Mocks from contracts |
| :- | :- |
| react / nextjs / vue / svelte | MSW handlers typed from the contracts package |
| angular | HttpClient interceptor or MSW |
| react-native | MSW (native) |

Contract formats:

- **schema-lib**: schemas in the stack's validation library (zod, pydantic…), types inferred from them. Best for single-language monorepos.
- **openapi**: `contracts/openapi.yaml` is the source of truth; generate clients/types per side.
- **protobuf**: `.proto` files; generate per side.
- **graphql**: SDL schema file; codegen per side.
