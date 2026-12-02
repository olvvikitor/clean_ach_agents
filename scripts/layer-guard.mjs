#!/usr/bin/env node
// Guard PreToolUse do clean-arch-agents.
//
// 1. Isolamento de camadas: cada agente de camada só lê/escreve nas camadas
//    definidas em `access` do .clean-arch/config.json.
// 2. Contrato de pastas: toda escrita precisa casar com um padrão de
//    `folderContract` cujo `owner` seja o agente. Arquivo solto = bloqueado.
// 3. Nomenclatura: os trechos casados por `*` precisam ser minúsculos
//    (kebab-case), se `naming` for "kebab-case".
//
// A sessão principal só é afetada pelo item 2, e só se
// folderContractScope = "all". O integrator é afetado pelos itens 2 e 3.
// Sem dependências; Node 18+.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const LAYER_ROLES = ["domain-architect", "application", "infrastructure", "presentation", "frontend"];
const PLUGIN_ROLES = [...LAYER_ROLES, "integrator"];

const DEFAULT_ACCESS = {
  "domain-architect": { read: ["domain", "contracts"], write: ["domain", "contracts"] },
  application: { read: ["domain"], write: ["application"] },
  infrastructure: { read: ["domain", "application"], write: ["infrastructure"] },
  presentation: { read: ["domain", "application", "contracts"], write: ["presentation"] },
  frontend: { read: ["contracts"], write: ["frontend"] },
};

const WRITE_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);

// ---------- saída ----------

const allow = () => process.exit(0);

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `[clean-arch] ${reason}`,
      },
    }),
  );
  process.exit(0);
}

// ---------- glob mínimo (*, **, {a,b}) com captura ----------

const norm = (p) => String(p || "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
const splitSegs = (p) => (norm(p) === "" ? [] : norm(p).split("/"));

function expandBraces(pattern) {
  const m = pattern.match(/\{([^{}]*)\}/);
  if (!m) return [pattern];
  return m[1]
    .split(",")
    .flatMap((alt) => expandBraces(pattern.slice(0, m.index) + alt + pattern.slice(m.index + m[0].length)));
}

function segRegex(seg) {
  const src = seg
    .split("*")
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join("([^/]*)");
  return new RegExp(`^${src}$`);
}

// Retorna { captures } se casar, ou null. `**` casa 0+ segmentos (sem captura de nome).
function matchSegs(patSegs, pathSegs, caps = []) {
  if (patSegs.length === 0) return pathSegs.length === 0 ? { captures: caps } : null;
  const [head, ...rest] = patSegs;
  if (head === "**") {
    for (let i = 0; i <= pathSegs.length; i++) {
      const r = matchSegs(rest, pathSegs.slice(i), caps);
      if (r) return r;
    }
    return null;
  }
  if (pathSegs.length === 0) return null;
  const m = pathSegs[0].match(segRegex(head));
  if (!m) return null;
  return matchSegs(rest, pathSegs.slice(1), [...caps, ...m.slice(1)]);
}

function globMatch(pattern, rel) {
  for (const p of expandBraces(norm(pattern))) {
    const r = matchSegs(splitSegs(p), splitSegs(rel));
    if (r) return r;
  }
  return null;
}

// `rel` está dentro de `dir` (dir pode ter `*` por segmento)?
function underDir(rel, dir) {
  const d = splitSegs(dir);
  const r = splitSegs(rel);
  if (r.length < d.length) return false;
  return d.every((seg, i) => segRegex(seg).test(r[i]));
}

// Um glob de busca (ex.: modules/*/domain/**/*.ts) fica dentro de `dir`?
// Segmento `*` da busca só "cabe" num segmento `*` do dir.
function globUnderDir(globPath, dir) {
  const d = splitSegs(dir);
  const g = splitSegs(globPath);
  if (g.length < d.length) return false;
  return d.every((seg, i) => {
    if (g[i] === "**") return false;
    if (/[*?{}[\]]/.test(g[i])) return seg === g[i] || seg === "*";
    return segRegex(seg).test(g[i]);
  });
}

// ---------- entrada ----------

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  allow();
}

const role = input.agent_type ? String(input.agent_type).split(":").pop() : null;
const isPluginAgent = role && PLUGIN_ROLES.includes(role);
const isLayerAgent = role && LAYER_ROLES.includes(role);

const projectDir = path.resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT ? path.resolve(process.env.CLAUDE_PLUGIN_ROOT) : null;
const configPath = path.join(projectDir, ".clean-arch", "config.json");
const hasConfig = existsSync(configPath);

// Sessão principal sem config, ou agente de fora do plugin: nada a fazer.
if (!isPluginAgent && !hasConfig) allow();

if (isPluginAgent && !hasConfig) {
  deny("Não existe .clean-arch/config.json neste projeto. Pare e peça ao orquestrador para rodar /clean-arch-agents:init.");
}

let config;
try {
  config = JSON.parse(readFileSync(configPath, "utf8"));
} catch (e) {
  if (!isPluginAgent) allow();
  deny(`.clean-arch/config.json não é um JSON válido (${e.message}). Pare e reporte.`);
}

const enforceFolderContract =
  Array.isArray(config.folderContract) &&
  config.folderContract.length > 0 &&
  (isPluginAgent || config.folderContractScope === "all");

if (!isPluginAgent && !enforceFolderContract) allow();

const tool = input.tool_name;
const ti = input.tool_input || {};

function toRel(p) {
  const abs = path.resolve(projectDir, String(p || ""));
  return { abs, rel: norm(path.relative(projectDir, abs)) };
}
const inPluginRoot = (abs) => pluginRoot && (abs === pluginRoot || abs.startsWith(pluginRoot + path.sep));

// Arquivos de trabalho do plugin dentro de .clean-arch/
function metaWriteAllowed(rel) {
  if (!rel.startsWith(".clean-arch/")) return false;
  if (!isPluginAgent) return true; // sessão principal (init) escreve livremente em .clean-arch/
  if (role === "domain-architect") return /^\.clean-arch\/features\//.test(rel);
  return /^\.clean-arch\/features\/[^/]+\/(requests|reports)\/[^/]+\.md$/.test(rel);
}

// ---------- regra 2 e 3: contrato de pastas + nomenclatura ----------

function checkFolderContract(rel) {
  if (metaWriteAllowed(rel)) return;
  const who = isPluginAgent ? role : "main";
  const candidates = config.folderContract.filter((r) => {
    const owners = Array.isArray(r.owner) ? r.owner : [r.owner];
    return !isPluginAgent || owners.includes(who) || owners.includes("*");
  });
  // Sessão principal: qualquer padrão do contrato serve.
  const pool = isPluginAgent ? candidates : config.folderContract;
  for (const rule of pool) {
    const m = globMatch(rule.pattern, rel);
    if (!m) continue;
    if (config.naming === "kebab-case") {
      const bad = m.captures.find((c) => c !== "" && !/^[a-z0-9.-]+$/.test(c));
      if (bad !== undefined) {
        deny(`Nome fora do padrão kebab-case: "${bad}" em ${rel}. Use só letras minúsculas, números e hífen (ex.: criar-produto).`);
      }
    }
    return;
  }
  const examples = pool
    .slice(0, 8)
    .map((r) => `  - ${r.pattern}`)
    .join("\n");
  deny(
    `Arquivo fora do contrato de pastas: ${rel}. Não crie arquivos soltos.\n` +
      `Padrões permitidos para "${who}"${pool.length > 8 ? " (primeiros 8)" : ""}:\n${examples}\n` +
      `Se precisar de uma pasta nova, abra um CCR explicando o motivo.`,
  );
}

// ---------- regra 1: isolamento de camadas ----------

const access = isLayerAgent ? (config.access && config.access[role]) || DEFAULT_ACCESS[role] : null;
const layers = config.layers || {};
const dirsOf = (names) => names.flatMap((n) => layers[n] || []).map(norm);

const writeDirs = isLayerAgent ? dirsOf(access.write) : [];
const readDirs = isLayerAgent ? [...dirsOf(access.read), ...writeDirs, ".clean-arch"] : [];

function describe() {
  return (
    `Como "${role}" você lê [${access.read.join(", ")}] e escreve em [${access.write.join(", ")}]. ` +
    `As outras camadas ficam ocultas de propósito. Se precisar de algo de fora, abra um CCR em .clean-arch/features/<slug>/requests/.`
  );
}

function checkLayerRead(p, what) {
  const { abs, rel } = toRel(p);
  if (inPluginRoot(abs)) return;
  if (rel.startsWith("..")) deny(`${what} fora do projeto: ${abs}. ${describe()}`);
  if (!readDirs.some((d) => underDir(rel, d))) deny(`${what} ${rel || "."} está fora das suas camadas. ${describe()}`);
}

function checkLayerWrite(rel) {
  if (rel.startsWith("..")) deny(`Escrita fora do projeto: ${rel}. ${describe()}`);
  if (metaWriteAllowed(rel)) return;
  if (!writeDirs.some((d) => underDir(rel, d))) deny(`Escrita em ${rel} não é permitida. ${describe()}`);
}

function globBase(pattern) {
  const segs = splitSegs(pattern);
  // tudo menos o último segmento (o nome do arquivo)
  return segs.slice(0, Math.max(segs.length - 1, 0)).join("/");
}

// ---------- despacho ----------

if (WRITE_TOOLS.has(tool)) {
  const { rel } = toRel(ti.file_path || ti.notebook_path);
  if (isLayerAgent) checkLayerWrite(rel);
  if (enforceFolderContract) checkFolderContract(rel);
  allow();
}

if (!isLayerAgent) allow(); // integrator e sessão principal leem e rodam o que quiserem

switch (tool) {
  case "Read":
    checkLayerRead(ti.file_path, "Leitura de");
    break;
  case "Glob": {
    const base = ti.path ? toRel(ti.path).rel : "";
    const full = norm([base, globBase(ti.pattern || "")].filter(Boolean).join("/"));
    if (full === "") deny(`Glob no repositório inteiro não é permitido. Use um caminho dentro das suas camadas. ${describe()}`);
    if (full.startsWith("..")) deny(`Glob fora do projeto. ${describe()}`);
    if (!readDirs.some((d) => globUnderDir(full, d))) deny(`Glob em ${full} está fora das suas camadas. ${describe()}`);
    break;
  }
  case "Grep": {
    if (!ti.path || toRel(ti.path).rel === "") {
      deny(`Grep no repositório inteiro não é permitido. Passe "path" dentro de uma das suas camadas. ${describe()}`);
    }
    checkLayerRead(ti.path, "Grep em");
    break;
  }
  case "Bash":
    deny("Agentes de camada não rodam comandos de shell; quem roda build e testes é o integrator. Liste o que precisa rodar no seu relatório.");
    break;
  default:
    break;
}

allow();
