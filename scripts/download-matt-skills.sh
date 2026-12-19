#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="${1:-$(pwd)}"
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
SKILLS_DIR="$PROJECT_ROOT/.claude/skills"
MATT_SKILLS_SOURCE="${MATT_SKILLS_SOURCE:-$REPO_ROOT/vendor/mattpocock-skills}"
STAGE_DIRS=()

cleanup() {
  local stage_dir

  for stage_dir in "${STAGE_DIRS[@]+"${STAGE_DIRS[@]}"}"; do
    rm -rf "$stage_dir"
  done

}
trap cleanup EXIT

# Source directory | installed name | source name | required?
# The dependencies are installed because the current upstream skills call them
# by name (tdd -> codebase-design; grill-* -> grilling/domain-modeling).
SKILLS=(
  "engineering|tdd|tdd|required"
  "engineering|diagnosing-bugs|diagnosing-bugs|required"
  "productivity|grill-me|grill-me|required"
  "engineering|grill-with-docs|grill-with-docs|required"
  "engineering|improve-codebase-architecture|improve-codebase-architecture|required"
  "engineering|domain-modeling|domain-modeling|optional"
  "productivity|shared-language|shared-language|optional"
  "productivity|grilling|grilling|optional"
  "engineering|codebase-design|codebase-design|optional"
)

usage_error() {
  echo "Error: $1" >&2
  exit 1
}

find_skill_directory() {
  local source_root="$1"
  local category="$2"
  local skill_name="$3"
  local preferred="$source_root/skills/$category/$skill_name"
  local matches=()
  local match

  if [ -f "$preferred/SKILL.md" ]; then
    printf '%s\n' "$preferred"
    return
  fi

  while IFS= read -r match; do
    [ -n "$match" ] && matches+=("$match")
  done < <(find "$source_root/skills" -mindepth 2 -maxdepth 2 -type d -name "$skill_name" -print 2>/dev/null)

  if [ "${#matches[@]}" -eq 1 ] && [ -f "${matches[0]}/SKILL.md" ]; then
    printf '%s\n' "${matches[0]}"
    return
  fi

  return 1
}

stage_skill_directory() {
  local source_dir="$1"
  local skill_name="$2"
  local stage_dir="$SKILLS_DIR/.${skill_name}.tmp.$$"

  rm -rf "$stage_dir"
  mkdir -p "$stage_dir"
  cp -R "$source_dir/." "$stage_dir/"

  if [ ! -f "$stage_dir/SKILL.md" ]; then
    rm -rf "$stage_dir"
    usage_error "skill '$skill_name' does not contain SKILL.md."
  fi

  STAGE_DIRS+=("$stage_dir")
  printf '%s\n' "$stage_dir"
}

stage_legacy_skill_file() {
  local legacy_file="$1"
  local skill_name="$2"
  local stage_dir="$SKILLS_DIR/.${skill_name}.tmp.$$"

  rm -rf "$stage_dir"
  mkdir -p "$stage_dir"
  cp "$legacy_file" "$stage_dir/SKILL.md"

  STAGE_DIRS+=("$stage_dir")
  printf '%s\n' "$stage_dir"
}

install_skill() {
  local category="$1"
  local skill_name="$2"
  local source_name="$3"
  local required="$4"
  local source_root="$5"
  local legacy_file="$source_root/skills/$source_name.md"
  local source_dir
  local stage_dir
  local target="$SKILLS_DIR/$skill_name"

  if source_dir="$(find_skill_directory "$source_root" "$category" "$source_name")"; then
    stage_dir="$(stage_skill_directory "$source_dir" "$skill_name")"
  elif [ -f "$legacy_file" ]; then
    stage_dir="$(stage_legacy_skill_file "$legacy_file" "$skill_name")"
  else
    if [ "$required" = required ]; then
      usage_error "could not find Matt Pocock skill '$source_name' in '$MATT_SKILLS_SOURCE'."
    fi
    echo "  -- $skill_name is not present in this Matt Pocock layout; skipping optional skill."
    return
  fi

  rm -rf "$target"
  mv "$stage_dir" "$target"
  echo "  -> $skill_name"
}

source_root="$MATT_SKILLS_SOURCE"
[ -d "$source_root/skills" ] ||
  usage_error "bundled Matt Pocock skills not found in '$MATT_SKILLS_SOURCE'. Run 'npm run vendor:update' while online to refresh vendor/."

mkdir -p "$SKILLS_DIR"

for skill_spec in "${SKILLS[@]}"; do
  IFS='|' read -r category skill_name source_name required <<< "$skill_spec"
  install_skill "$category" "$skill_name" "$source_name" "$required" "$source_root"
done

if [ ! -f "$SKILLS_DIR/domain-modeling/SKILL.md" ] &&
  [ ! -f "$SKILLS_DIR/shared-language/SKILL.md" ]; then
  usage_error "neither domain-modeling nor its legacy shared-language skill was found."
fi

echo "Matt Pocock skills installed in .claude/skills/."
