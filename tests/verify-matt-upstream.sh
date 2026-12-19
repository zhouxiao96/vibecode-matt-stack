#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
MATT_SKILLS_SOURCE="${MATT_SKILLS_SOURCE:-$REPO_ROOT/vendor/mattpocock-skills}"
TMP_ROOT="${TMPDIR:-/tmp}/vibecode-matt-upstream-$$"

if [ -e "$TMP_ROOT" ]; then
  echo "Error: temporary path already exists: $TMP_ROOT" >&2
  exit 1
fi

cleanup() {
  rm -rf "$TMP_ROOT"
}
trap cleanup EXIT

mkdir -p "$TMP_ROOT/project"

MATT_SKILLS_SOURCE="$MATT_SKILLS_SOURCE" \
  bash "$REPO_ROOT/scripts/download-matt-skills.sh" "$TMP_ROOT/project"

required_files=(
  "tdd/SKILL.md"
  "tdd/tests.md"
  "tdd/mocking.md"
  "diagnosing-bugs/SKILL.md"
  "grill-me/SKILL.md"
  "grill-with-docs/SKILL.md"
  "improve-codebase-architecture/SKILL.md"
  "domain-modeling/SKILL.md"
  "domain-modeling/GLOSSARY-FORMAT.md"
  "grilling/SKILL.md"
  "codebase-design/SKILL.md"
)

for required_file in "${required_files[@]}"; do
  if [ ! -f "$TMP_ROOT/project/.claude/skills/$required_file" ]; then
    echo "Error: missing upstream skill file: $required_file" >&2
    exit 1
  fi
done

echo "real Matt Pocock upstream verification passed"
