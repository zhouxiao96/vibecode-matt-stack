#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const PROJECT_ROOT = path.resolve(process.argv[2] || process.cwd());
const AGENTS_FILE = path.join(PROJECT_ROOT, "AGENTS.md");
const FULL_FILE = path.join(PROJECT_ROOT, "AGENTS.full.md");
const MAX_BYTES = 32768;
const MARKER = "<!-- vibecode-matt-stack: compact-codex-agents -->";
const KEEP_SECTIONS = [
  "## RIPER-5 Spec-Driven Development System",
  "## Shared Process Folder",
  "## Available Workflow Skills",
  "## Routing Protocol",
  "## Phase Transition Rules",
  "## Key Principles",
  "## Quick Start",
];
const FULL_REFERENCE = `## Full Codex Compatibility Reference

The complete upstream instruction set is preserved in \`AGENTS.full.md\`.
Read the relevant section there before using:

- the full mode-agent and specialist-agent inventory;
- large routing or delegation tables omitted from this compact entrypoint;
- success metrics, troubleshooting, resources, and porting notes.

Agent definitions remain available under \`.claude/agents/\` and \`.codex/agents/\`.
`;

function fail(message) {
  console.error(`Error: ${message}`);
  process.exitCode = 1;
}

function byteLength(value) {
  return Buffer.byteLength(value);
}

function compact(fullText, includeWorkflowSkills) {
  const lines = fullText.replace(/\r\n/g, "\n").split("\n");
  const headings = [];

  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index].startsWith("## ")) {
      headings.push({ index, title: lines[index] });
    }
  }

  if (headings.length === 0) {
    throw new Error("AGENTS.md has no top-level sections to compact");
  }

  const preamble = lines.slice(0, headings[0].index).join("\n");
  const sections = new Map();
  for (let index = 0; index < headings.length; index += 1) {
    const start = headings[index].index;
    const end = index + 1 < headings.length ? headings[index + 1].index : lines.length;
    sections.set(headings[index].title, lines.slice(start, end).join("\n"));
  }

  const parts = [MARKER, preamble];
  for (const title of KEEP_SECTIONS) {
    if (title === "## Available Workflow Skills" && !includeWorkflowSkills) continue;
    if (!sections.has(title)) {
      throw new Error(`AGENTS.md is missing required section: ${title}`);
    }
    parts.push(sections.get(title));
    if (title === "## Available Workflow Skills") parts.push(FULL_REFERENCE);
  }

  return `${parts.filter(Boolean).join("\n\n").trim()}\n`;
}

function main() {
  if (!fs.existsSync(AGENTS_FILE)) {
    fail(`AGENTS.md not found at ${AGENTS_FILE}`);
    return;
  }

  const currentText = fs.readFileSync(AGENTS_FILE, "utf8");
  const currentBytes = byteLength(currentText);

  if (currentBytes <= MAX_BYTES) {
    console.log(`  AGENTS.md already fits the Codex budget (${currentBytes} bytes).`);
    return;
  }

  const sourceText =
    currentText.startsWith(MARKER) && fs.existsSync(FULL_FILE)
      ? fs.readFileSync(FULL_FILE, "utf8")
      : currentText;

  if (!currentText.startsWith(MARKER)) {
    fs.writeFileSync(FULL_FILE, sourceText);
  }

  let output = compact(sourceText, true);
  if (byteLength(output) > MAX_BYTES) {
    output = compact(sourceText, false);
  }
  if (byteLength(output) > MAX_BYTES) {
    throw new Error(`compact AGENTS.md is still ${byteLength(output)} bytes`);
  }

  fs.writeFileSync(AGENTS_FILE, output);
  console.log(
    `  AGENTS.md compacted from ${currentBytes} to ${byteLength(output)} bytes; full copy in AGENTS.full.md.`,
  );
}

try {
  main();
} catch (error) {
  fail(error.message);
}
