#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");
const EXPECTED_PATCHED_AGENTS = [
  "vc-spec-agent",
  "vc-validate-agent",
  "vc-execute-agent",
  "vc-update-process-agent",
];
const REQUIRED_MATT_SKILLS = [
  "tdd",
  "diagnosing-bugs",
  "grill-me",
  "grill-with-docs",
  "improve-codebase-architecture",
  "domain-modeling",
  "grilling",
  "codebase-design",
];
const MARKER = "## Integrated Skills (Matt Pocock)";

function fail(message) {
  throw new Error(message);
}

function resolveBash() {
  if (process.platform !== "win32") return "bash";

  const gitExecPath = spawnSync("git", ["--exec-path"], { encoding: "utf8" });
  const gitBash =
    gitExecPath.status === 0
      ? path.join(path.resolve(gitExecPath.stdout.trim(), "..", "..", ".."), "bin", "bash.exe")
      : null;
  const candidates = [
    gitBash,
    process.env.GIT_BASH,
    "E:\\Program Files\\Git\\bin\\bash.exe",
    "E:\\Program Files\\Git\\usr\\bin\\bash.exe",
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate)) || "bash";
}

function toBashPath(filePath) {
  if (process.platform !== "win32") return filePath;
  const resolved = path.resolve(filePath);
  const parsed = path.parse(resolved);
  const drive = parsed.root.slice(0, 1).toLowerCase();
  const rest = resolved.slice(parsed.root.length).replaceAll("\\", "/");
  return `/${drive}/${rest}`;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    ...options,
  });
  if (result.status !== 0) {
    fail(
      [
        `command failed (${result.status}): ${command} ${args.join(" ")}`,
        result.stdout,
        result.stderr,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
  return result;
}

function listFiles(root) {
  const files = [];

  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }

  walk(root);
  return files;
}

function parseFrontmatter(file) {
  const content = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  if (!content.startsWith("---\n")) {
    return { name: null, skills: [] };
  }

  const end = content.indexOf("\n---", 4);
  if (end === -1) {
    return { name: null, skills: [] };
  }

  const lines = content.slice(4, end).split("\n");
  let name = null;
  let inSkills = false;
  const skills = [];

  for (const line of lines) {
    const nameMatch = line.match(/^name:\s*(.+?)\s*$/);
    if (nameMatch) {
      name = nameMatch[1].replace(/^["']|["']$/g, "");
      continue;
    }

    if (/^skills:\s*$/.test(line)) {
      inSkills = true;
      continue;
    }

    if (inSkills) {
      const skillMatch = line.match(/^\s+-\s+(.+?)\s*$/);
      if (skillMatch) {
        skills.push(skillMatch[1].replace(/^["']|["']$/g, ""));
        continue;
      }
      if (/^\S/.test(line)) inSkills = false;
    }
  }

  return { name, skills };
}

function collectSkills(projectRoot) {
  const skillsRoot = path.join(projectRoot, ".claude", "skills");
  const skills = new Map();

  for (const entry of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const skillFile = path.join(skillsRoot, entry.name, "SKILL.md");
      if (!fs.existsSync(skillFile)) continue;
      const metadata = parseFrontmatter(skillFile);
      const name = metadata.name || entry.name;
      if (skills.has(name)) {
        fail(`duplicate skill name '${name}': ${skills.get(name)} and ${skillFile}`);
      }
      skills.set(name, skillFile);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      const name = entry.name.slice(0, -3);
      if (skills.has(name)) {
        fail(`duplicate skill name '${name}': ${skills.get(name)} and ${path.join(skillsRoot, entry.name)}`);
      }
      skills.set(name, path.join(skillsRoot, entry.name));
    }
  }

  return skills;
}

function assertDirectoryMirror(source, target) {
  const sourceFiles = listFiles(source);
  const targetFiles = listFiles(target);
  if (sourceFiles.length !== targetFiles.length) {
    fail(`mirror file count mismatch: ${source} (${sourceFiles.length}) vs ${target} (${targetFiles.length})`);
  }

  for (const sourceFile of sourceFiles) {
    const relative = path.relative(source, sourceFile);
    const targetFile = path.join(target, relative);
    if (!fs.existsSync(targetFile)) {
      fail(`mirror missing file: ${targetFile}`);
    }
    const sourceHash = crypto.createHash("sha256").update(fs.readFileSync(sourceFile)).digest("hex");
    const targetHash = crypto.createHash("sha256").update(fs.readFileSync(targetFile)).digest("hex");
    if (sourceHash !== targetHash) {
      fail(`mirror content mismatch: ${relative}`);
    }
  }
}

function validate(projectRoot) {
  const agentsRoot = path.join(projectRoot, ".claude", "agents");
  const vendorAgentsRoot = path.join(REPO_ROOT, "vendor", "vibecode-pro-max-kit", ".claude", "agents");
  const vendorAgentFiles = fs
    .readdirSync(vendorAgentsRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();
  const agentFiles = fs
    .readdirSync(agentsRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();

  if (JSON.stringify(agentFiles) !== JSON.stringify(vendorAgentFiles)) {
    fail(`installed agent set differs from vendored vibecode agents.\nexpected: ${vendorAgentFiles.join(", ")}\nactual: ${agentFiles.join(", ")}`);
  }

  const agents = new Map();
  for (const file of agentFiles) {
    const fullPath = path.join(agentsRoot, file);
    const metadata = parseFrontmatter(fullPath);
    const name = metadata.name || path.basename(file, ".md");
    if (agents.has(name)) fail(`duplicate agent name '${name}'`);
    agents.set(name, { fullPath, skills: metadata.skills });
  }

  const skills = collectSkills(projectRoot);
  for (const requiredSkill of REQUIRED_MATT_SKILLS) {
    if (!skills.has(requiredSkill)) {
      fail(`required Matt Pocock skill missing: ${requiredSkill}`);
    }
  }

  for (const [agentName, agent] of agents) {
    for (const skillName of agent.skills) {
      if (!skills.has(skillName)) {
        fail(`agent '${agentName}' references missing skill '${skillName}'`);
      }
    }
  }

  for (const agentName of EXPECTED_PATCHED_AGENTS) {
    const agent = agents.get(agentName);
    if (!agent) fail(`expected patched agent missing: ${agentName}`);
    const content = fs.readFileSync(agent.fullPath, "utf8");
    const markerCount = content.split(MARKER).length - 1;
    if (markerCount !== 1) {
      fail(`agent '${agentName}' has ${markerCount} integration markers; expected 1`);
    }
  }

  for (const [agentName, agent] of agents) {
    if (EXPECTED_PATCHED_AGENTS.includes(agentName)) continue;
    const content = fs.readFileSync(agent.fullPath, "utf8");
    if (content.includes(MARKER)) {
      fail(`unexpected Matt Pocock patch in agent '${agentName}'`);
    }
  }

  const mattSkillNames = REQUIRED_MATT_SKILLS.filter((name) => skills.has(name));
  const vibecodeSkillNames = [...skills.keys()].filter((name) => name.startsWith("vc-"));
  const collisions = mattSkillNames.filter((name) => vibecodeSkillNames.includes(name));
  if (collisions.length > 0) {
    fail(`skill namespace collision: ${collisions.join(", ")}`);
  }
  for (const mattSkillName of mattSkillNames) {
    if (mattSkillName.startsWith("vc-")) {
      fail(`Matt skill '${mattSkillName}' incorrectly uses the vibecode vc- namespace`);
    }
  }
  const agentSkillCollisions = [...agents.keys()].filter((name) => skills.has(name));
  if (agentSkillCollisions.length > 0) {
    fail(`agent/skill name collision: ${agentSkillCollisions.join(", ")}`);
  }

  const codexInstructionFile = path.join(projectRoot, "AGENTS.md");
  if (fs.existsSync(codexInstructionFile)) {
    const instructionBytes = fs.statSync(codexInstructionFile).size;
    const fullInstructionFile = path.join(projectRoot, "AGENTS.full.md");
    if (instructionBytes > 32768) {
      fail(`AGENTS.md is ${instructionBytes} bytes; expected <= 32768 after compaction`);
    }
    if (!fs.existsSync(fullInstructionFile)) {
      fail("missing AGENTS.full.md full instruction backup");
    }
    if (fs.statSync(fullInstructionFile).size <= instructionBytes) {
      fail("AGENTS.full.md should retain the larger original instruction set");
    }
    if (
      !fs
        .readFileSync(codexInstructionFile, "utf8")
        .startsWith("<!-- vibecode-matt-stack: compact-codex-agents -->")
    ) {
      fail("AGENTS.md is missing the compact Codex marker");
    }
    const codexConfigFile = path.join(projectRoot, ".codex", "config.toml");
    if (!fs.existsSync(codexConfigFile)) {
      fail("missing .codex/config.toml");
    }
    const codexConfig = fs.readFileSync(codexConfigFile, "utf8");
    const budgetMatch = codexConfig.match(/^\s*project_doc_max_bytes\s*=\s*(\d+)/m);
    if (!budgetMatch) {
      fail("missing project_doc_max_bytes in .codex/config.toml");
    }
    const budget = Number(budgetMatch[1]);
    if (budget < instructionBytes) {
      fail(`Codex project document budget ${budget} is below AGENTS.md size ${instructionBytes}`);
    }
  }

  assertDirectoryMirror(agentsRoot, path.join(projectRoot, ".codex", "agents"));
  assertDirectoryMirror(
    path.join(projectRoot, ".claude", "skills"),
    path.join(projectRoot, ".codex", "skills"),
  );

  return {
    agents: agents.size,
    skills: skills.size,
    vibecodeSkills: vibecodeSkillNames.length,
    mattSkills: mattSkillNames.length,
    patchedAgents: EXPECTED_PATCHED_AGENTS.length,
  };
}

function main() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vc-agent-integration-"));
  const projectRoot = path.join(tempRoot, "project");
  fs.mkdirSync(projectRoot, { recursive: true });
  run("git", ["init", "-q"], { cwd: projectRoot });

  try {
    run(
      resolveBash(),
      [toBashPath(path.join(REPO_ROOT, "scripts", "install.sh")), toBashPath(projectRoot)],
      { cwd: REPO_ROOT },
    );
    const summary = validate(projectRoot);
    console.log(
      `agent integration passed: ${summary.agents} agents, ${summary.skills} skills, ` +
        `${summary.vibecodeSkills} vc skills, ${summary.mattSkills} matt skills, ` +
        `${summary.patchedAgents} patched agents`,
    );
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

try {
  main();
} catch (error) {
  console.error(`FAIL: ${error.message}`);
  process.exitCode = 1;
}
