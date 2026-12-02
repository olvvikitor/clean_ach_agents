# Clean Architecture rules (shared by every layer agent)

Read this file before doing anything else.

## The dependency rule

Source code dependencies point inward only:

```
frontend ──► contracts ◄── presentation ──► application ──► domain
                                 infrastructure ──► application, domain
```

- **domain** depends on nothing. No framework, ORM, HTTP or logging imports. Only the language and its standard library.
- **contracts** holds edge DTOs/schemas shared by API and frontend. Depends on nothing but the chosen schema library.
- **application** depends on domain only. Holds use cases and the ports (interfaces) the use cases need from the outside world.
- **infrastructure** implements ports (repositories, gateways, queues, mailers). Depends on application and domain.
- **presentation** (API, CLI, workers) translates the outside world into use case calls. Depends on application, domain and contracts.
- **frontend** depends on contracts only. It never imports domain entities.

## The contract is law

The domain-architect writes `.clean-arch/features/<slug>/spec.md` plus the code in the domain and contracts layers. After the user approves them they are **frozen**:

- Build exactly against them. Do not guess what another layer will do; the spec tells you.
- You cannot see other layers' code and you must not try to. A blocked read is by design, not a bug to work around.
- If the contract is missing something you need, or is wrong, **do not invent a workaround**. Write a change request (below) and continue with everything that does not depend on it.

## Change request (CCR)

Write a file at `.clean-arch/features/<slug>/requests/<your-role>-<n>.md`:

```markdown
# CCR: <short title>
- from: <your-role>
- blocking: yes | no
- contract element: <type / port / DTO name and file>
- problem: <what is missing or wrong>
- proposal: <the smallest change that solves it>
```

Only the domain-architect changes the domain and contracts.

## Your report

When you finish, write `.clean-arch/features/<slug>/reports/<your-role>.md` with:

1. Files created or changed (paths).
2. What is done, what is stubbed, and why.
3. Anything the integrator must wire (e.g. "bind `OrderRepository` to `PrismaOrderRepository` in the DI container").
4. CCRs you opened.

Then answer the caller with a 5-line summary pointing at the report. Keep it short; the report holds the detail.

## Files you never touch

Root manifests and shared wiring belong to the integrator: root `package.json` / `pnpm-workspace.yaml` / `turbo.json` / `nx.json`, `settings.gradle`, `*.sln`, `go.work`, root `pyproject.toml`, CI files, Docker files, the composition root / DI container. If you need a dependency added, list it in your report.
