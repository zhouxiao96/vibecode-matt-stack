#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="${1:-$(pwd)}"
REPO_ROOT="${2:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)}"
AGENTS_DIR="$PROJECT_ROOT/.claude/agents"
MARKER="## Integrated Skills (Matt Pocock)"

patch_agent() {
  local agent_file="$1"
  local patch_file="$2"
  local full_path="$AGENTS_DIR/$agent_file"
  local patch_path="$REPO_ROOT/agents/$patch_file"

  if [ ! -f "$full_path" ]; then
    echo "  Warning: $agent_file does not exist; skipping."
    return
  fi

  if grep -Fq "$MARKER" "$full_path"; then
    echo "  $agent_file is already patched; skipping."
    return
  fi

  if [ ! -f "$patch_path" ]; then
    echo "Error: patch file does not exist: $patch_path" >&2
    exit 1
  fi

  echo "  Patching $agent_file"
  {
    printf '\n'
    cat "$patch_path"
  } >> "$full_path"
}

patch_agent "vc-execute-agent.md" "vc-execute-agent.patch.md"
patch_agent "vc-validate-agent.md" "vc-validate-agent.patch.md"
patch_agent "vc-spec-agent.md" "vc-spec-agent.patch.md"
patch_agent "vc-update-process-agent.md" "vc-update-process-agent.patch.md"

echo "Agent patches complete."
