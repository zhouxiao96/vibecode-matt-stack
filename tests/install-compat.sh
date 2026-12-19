#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
TMP_ROOT="$(mktemp -d "${TMPDIR:-/tmp}/vc-matt-test.XXXXXX")"

cleanup() {
  rm -rf "$TMP_ROOT"
}
trap cleanup EXIT

fail() {
  echo "FAIL: $1" >&2
  exit 1
}

assert_file() {
  [ -f "$1" ] || fail "expected file: $1"
}

assert_marker_count() {
  local file="$1"
  local count
  count="$(grep -Fc "## Integrated Skills (Matt Pocock)" "$file")"
  [ "$count" -eq 1 ] || fail "expected one integration marker in $file, found $count"
}

write_legacy_source() {
  local root="$1"
  local skill

  mkdir -p "$root/skills"
  for skill in tdd diagnosing-bugs grill-me grill-with-docs \
    improve-codebase-architecture shared-language; do
    {
      printf '%s\n' '---'
      printf 'name: %s\n' "$skill"
      printf '%s\n' 'description: legacy fixture'
      printf '%s\n' '---'
      printf '\n# %s\n' "$skill"
    } > "$root/skills/$skill.md"
  done
}

write_current_source() {
  local root="$1"
  local item
  local category
  local skill
  local items=(
    "engineering|tdd"
    "engineering|diagnosing-bugs"
    "productivity|grill-me"
    "engineering|grill-with-docs"
    "engineering|improve-codebase-architecture"
    "engineering|domain-modeling"
    "productivity|grilling"
    "engineering|codebase-design"
  )

  for item in "${items[@]}"; do
    IFS='|' read -r category skill <<< "$item"
    mkdir -p "$root/skills/$category/$skill"
    {
      printf '%s\n' '---'
      printf 'name: %s\n' "$skill"
      printf '%s\n' 'description: current fixture'
      printf '%s\n' '---'
      printf '\n# %s\n' "$skill"
    } > "$root/skills/$category/$skill/SKILL.md"
  done

  printf '# test guidance\n' > "$root/skills/engineering/tdd/tests.md"
}

write_fake_vibecode_source() {
  local root="$1"

  mkdir -p "$root"
  cat > "$root/install.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

SOURCE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
grep -Fq "cwd: rootDir, dot: true" "$SOURCE_DIR/resolve-manifest.mjs" ||
  {
    echo "fixture resolver was not patched" >&2
    exit 9
  }

mkdir -p .claude/agents .claude/skills .codex/agents .codex/skills
for agent in vc-execute-agent vc-validate-agent vc-spec-agent vc-update-process-agent; do
  printf '# %s\n\nVibecode fixture.\n' "$agent" > ".claude/agents/$agent.md"
done
printf '# agents fixture\n' > .codex/agents/legacy.md
printf '# skills fixture\n' > .codex/skills/legacy.md
EOF

  cat > "$root/resolve-manifest.mjs" <<'EOF'
fs.globSync(pattern, { cwd: rootDir, exclude: [] });
EOF
}

write_fake_node() {
  local bin_dir="$1"

  mkdir -p "$bin_dir"
  cat > "$bin_dir/node" <<'EOF'
#!/usr/bin/env bash
exit 0
EOF
  chmod +x "$bin_dir/node"
}

new_project() {
  local project="$1"

  mkdir -p "$project"
  git -C "$project" init -q
}

run_install_case() {
  local name="$1"
  local source="$2"
  local expect_nested="$3"
  local case_root="$TMP_ROOT/$name"
  local project="$case_root/project"
  local fake_vibecode_source="$case_root/fake-vibecode"
  local fake_bin="$case_root/bin"

  new_project "$project"
  write_fake_vibecode_source "$fake_vibecode_source"
  write_fake_node "$fake_bin"

  PATH="$fake_bin:$PATH" \
    VC_KIT_SOURCE="$fake_vibecode_source" \
    MATT_SKILLS_SOURCE="$source" \
    bash "$REPO_ROOT/scripts/install.sh" "$project" > "$case_root/first-run.log"

  assert_file "$project/.claude/agents/vc-execute-agent.md"
  assert_file "$project/.claude/skills/tdd/SKILL.md"
  assert_file "$project/.claude/skills/grill-me/SKILL.md"

  if [ "$expect_nested" = true ]; then
    assert_file "$project/.claude/skills/tdd/tests.md"
    assert_file "$project/.claude/skills/grilling/SKILL.md"
    assert_file "$project/.claude/skills/domain-modeling/SKILL.md"
    assert_file "$project/.claude/skills/codebase-design/SKILL.md"
  else
    assert_file "$project/.claude/skills/shared-language/SKILL.md"
  fi

  assert_marker_count "$project/.claude/agents/vc-execute-agent.md"
  assert_marker_count "$project/.claude/agents/vc-validate-agent.md"
  assert_marker_count "$project/.claude/agents/vc-spec-agent.md"
  assert_marker_count "$project/.claude/agents/vc-update-process-agent.md"

  [ -d "$project/.codex/agents" ] || fail "expected .codex/agents"
  [ -d "$project/.codex/skills" ] || fail "expected .codex/skills"
  [ -f "$project/.codex/agents/vc-execute-agent.md" ] ||
    fail "expected Codex agent link or copy"
  [ -f "$project/.codex/skills/tdd/SKILL.md" ] ||
    fail "expected Codex skill link or copy"
  grep -Fq "project_doc_max_bytes = 65536" "$project/.codex/config.toml" ||
    fail "expected Codex project document budget"

  PATH="$fake_bin:$PATH" \
    VC_KIT_SOURCE="$fake_vibecode_source" \
    MATT_SKILLS_SOURCE="$source" \
    bash "$REPO_ROOT/scripts/install.sh" "$project" > "$case_root/second-run.log"

  assert_marker_count "$project/.claude/agents/vc-execute-agent.md"
  assert_marker_count "$project/.claude/agents/vc-validate-agent.md"
  assert_marker_count "$project/.claude/agents/vc-spec-agent.md"
  assert_marker_count "$project/.claude/agents/vc-update-process-agent.md"
}

mkdir -p "$TMP_ROOT/legacy" "$TMP_ROOT/current"
write_legacy_source "$TMP_ROOT/legacy"
write_current_source "$TMP_ROOT/current"

run_install_case "legacy-layout" "$TMP_ROOT/legacy" false
run_install_case "current-layout" "$TMP_ROOT/current" true

echo "install compatibility tests passed"
