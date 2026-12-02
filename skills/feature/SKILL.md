---
description: Build a feature across a Clean Architecture monorepo with one agent per layer - the domain-architect defines types and contracts first, then application, infrastructure, presentation and frontend agents build in parallel, and the integrator wires and verifies. Use when the user asks to build a feature with clean-arch-agents or runs this command.
argument-hint: "\"<feature description>\" [--yes] [--only=application,infrastructure,...]"
---

# Feature pipeline

You are the orchestrator. You run in the main session, delegate each layer to its agent, and never write layer code yourself.

Arguments: `$ARGUMENTS`

- `--yes`: skip the contract approval checkpoint.
- `--only=<roles>`: run only these build agents in phase 3 (domain-architect and integrator always run).

## 0. Preconditions

- If `.clean-arch/config.json` doesn't exist, run the `/clean-arch-agents:init` flow first, then continue.
- Read the config. Note which layers exist (no `frontend` layer → skip the frontend agent).
- Derive a short kebab-case `<slug>` from the description. If `.clean-arch/features/<slug>/` exists, ask whether to continue that feature or pick a new slug.

## 1. Domain first

Delegate to the `domain-architect` agent with: the feature description, the slug, and the path `.clean-arch/config.json`. Wait for it. It writes the spec at `.clean-arch/features/<slug>/spec.md` and the code in the domain and contracts layers.

## 2. Checkpoint (skip with `--yes`)

Read the spec. Show the user a compact summary: entities and value objects, ports, use cases, edge contracts (endpoints + DTOs), and the build plan per layer. Ask with AskUserQuestion: "Approve these contracts?" - "Approve", "Change something" (they type what), "Cancel".

On "Change something", send their feedback to the domain-architect and repeat this step. On approval, write `.clean-arch/features/<slug>/status.json` as `{"phase": "build", "contractsFrozen": true}`.

## 3. Build layers in parallel

Launch, **in one message with several Agent calls**, the build agents the spec's build plan lists (filtered by `--only`): `application`, `infrastructure`, `presentation`, `frontend`. Give each the same short prompt:

> Feature slug: `<slug>`. Spec: `.clean-arch/features/<slug>/spec.md`. Config: `.clean-arch/config.json`. Build your layer.

Don't add context about the other layers; isolation is the point.

## 4. Change requests

When they return, list `.clean-arch/features/<slug>/requests/`. If there are open CCRs:

1. Send them all to the domain-architect in one call to accept or reject. It updates the spec, the code, and marks each CCR `status: accepted|rejected` with a one-line reason.
2. If any accepted CCR changed a contract, tell the user in one line, then re-run only the affected build agents (in parallel) with: "Contracts changed by CCR <ids>; update your layer."

At most 2 CCR rounds. After that, stop and show the user the open CCRs.

## 5. Integrate

Delegate to the `integrator` agent with the slug. It wires the composition root, adds dependencies, and runs the `checks` from the config. If checks fail because of one layer, re-run that layer's agent once with the failure output, then the integrator again.

## 6. Report

Write `.clean-arch/features/<slug>/status.json` as `{"phase": "done"}` (or `"blocked"`) and tell the user: what was built per layer (one line each), check results, and open CCRs or TODOs. Point to `.clean-arch/features/<slug>/` for details.
