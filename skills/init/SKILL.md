---
description: Set up clean-arch-agents in the current monorepo - detect the stack, map each Clean Architecture layer to folders, and write .clean-arch/config.json. Use when the user asks to set up or configure clean-arch-agents, or when /clean-arch-agents:feature finds no config.
argument-hint: "[--scaffold]"
---

# Initialize clean-arch-agents in this repo

The user chose these defaults when installing the plugin:

- Backend stack: `${user_config.stack}`
- Frontend: `${user_config.frontend}`
- Edge contract format: `${user_config.contract_format}`

Repo detection wins over the defaults; the defaults fill the gaps.

## 1. Inspect the repo

Look for (do not read source code yet, only manifests and folder names):

- Monorepo tooling: `pnpm-workspace.yaml`, `turbo.json`, `nx.json`, `lerna.json`, `workspaces` in root `package.json`, `settings.gradle(.kts)`, `*.sln`, `go.work`, `[tool.uv.workspace]` in `pyproject.toml`, `composer.json`.
- Existing folders that look like layers: `domain`, `core`, `entities`, `application`, `use-cases`, `usecases`, `infra`, `infrastructure`, `adapters`, `api`, `server`, `http`, `web`, `frontend`, `client`, `contracts`, `shared`, `dto`.
- If `.clean-arch/config.json` already exists, show it and ask whether to keep or redo it.

Read `${CLAUDE_PLUGIN_ROOT}/reference/stacks.md` for the suggested layout and dependency-rule checker per stack.

## 2. Propose the mapping

Build a table `layer → folder(s)` for: domain, contracts, application, infrastructure, presentation, frontend. Use existing folders when they clearly match; otherwise the suggested layout for the stack. If frontend is `none`, drop that layer.

Show the table and confirm with AskUserQuestion (one question: "Use this layer mapping?" with options "Yes", "Edit paths", and - only if folders are missing - "Yes and scaffold empty packages"). If they edit, apply their changes and confirm once more.

## 3. Write the config

Write `.clean-arch/config.json` following `${CLAUDE_PLUGIN_ROOT}/reference/config.example.json`:

- `layers`: the confirmed mapping (arrays of repo-relative paths, no trailing slash).
- `access`: copy the example's matrix unchanged unless the user asked otherwise. Remove `frontend` entries when there is no frontend.
- `checks`: the real commands for this repo's typecheck, tests and dependency-rule checker. If a checker isn't installed, set the command anyway and tell the user what to install.

Create `.clean-arch/features/` and a `.clean-arch/README.md` with two lines explaining the folder. This folder is meant to be committed.

## 4. Scaffold (only if asked, or with `--scaffold`)

Create each missing layer as an empty package/module for the stack (manifest + entry file + typecheck config), wire it into the monorepo tooling, and add the dependency-rule checker config enforcing the rule in `${CLAUDE_PLUGIN_ROOT}/reference/rules.md`. Don't write business code.

## 5. Finish

Tell the user in 3 lines: config written, which layers are mapped, and that `/clean-arch-agents:feature "<description>"` starts a feature.
