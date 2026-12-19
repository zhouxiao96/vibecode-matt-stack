#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
TMP_ROOT="${TMPDIR:-/tmp}/vibecode-matt-upstream-$$"
PROJECT_ROOT="$TMP_ROOT/project"
INSTALL_LOG="$TMP_ROOT/install.log"
KEEP_TMP="${KEEP_TMP:-0}"

if [ -e "$TMP_ROOT" ]; then
  echo "Error: temporary path already exists: $TMP_ROOT" >&2
  exit 1
fi

cleanup() {
  if [ "$KEEP_TMP" = 1 ]; then
    echo "Preserved verification workspace: $TMP_ROOT"
    return
  fi
  rm -rf "$TMP_ROOT"
}
trap cleanup EXIT

mkdir -p "$PROJECT_ROOT"
git -C "$PROJECT_ROOT" init -q

if ! bash "$REPO_ROOT/scripts/install.sh" "$PROJECT_ROOT" >"$INSTALL_LOG" 2>&1; then
  cat "$INSTALL_LOG" >&2
  exit 1
fi

required_files=(
  ".claude/agents/vc-execute-agent.md"
  ".claude/agents/vc-validate-agent.md"
  ".claude/agents/vc-spec-agent.md"
  ".claude/agents/vc-update-process-agent.md"
  ".claude/skills/tdd/SKILL.md"
  ".claude/skills/grill-me/SKILL.md"
  ".claude/skills/domain-modeling/SKILL.md"
  ".codex/agents/vc-execute-agent.md"
  ".codex/skills/tdd/SKILL.md"
)

for required_file in "${required_files[@]}"; do
  if [ ! -f "$PROJECT_ROOT/$required_file" ]; then
    echo "Error: missing installed file: $required_file" >&2
    exit 1
  fi
done

for agent in vc-execute-agent vc-validate-agent vc-spec-agent vc-update-process-agent; do
  marker_count="$(
    grep -Fc "## Integrated Skills (Matt Pocock)" \
      "$PROJECT_ROOT/.claude/agents/$agent.md"
  )"
  if [ "$marker_count" -ne 1 ]; then
    echo "Error: expected one integration marker in $agent.md, found $marker_count" >&2
    exit 1
  fi
done

echo "real vibecode + matt stack verification passed"
