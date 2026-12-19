#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..");
const VENDOR_DIR = path.join(REPO_ROOT, "vendor");
const STAGING_DIR = path.join(VENDOR_DIR, `.update-node-${process.pid}`);
const VC_REPO = process.env.VIBECODE_KIT_REPO || "withkynam/vibecode-pro-max-kit";
const VC_REF = process.env.VIBECODE_KIT_REF || "main";
const MATT_REPO = process.env.MATT_SKILLS_REPO || "mattpocock/skills";
const MATT_REF = process.env.MATT_SKILLS_REF || "main";

function fail(message) {
  throw new Error(message);
}

function runTar(args) {
  const result = spawnSync("tar", args, { encoding: "utf8" });
  if (result.status !== 0) {
    fail(result.stderr || `tar exited with status ${result.status}`);
  }
}

function powershellQuote(value) {
  return `'${value.replaceAll("'", "''")}'`;
}

function downloadFile(url, destination) {
  let result;

  if (process.platform === "win32") {
    const command = [
      "$ProgressPreference = 'SilentlyContinue';",
      `Invoke-WebRequest -UseBasicParsing -Uri ${powershellQuote(url)}`,
      `-Headers @{ 'User-Agent' = 'vibecode-matt-stack-vendor-updater' }`,
      `-OutFile ${powershellQuote(destination)}`,
    ].join(" ");
    result = spawnSync("powershell.exe", ["-NoProfile", "-Command", command], {
      encoding: "utf8",
    });
  } else {
    result = spawnSync(
      "curl",
      [
        "-fsSL",
        "--retry",
        "3",
        "--retry-delay",
        "2",
        "--connect-timeout",
        "15",
        "--max-time",
        "300",
        "-A",
        "vibecode-matt-stack-vendor-updater",
        url,
        "-o",
        destination,
      ],
      { encoding: "utf8" },
    );
  }

  if (result.status !== 0) {
    fail(result.stderr || `download failed: ${url}`);
  }
}

function fetchJson(url, destination) {
  downloadFile(url, destination);
  return JSON.parse(fs.readFileSync(destination, "utf8"));
}

async function resolveCommit(repository, ref) {
  const data = await fetchJson(
    `https://api.github.com/repos/${repository}/commits/${encodeURIComponent(ref)}`,
    path.join(STAGING_DIR, `${repository.replace("/", "-")}.json`),
  );
  if (!data.sha) fail(`could not resolve ${repository}@${ref}`);
  return data.sha;
}

function replaceDirectory(source, target) {
  if (!target.startsWith(VENDOR_DIR + path.sep)) {
    fail(`refusing to replace path outside vendor: ${target}`);
  }
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(source, target, { recursive: true });
}

async function main() {
  if (fs.existsSync(STAGING_DIR)) fail(`staging path already exists: ${STAGING_DIR}`);
  fs.mkdirSync(STAGING_DIR, { recursive: true });

  try {
    const [vcCommit, mattCommit] = await Promise.all([
      resolveCommit(VC_REPO, VC_REF),
      resolveCommit(MATT_REPO, MATT_REF),
    ]);

    const vcArchive = path.join(STAGING_DIR, "vibecode.tar.gz");
    const mattArchive = path.join(STAGING_DIR, "matt.tar.gz");
    const vcSource = path.join(STAGING_DIR, "vibecode");
    const mattSource = path.join(STAGING_DIR, "matt");

    await Promise.all([
      Promise.resolve(
        downloadFile(`https://codeload.github.com/${VC_REPO}/tar.gz/${vcCommit}`, vcArchive),
      ),
      Promise.resolve(
        downloadFile(`https://codeload.github.com/${MATT_REPO}/tar.gz/${mattCommit}`, mattArchive),
      ),
    ]);

    fs.mkdirSync(vcSource, { recursive: true });
    fs.mkdirSync(mattSource, { recursive: true });

    runTar([
      "-xzf",
      vcArchive,
      "-C",
      vcSource,
      "--strip-components=1",
      "--exclude=*/.agents",
      "--exclude=*/.agents/*",
    ]);
    runTar([
      "-xzf",
      mattArchive,
      "-C",
      mattSource,
      "--strip-components=1",
      "--exclude=*/AGENTS.md",
    ]);

    const mattClaude = path.join(mattSource, "CLAUDE.md");
    const mattAgents = path.join(mattSource, "AGENTS.md");
    if (fs.existsSync(mattClaude) && !fs.existsSync(mattAgents)) {
      fs.copyFileSync(mattClaude, mattAgents);
    }

    if (!fs.existsSync(path.join(vcSource, "install.sh"))) {
      fail("vibecode snapshot is missing install.sh");
    }
    if (!fs.existsSync(path.join(mattSource, "skills"))) {
      fail("mattpocock snapshot is missing skills/");
    }

    replaceDirectory(vcSource, path.join(VENDOR_DIR, "vibecode-pro-max-kit"));
    replaceDirectory(mattSource, path.join(VENDOR_DIR, "mattpocock-skills"));

    const metadata = {
      capturedAt: new Date().toISOString(),
      sources: {
        "vibecode-pro-max-kit": {
          repository: `https://github.com/${VC_REPO}`,
          ref: VC_REF,
          commit: vcCommit,
        },
        "mattpocock-skills": {
          repository: `https://github.com/${MATT_REPO}`,
          ref: MATT_REF,
          commit: mattCommit,
        },
      },
    };
    fs.writeFileSync(
      path.join(VENDOR_DIR, "UPSTREAM.json"),
      `${JSON.stringify(metadata, null, 2)}\n`,
    );

    console.log("Offline vendor snapshots updated:");
    console.log(`  vibecode-pro-max-kit: ${vcCommit}`);
    console.log(`  mattpocock-skills:    ${mattCommit}`);
  } finally {
    fs.rmSync(STAGING_DIR, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
});
