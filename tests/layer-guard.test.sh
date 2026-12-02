#!/usr/bin/env bash
# Testes do hook layer-guard contra o preset nestjs-react.
# Uso: bash tests/layer-guard.test.sh
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
G="$ROOT/scripts/layer-guard.mjs"
D="$(mktemp -d)"
trap 'rm -rf "$D"' EXIT
mkdir -p "$D/.clean-arch"
cp "$ROOT/reference/presets/nestjs-react.json" "$D/.clean-arch/config.json"
P="$D/apps/api/src/modules"
n=0; fail=0

t() {
  out=$(echo "$3" | CLAUDE_PROJECT_DIR="$D" CLAUDE_PLUGIN_ROOT="$ROOT" node "$G")
  if [ -n "$out" ]; then got=DENY; else got=OK; fi
  n=$((n+1))
  if [ "$got" != "$1" ]; then fail=$((fail+1)); echo "FALHOU ($got, esperado $1): $2"; echo "   ${out:0:300}"; fi
}
a() { echo "{\"agent_type\":\"clean-arch-agents:$1\",\"tool_name\":\"$2\",\"tool_input\":$3}"; }
f() { echo "{\"file_path\":\"$1\"}"; }

# domínio + contrato de pastas + nomes
t OK   "domain cria entidade"           "$(a domain-architect Write "$(f $P/produtos/domain/entities/produto.entity.ts)")"
t OK   "domain cria interface repo"     "$(a domain-architect Write "$(f $P/produtos/domain/repositories/produto.repository.ts)")"
t OK   "domain cria contrato use-case"  "$(a domain-architect Write "$(f $P/produtos/domain/use-cases/criar-produto.use-case.ts)")"
t OK   "domain cria schema"             "$(a domain-architect Write "$(f $D/packages/contracts/src/produtos/produto.schema.ts)")"
t OK   "domain escreve spec"            "$(a domain-architect Write "$(f $D/.clean-arch/features/produtos/spec.md)")"
t DENY "domain arquivo solto"           "$(a domain-architect Write "$(f $P/produtos/utils.ts)")"
t DENY "domain sufixo errado"           "$(a domain-architect Write "$(f $P/produtos/domain/entities/produto.ts)")"
t DENY "domain PascalCase"              "$(a domain-architect Write "$(f $P/produtos/domain/entities/Produto.entity.ts)")"
t DENY "domain módulo com underline"    "$(a domain-architect Write "$(f $P/itens_pedido/domain/entities/item.entity.ts)")"
# application
t OK   "application cria service"       "$(a application Write "$(f $P/produtos/application/services/criar-produto.service.ts)")"
t OK   "application cria teste"         "$(a application Write "$(f $P/produtos/tests/application/criar-produto.service.spec.ts)")"
t OK   "application cria fake"          "$(a application Write "$(f $P/produtos/tests/application/fakes/produto-repository.fake.ts)")"
t DENY "application escreve no domain"  "$(a application Edit "$(f $P/produtos/domain/entities/produto.entity.ts)")"
t DENY "application teste do domain"    "$(a application Write "$(f $P/produtos/tests/domain/produto.spec.ts)")"
t OK   "application lê domain"          "$(a application Read "$(f $P/produtos/domain/entities/produto.entity.ts)")"
t DENY "application lê infra"           "$(a application Read "$(f $P/produtos/infrastructure/repositories/prisma-produto.repository.ts)")"
# infrastructure
t OK   "infra cria repo prisma"         "$(a infrastructure Write "$(f $P/produtos/infrastructure/repositories/prisma-produto.repository.ts)")"
t OK   "infra edita schema.prisma"      "$(a infrastructure Edit "$(f $D/apps/api/prisma/schema.prisma)")"
t OK   "infra cria migration"           "$(a infrastructure Write "$(f $D/apps/api/prisma/migrations/20261201_criar_produto/migration.sql)")"
t DENY "infra cria module do nest"      "$(a infrastructure Write "$(f $P/produtos/produtos.module.ts)")"
# presentation
t OK   "presentation cria controller"   "$(a presentation Write "$(f $P/produtos/presentation/controllers/produtos.controller.ts)")"
t OK   "presentation lê contracts"      "$(a presentation Read "$(f $D/packages/contracts/src/produtos/produto.schema.ts)")"
t DENY "presentation lê web"            "$(a presentation Read "$(f $D/apps/web/src/modules/produtos/api/produtos.api.ts)")"
# frontend
t OK   "frontend cria página"           "$(a frontend Write "$(f $D/apps/web/src/modules/produtos/pages/lista-produtos.page.tsx)")"
t OK   "frontend cria hook"             "$(a frontend Write "$(f $D/apps/web/src/modules/produtos/hooks/use-produtos.ts)")"
t OK   "frontend cria teste tsx"        "$(a frontend Write "$(f $D/apps/web/src/modules/produtos/tests/lista-produtos.test.tsx)")"
t DENY "frontend componente PascalCase" "$(a frontend Write "$(f $D/apps/web/src/modules/produtos/components/ProdutoCard.tsx)")"
t DENY "frontend arquivo solto"         "$(a frontend Write "$(f $D/apps/web/src/helpers.ts)")"
t DENY "frontend lê domain"             "$(a frontend Read "$(f $P/produtos/domain/entities/produto.entity.ts)")"
t OK   "frontend escreve CCR"           "$(a frontend Write "$(f $D/.clean-arch/features/produtos/requests/frontend-1.md)")"
t DENY "frontend escreve spec"          "$(a frontend Write "$(f $D/.clean-arch/features/produtos/spec.md)")"
# glob / grep / bash
t OK   "glob domain de todos módulos"   "$(a application Glob '{"pattern":"apps/api/src/modules/*/domain/**/*.ts"}')"
t DENY "glob módulos inteiros"          "$(a application Glob '{"pattern":"apps/api/src/modules/**/*.ts"}')"
t DENY "glob raiz"                      "$(a application Glob '{"pattern":"**/*.ts"}')"
t OK   "grep no domain de produtos"     "$(a application Grep "{\"pattern\":\"x\",\"path\":\"$P/produtos/domain\"}")"
t DENY "bash em agente de camada"       "$(a application Bash '{"command":"ls"}')"
# integrator
t OK   "integrator cria module"         "$(a integrator Write "$(f $P/produtos/produtos.module.ts)")"
t OK   "integrator edita app.module"    "$(a integrator Edit "$(f $D/apps/api/src/app.module.ts)")"
t OK   "integrator edita package.json"  "$(a integrator Edit "$(f $D/apps/api/package.json)")"
t OK   "integrator tsconfig.build"      "$(a integrator Edit "$(f $D/apps/api/tsconfig.build.json)")"
t DENY "integrator arquivo solto"       "$(a integrator Write "$(f $D/apps/api/src/gambiarra.ts)")"
t OK   "integrator roda bash"           "$(a integrator Bash '{"command":"pnpm test"}')"
t OK   "integrator escreve relatório"   "$(a integrator Write "$(f $D/.clean-arch/features/produtos/reports/integrator.md)")"
# sessão principal
t OK   "main livre (scope agents)"      "{\"tool_name\":\"Write\",\"tool_input\":$(f $D/apps/api/src/gambiarra.ts)}"
sed -i.bak 's/"folderContractScope": "agents"/"folderContractScope": "all"/' "$D/.clean-arch/config.json"
t DENY "main arquivo solto (scope all)" "{\"tool_name\":\"Write\",\"tool_input\":$(f $D/apps/api/src/gambiarra.ts)}"
t OK   "main no contrato (scope all)"   "{\"tool_name\":\"Write\",\"tool_input\":$(f $P/produtos/domain/entities/produto.entity.ts)}"
t OK   "main lê qualquer coisa"         "{\"tool_name\":\"Read\",\"tool_input\":$(f $D/apps/api/src/gambiarra.ts)}"

echo "== $((n-fail))/$n ok"
[ "$fail" -eq 0 ]
