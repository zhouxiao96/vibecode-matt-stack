#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");
const VIBECODE_ROOT = path.join(REPO_ROOT, "vendor", "vibecode-pro-max-kit");
const MATT_ROOT = path.join(REPO_ROOT, "vendor", "mattpocock-skills");
const MATT_SKILLS = [
  ["engineering", "tdd"],
  ["engineering", "diagnosing-bugs"],
  ["productivity", "grill-me"],
  ["engineering", "grill-with-docs"],
  ["engineering", "improve-codebase-architecture"],
  ["engineering", "domain-modeling"],
  ["productivity", "grilling"],
  ["engineering", "codebase-design"],
];
const BEGIN_MARKER = "<!-- BEGIN vibecode-matt-stack global -->";
const END_MARKER = "<!-- END vibecode-matt-stack global -->";
const GLOBAL_AGENTS = `${BEGIN_MARKER}
# Global vibecode-matt-stack

This Codex installation has the vibecode process layer and Matt Pocock engineering
skills installed globally under the active CODEX_HOME.

- Use \`vc-autopilot\` for end-to-end feature work and RIPER-5 routing.
- In a repository without \`process/context/all-context.md\`, run \`vc-setup\` first.
- Use \`tdd\` for feature code and regression tests.
- Use \`diagnosing-bugs\` for failures rather than ad-hoc fixes.
- Use \`grill-me\` or \`grill-with-docs\` when requirements are ambiguous.
- Use \`improve-codebase-architecture\` periodically, not after every task.
- Keep project-specific plans and context in the project's \`process/\` directory.

Global agent definitions are stored under \`CODEX_HOME/agents\`.
${END_MARKER}`;

function fail(message) {
  throw new Error(message);
}

function parseArgs(argv) {
  let codexHome = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--codex-home") {
      const value = argv[index + 1];
      if (!value) fail("missing value for --codex-home");
      codexHome = value;
      index += 1;
    } else {
      fail(`unknown argument: ${argv[index]}`);
    }
  }
  return { codexHome: path.resolve(codexHome) };
}

function listSkillDirectories(root) {
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .filter((entry) => fs.existsSync(path.join(root, entry.name, "SKILL.md")))
    .map((entry) => path.join(root, entry.name))
    .sort();
}

function digestDirectory(root) {
  const hash = crypto.createHash("sha256");

  function walk(current) {
    const entries = fs
      .readdirSync(current, { withFileTypes: true })
      .sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      const relative = path.relative(root, fullPath);
      if (entry.isDirectory()) {
        hash.update(`D:${relative}\0`);
        walk(fullPath);
      } else if (entry.isFile()) {
        hash.update(`F:${relative}\0`);
        hash.update(fs.readFileSync(fullPath));
      }
    }
  }

  walk(root);
  return hash.digest("hex");
}

function backupDirectory(source, backupRoot, group, name) {
  const destination = path.join(backupRoot, group, name);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(source, destination, { recursive: true });
}

function installDirectory({ source, target, backupRoot, group, name }) {
  if (!fs.existsSync(source)) fail(`missing source directory: ${source}`);
  if (fs.existsSync(target)) {
    if (digestDirectory(source) === digestDirectory(target)) {
      return "unchanged";
    }
    backupDirectory(target, backupRoot, group, name);
    fs.rmSync(target, { recursive: true, force: true });
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.cpSync(source, target, { recursive: true });
  return fs.existsSync(target) ? "installed" : "failed";
}

function mergeManagedBlock(existing, block) {
  const start = existing.indexOf(BEGIN_MARKER);
  const end = existing.indexOf(END_MARKER);
  if (start !== -1 && end !== -1 && end > start) {
    return `${existing.slice(0, start)}${block}${existing.slice(end + END_MARKER.length)}`;
  }
  const separator = existing.trim().length === 0 ? "" : "\n\n";
  return `${existing.trimEnd()}${separator}${block}\n`;
}

function mergeConfig(existing) {
  const setting = "project_doc_max_bytes = 65536";
  const lines = existing.replace(/\r\n/g, "\n").split("\n");
  let found = false;

  for (let index = 0; index < lines.length; index += 1) {
    if (/^\s*project_doc_max_bytes\s*=/.test(lines[index])) {
      lines[index] = setting;
      found = true;
      break;
    }
  }

  if (!found) {
    const firstTable = lines.findIndex((line) => /^\s*\[/.test(line));
    const insertAt = firstTable === -1 ? lines.length : firstTable;
    lines.splice(insertAt, 0, setting, "");
  }

  return `${lines.join("\n").trim()}\n`;
}

function main() {
  const { codexHome } = parseArgs(process.argv.slice(2));
  const skillsRoot = path.join(codexHome, "skills");
  const agentsRoot = path.join(codexHome, "agents");
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupRoot = path.join(codexHome, ".vibecode-backups", timestamp);
  const stats = { installed: 0, unchanged: 0, backedUp: 0 };

  if (!fs.existsSync(path.join(VIBECODE_ROOT, "install.sh"))) {
    fail(`missing vibecode vendor snapshot: ${VIBECODE_ROOT}`);
  }
  if (!fs.existsSync(path.join(MATT_ROOT, "skills"))) {
    fail(`missing mattpocock vendor snapshot: ${MATT_ROOT}`);
  }

  fs.mkdirSync(skillsRoot, { recursive: true });
  fs.mkdirSync(agentsRoot, { recursive: true });

  const skillSources = [
    ...listSkillDirectories(path.join(VIBECODE_ROOT, ".claude", "skills")),
    ...MATT_SKILLS.map(([category, name]) =>
      path.join(MATT_ROOT, "skills", category, name),
    ),
  ];

  for (const source of skillSources) {
    const name = path.basename(source);
    const target = path.join(skillsRoot, name);
    const existed = fs.existsSync(target);
    const result = installDirectory({
      source,
      target,
      backupRoot,
      group: "skills",
      name,
    });
    stats[result] += 1;
    if (existed && result === "installed") stats.backedUp += 1;
  }

  const agentSources = fs
    .readdirSync(path.join(VIBECODE_ROOT, ".claude", "agents"), { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => path.join(VIBECODE_ROOT, ".claude", "agents", entry.name));

  for (const source of agentSources) {
    const name = path.basename(source);
    const target = path.join(agentsRoot, name);
    const existed = fs.existsSync(target);
    if (existed) {
      if (fs.readFileSync(source).equals(fs.readFileSync(target))) {
        stats.unchanged += 1;
        continue;
      }
      fs.mkdirSync(path.join(backupRoot, "agents"), { recursive: true });
      fs.copyFileSync(target, path.join(backupRoot, "agents", name));
      stats.backedUp += 1;
    }
    fs.copyFileSync(source, target);
    stats.installed += 1;
  }

  const agentsFile = path.join(codexHome, "AGENTS.md");
  const existingAgents = fs.existsSync(agentsFile)
    ? fs.readFileSync(agentsFile, "utf8")
    : "";
  fs.writeFileSync(agentsFile, mergeManagedBlock(existingAgents, GLOBAL_AGENTS));

  const configFile = path.join(codexHome, "config.toml");
  const existingConfig = fs.existsSync(configFile)
    ? fs.readFileSync(configFile, "utf8")
    : "";
  fs.writeFileSync(configFile, mergeConfig(existingConfig));

  const upstream = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, "vendor", "UPSTREAM.json"), "utf8"),
  );
  fs.writeFileSync(
    path.join(codexHome, "vibecode-matt-stack.json"),
    `${JSON.stringify(
      {
        installedAt: new Date().toISOString(),
        codexHome,
        skills: skillSources.length,
        agents: agentSources.length,
        upstream,
      },
      null,
      2,
    )}\n`,
  );

  console.log(`Global Codex installation complete: ${codexHome}`);
  console.log(
    `  skills=${skillSources.length} agents=${agentSources.length} installed=${stats.installed} unchanged=${stats.unchanged} backedUp=${stats.backedUp}`,
  );
  if (stats.backedUp > 0) {
    console.log(`  backup=${backupRoot}`);
  }
}

try {
  main();
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
}
