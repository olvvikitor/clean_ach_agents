#!/usr/bin/env node
// PreToolUse guard: keeps each clean-arch layer agent inside the layers it may see.
// Runs for every tool call, but only acts when the call comes from one of this
// plugin's layer agents (agent_type ends in a known role). The main session and
// the integrator are never restricted.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const GUARDED_ROLES = ["domain-architect", "application", "infrastructure", "presentation", "frontend"];

const DEFAULT_ACCESS = {
  "domain-architect": { read: ["domain", "contracts"], write: ["domain", "contracts"] },
  application: { read: ["domain"], write: ["application"] },
  infrastructure: { read: ["domain", "application"], write: ["infrastructure"] },
  presentation: { read: ["domain", "application", "contracts"], write: ["presentation"] },
  frontend: { read: ["contracts"], write: ["frontend"] },
};

function allow() {
  process.exit(0);
}

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `[clean-arch layer-guard] ${reason}`,
      },
    }),
  );
  process.exit(0);
}

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  allow(); // not our business if the payload is unreadable
}

const agentType = input.agent_type;
if (!agentType) allow();
const role = String(agentType).split(":").pop();
if (!GUARDED_ROLES.includes(role)) allow();

const projectDir = path.resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT ? path.resolve(process.env.CLAUDE_PLUGIN_ROOT) : null;
const configPath = path.join(projectDir, ".clean-arch", "config.json");

if (!existsSync(configPath)) {
  deny("No .clean-arch/config.json in this project. Stop and tell the orchestrator to run /clean-arch-agents:init first.");
}

let config;
try {
  config = JSON.parse(readFileSync(configPath, "utf8"));
} catch (e) {
  deny(`.clean-arch/config.json is not valid JSON (${e.message}). Stop and report it.`);
}

const layers = config.layers || {};
const access = (config.access && config.access[role]) || DEFAULT_ACCESS[role];
const pathsOf = (names) => names.flatMap((n) => layers[n] || []).map(normalizeRel);

// What each role may touch inside .clean-arch/
const metaRead = [".clean-arch"];
const metaWrite = role === "domain-architect" ? [".clean-arch/features"] : [];
const metaWritePatterns =
  role === "domain-architect" ? [] : [/^\.clean-arch\/features\/[^/]+\/(requests|reports)(\/|$)/];

const writeDirs = [...pathsOf(access.write), ...metaWrite];
const readDirs = [...pathsOf(access.read), ...writeDirs, ...metaRead];

function normalizeRel(p) {
  return p.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
}

function toRel(p) {
  const abs = path.resolve(projectDir, p);
  return { abs, rel: normalizeRel(path.relative(projectDir, abs)) };
}

function inside(rel, dirs) {
  return dirs.some((d) => d === "" || rel === d || rel.startsWith(d + "/"));
}

function inPluginRoot(abs) {
  return pluginRoot && (abs === pluginRoot || abs.startsWith(pluginRoot + path.sep));
}

function describe() {
  const r = access.read.join(", ");
  const w = access.write.join(", ");
  return `As "${role}" you may read [${r}] and write [${w}] (paths: ${writeDirs.concat(pathsOf(access.read)).join(", ") || "none mapped"}). Other layers are hidden by design. If you need something from outside, open a CCR in .clean-arch/features/<slug>/requests/.`;
}

function checkRead(p, what) {
  const { abs, rel } = toRel(p);
  if (inPluginRoot(abs)) return;
  if (rel.startsWith("..")) deny(`${what} outside the project: ${abs}. ${describe()}`);
  if (!inside(rel, readDirs)) deny(`${what} ${rel || "."} is outside your layers. ${describe()}`);
}

function checkWrite(p) {
  const { rel } = toRel(p);
  if (rel.startsWith("..")) deny(`Write outside the project: ${p}. ${describe()}`);
  if (inside(rel, writeDirs)) return;
  if (metaWritePatterns.some((re) => re.test(rel))) return;
  deny(`Write to ${rel} is not allowed. ${describe()}`);
}

// Turn a glob into the directory it starts from: "packages/domain/**/*.ts" -> "packages/domain"
function globBase(pattern) {
  const parts = normalizeRel(pattern).split("/");
  const fixed = [];
  for (const part of parts) {
    if (/[*?[\]{}]/.test(part)) break;
    fixed.push(part);
  }
  return fixed.join("/");
}

const tool = input.tool_name;
const ti = input.tool_input || {};

switch (tool) {
  case "Read":
    checkRead(ti.file_path, "Read of");
    break;
  case "Write":
  case "Edit":
  case "MultiEdit":
    checkWrite(ti.file_path);
    break;
  case "NotebookEdit":
    checkWrite(ti.notebook_path || ti.file_path);
    break;
  case "Glob": {
    const base = ti.path ? path.join(ti.path, globBase(ti.pattern || "")) : globBase(ti.pattern || "");
    if (!base || toRel(base).rel === "") {
      deny(`Glob over the whole repo is not allowed. Pass "path" set to one of your layers. ${describe()}`);
    }
    checkRead(base, "Glob in");
    break;
  }
  case "Grep": {
    if (!ti.path || toRel(ti.path).rel === "") {
      deny(`Grep over the whole repo is not allowed. Pass "path" set to one of your layers. ${describe()}`);
    }
    checkRead(ti.path, "Grep in");
    break;
  }
  case "Bash":
    deny(`Layer agents don't run shell commands; the integrator runs builds and tests. List what should run in your report.`);
    break;
  default:
    break;
}

allow();
