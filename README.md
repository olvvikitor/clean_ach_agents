# clean-arch-agents

A Claude Code plugin that builds features in a **Clean Architecture monorepo** with **one agent per layer**.

The **domain-architect** models the feature first: entities, ports, use case signatures and the edge contracts. Once you approve them, the application, infrastructure, presentation and frontend agents build **in parallel**, each one seeing only the layers it depends on. The frontend doesn't wait for the backend: it builds against the contracts with mocks.

```
/clean-arch-agents:feature "customers can place and cancel orders"
   │
   ▼
1. domain-architect  → domain + contracts + spec.md
   │
   ▼  ✋ you approve the contracts (then they're frozen)
   │
   ├─► application     sees: domain
   ├─► infrastructure  sees: domain, application
   ├─► presentation    sees: domain, application, contracts
   └─► frontend        sees: contracts (uses mocks)
   │       (parallel)
   ▼
4. change requests  → only the domain-architect changes contracts
5. integrator       → wires DI, runs typecheck + tests + dependency-rule check
```

## Why

- **Contract-first parallelism.** Layers that agree on a contract don't have to wait for each other, which applies to agents as well as to people.
- **Isolation is enforced, not requested.** A `PreToolUse` hook blocks reads and writes outside each agent's layers, so an agent can't "peek" and couple itself to another layer's implementation.
- **The domain is the boss.** If a layer needs a contract change, it opens a change request (CCR); only the domain-architect decides.

## Install

```
/plugin marketplace add olvvikitor/clean-arch-agents
/plugin install clean-arch-agents@clean-arch-agents
```

On install you're asked for your default **backend stack**, **frontend** and **edge contract format**. Change them later with `/plugin configure clean-arch-agents@clean-arch-agents`.

Requires Node.js on your PATH (the guard hook is a small Node script with no dependencies).

## Use

```
/clean-arch-agents:init              # map layers to folders → .clean-arch/config.json
/clean-arch-agents:init --scaffold   # same, and create missing layer packages
/clean-arch-agents:feature "<what to build>"
/clean-arch-agents:feature "<what to build>" --yes                      # skip contract approval
/clean-arch-agents:feature "<what to build>" --only=application,presentation
```

Everything a feature produces besides code lives in `.clean-arch/features/<slug>/`: `spec.md`, `requests/` (CCRs), `reports/` (one per agent) and `status.json`. Commit it; it's the feature's design record.

## Config

`.clean-arch/config.json` maps layers to folders and defines who sees what. See [`reference/config.example.json`](reference/config.example.json). Change `access` to loosen or tighten what each agent can read.

## Supported stacks

TypeScript/Node, Python, Java/Kotlin, C#/.NET, Go and PHP, each with a suggested layout and dependency-rule checker. See [`reference/stacks.md`](reference/stacks.md).

## Limits

- Layer agents have no shell; only the integrator runs builds and tests.
- For a tiny CRUD feature, five agents are slower than one. Use `--only` or skip the plugin.
- Parallel agents each use their own tokens: you trade tokens for wall-clock time.

## License

MIT
