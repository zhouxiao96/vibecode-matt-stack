#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"));
const scripts = packageJson.scripts ?? {};

function fail(message) {
  throw new Error(message);
}

function assertPrefixTargets(command, label) {
  const pattern = /npm(?:\.cmd)?\s+--prefix\s+([^\s"'&|;]+)/gi;
  for (const match of command.matchAll(pattern)) {
    const target = path.resolve(REPO_ROOT, match[1]);
    if (!fs.existsSync(path.join(target, "package.json"))) {
      fail(`${label} references missing npm package directory '${match[1]}'`);
    }
  }
}

for (const [name, command] of Object.entries(scripts)) {
  assertPrefixTargets(command, `package script '${name}'`);
}

const workflowDirectory = path.join(REPO_ROOT, ".github", "workflows");
if (fs.existsSync(workflowDirectory)) {
  for (const file of fs.readdirSync(workflowDirectory)) {
    if (!file.endsWith(".yml") && !file.endsWith(".yaml")) continue;

    const label = `.github/workflows/${file}`;
    const workflow = fs.readFileSync(path.join(workflowDirectory, file), "utf8");
    assertPrefixTargets(workflow, label);
  }
}

const documents = ["README.md", "vibecode-matt-stack项目创建指南.md"];
for (const document of documents) {
  const fullPath = path.join(REPO_ROOT, document);
  if (!fs.existsSync(fullPath)) continue;

  const content = fs.readFileSync(fullPath, "utf8");
  for (const match of content.matchAll(/npm\s+run\s+([A-Za-z0-9:_-]+)/g)) {
    if (!Object.hasOwn(scripts, match[1])) {
      fail(`${document} references missing npm script '${match[1]}'`);
    }
  }
}

console.log("repository configuration consistency passed");
