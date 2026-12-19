#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
VIBECODE_VENDOR_DIR="$REPO_ROOT/vendor/vibecode-pro-max-kit"
PROJECT_ROOT="${1:-$(pwd)}"

if [ ! -d "$PROJECT_ROOT" ]; then
  echo "Error: project directory does not exist: $PROJECT_ROOT" >&2
  exit 1
fi

PROJECT_ROOT="$(cd -- "$PROJECT_ROOT" && pwd)"
cd "$PROJECT_ROOT"

echo "=================================================="
echo "  vibecode-matt-stack installer"
echo "  vibecode (process) + matt (discipline)"
echo "=================================================="
echo

if [ ! -d ".git" ]; then
  echo "Error: run this installer from the root of a git repository." >&2
  exit 1
fi

for command_name in git node tar bash; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "Error: required command not found: $command_name" >&2
    exit 1
  fi
done

BOOTSTRAP_DIR=""

cleanup_bootstrap() {
  if [ -n "$BOOTSTRAP_DIR" ]; then
    rm -rf "$BOOTSTRAP_DIR"
  fi
}
trap cleanup_bootstrap EXIT

prepare_vibecode_source() {
  local source_dir="$1"
  local destination="$2"

  mkdir -p "$destination"
  (
    cd "$source_dir"
    tar --exclude=.git --exclude=node_modules -cf - .
  ) | (
    cd "$destination"
    tar -xf -
  )
}

patch_vibecode_manifest_resolver() {
  local source_dir="$1"
  local resolver="$source_dir/resolve-manifest.mjs"
  local patched="$resolver.patched"

  if [ ! -f "$resolver" ]; then
    echo "Error: vibecode manifest resolver not found: $resolver" >&2
    exit 1
  fi

  if grep -Fq "exclude: []" "$resolver"; then
    sed 's/{ cwd: rootDir, exclude: \[\] }/{ cwd: rootDir, dot: true }/g' \
      "$resolver" > "$patched"
    mv "$patched" "$resolver"
  fi

  if ! grep -Fq "cwd: rootDir, dot: true" "$resolver"; then
    echo "Error: could not patch the vibecode Node 22 dotfile glob compatibility issue." >&2
    exit 1
  fi
}

VIBECODE_INSTALLED=false
if [ ! -f ".claude/agents/vc-execute-agent.md" ]; then
  echo "Installing vibecode-pro-max-kit..."
  BOOTSTRAP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/vibecode-kit-bootstrap.XXXXXX")"

  if [ -n "${VC_KIT_SOURCE:-}" ]; then
    if [ ! -d "$VC_KIT_SOURCE" ]; then
      echo "Error: VC_KIT_SOURCE is not a directory: $VC_KIT_SOURCE" >&2
      exit 1
    fi
    VIBECODE_INPUT_DIR="$VC_KIT_SOURCE"
  else
    VIBECODE_INPUT_DIR="$VIBECODE_VENDOR_DIR"
  fi

  if [ ! -f "$VIBECODE_INPUT_DIR/install.sh" ]; then
    echo "Error: bundled vibecode source not found at $VIBECODE_INPUT_DIR." >&2
    echo "Run 'npm run vendor:update' once while online to refresh vendor/." >&2
    exit 1
  fi

  VIBECODE_SOURCE="$BOOTSTRAP_DIR/kit"
  prepare_vibecode_source "$VIBECODE_INPUT_DIR" "$VIBECODE_SOURCE"
  patch_vibecode_manifest_resolver "$VIBECODE_SOURCE"

  set +e
  (
    cd "$PROJECT_ROOT"
    VC_KIT_SOURCE="$VIBECODE_SOURCE" bash "$VIBECODE_SOURCE/install.sh"
  )
  VIBECODE_STATUS=$?
  set -e

  echo
  for agent_file in \
    .claude/agents/vc-execute-agent.md \
    .claude/agents/vc-validate-agent.md \
    .claude/agents/vc-spec-agent.md \
    .claude/agents/vc-update-process-agent.md; do
    if [ ! -f "$agent_file" ]; then
      echo "Error: vibecode-pro-max-kit installation did not create $agent_file." >&2
      exit 1
    fi
  done

  if [ "$VIBECODE_STATUS" -ne 0 ]; then
    echo "Warning: vibecode-pro-max-kit exited with status $VIBECODE_STATUS,"
    echo "but all required agents were installed; continuing with integration."
  fi
  VIBECODE_INSTALLED=true
else
  echo "vibecode-pro-max-kit is already installed; skipping."
fi

echo "Optimizing Codex instruction budget..."
node "$SCRIPT_DIR/compact-codex-agents.mjs" "$PROJECT_ROOT"

echo "Installing Matt Pocock skills..."
bash "$SCRIPT_DIR/download-matt-skills.sh" "$PROJECT_ROOT"

echo "Patching vibecode agents..."
bash "$SCRIPT_DIR/patch-agents.sh" "$PROJECT_ROOT" "$REPO_ROOT"

echo "Configuring Codex links..."
bash "$SCRIPT_DIR/setup-codex-links.sh" "$PROJECT_ROOT"

echo
echo "=================================================="
echo "  Installation complete"
echo "=================================================="
if [ "$VIBECODE_INSTALLED" = true ]; then
  echo "  vibecode is installed, but its repository scan is still manual."
  echo "  Run 'vc-setup' in Claude Code before starting your first task."
  echo
fi
echo "  autopilot full: <your task>"
echo
echo "  Manually trigger Matt Pocock skills:"
echo "  /tdd, /diagnosing-bugs, /grill-me"
echo "  /improve-codebase-architecture"
echo "=================================================="
