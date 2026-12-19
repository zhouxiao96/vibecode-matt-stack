#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "vc-global-install-"));
const codexHome = path.join(root, ".codex");

function fail(message) {
  throw new Error(message);
}

try {
  fs.mkdirSync(path.join(codexHome, "skills", "tdd"), { recursive: true });
  fs.writeFileSync(path.join(codexHome, "skills", "tdd", "custom.txt"), "user-version\n");
  fs.writeFileSync(path.join(codexHome, "AGENTS.md"), "# Existing global guidance\n");
  fs.writeFileSync(
    path.join(codexHome, "config.toml"),
    'model = "example"\n\n[model_providers.custom]\nname = "custom"\n',
  );

  for (let run = 0; run < 2; run += 1) {
    const result = spawnSync(
      process.execPath,
      [path.join(REPO_ROOT, "scripts", "install-global.mjs"), "--codex-home", codexHome],
      { encoding: "utf8" },
    );
    if (result.status !== 0) {
      fail(result.stderr || result.stdout || `installer exited with ${result.status}`);
    }
  }

  const skills = fs
    .readdirSync(path.join(codexHome, "skills"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== ".system");
  const agents = fs
    .readdirSync(path.join(codexHome, "agents"), { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"));

  if (skills.length !== 41) fail(`expected 41 global skills, found ${skills.length}`);
  if (agents.length !== 15) fail(`expected 15 global agents, found ${agents.length}`);
  if (!fs.existsSync(path.join(codexHome, "skills", "tdd", "SKILL.md"))) {
    fail("tdd skill missing");
  }
  if (!fs.existsSync(path.join(codexHome, "skills", "vc-autopilot", "SKILL.md"))) {
    fail("vc-autopilot skill missing");
  }

  const agentsText = fs.readFileSync(path.join(codexHome, "AGENTS.md"), "utf8");
  if (!agentsText.includes("# Existing global guidance")) {
    fail("existing global AGENTS.md content was not preserved");
  }
  if ((agentsText.match(/BEGIN vibecode-matt-stack global/g) || []).length !== 1) {
    fail("global AGENTS.md managed block is not idempotent");
  }

  const config = fs.readFileSync(path.join(codexHome, "config.toml"), "utf8");
  if (!config.includes("project_doc_max_bytes = 65536")) {
    fail("global Codex config budget missing");
  }
  if (config.indexOf("project_doc_max_bytes") > config.indexOf("[model_providers.custom]")) {
    fail("global Codex config budget inserted inside a TOML table");
  }

  const backupRoot = path.join(codexHome, ".vibecode-backups");
  if (!fs.existsSync(backupRoot)) fail("conflicting skill backup missing");

  const manifest = JSON.parse(
    fs.readFileSync(path.join(codexHome, "vibecode-matt-stack.json"), "utf8"),
  );
  if (manifest.skills !== 41 || manifest.agents !== 15) {
    fail("global install manifest counts are incorrect");
  }

  console.log("global Codex install test passed: 41 skills, 15 agents");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
