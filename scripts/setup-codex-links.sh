#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="${1:-$(pwd)}"
CODEX_DIR="$PROJECT_ROOT/.codex"
CODEX_PROJECT_DOC_MAX_BYTES="${CODEX_PROJECT_DOC_MAX_BYTES:-65536}"

create_directory_link() {
  local source_dir="$1"
  local target="$2"
  local relative_target="$3"
  local link_name
  link_name="$(basename "$target")"

  # Git Bash may emulate `ln -s` by copying the directory. Use a junction
  # instead so .codex/ mirrors .claude/ on Windows without extra privileges.
  if [ -n "${MSYSTEM:-}" ] && command -v cygpath >/dev/null 2>&1 &&
    command -v cmd.exe >/dev/null 2>&1; then
    if cmd.exe //d //c mklink //J \
      "$(cygpath -w "$target")" "$(cygpath -w "$source_dir")" >/dev/null 2>&1; then
      return
    fi
  fi

  if ln -s "$relative_target" "$target" 2>/dev/null; then
    return
  fi

  echo "  Warning: could not create a directory link for .codex/$link_name; copying instead."
  cp -R "$source_dir" "$target"
}

existing_directory_is_current() {
  local target="$1"
  local source_dir="$2"

  [ -d "$target" ] && diff -qr "$source_dir" "$target" >/dev/null 2>&1
}

configure_codex_doc_budget() {
  local config="$CODEX_DIR/config.toml"
  local temp="${config}.tmp.$$"
  local current

  case "$CODEX_PROJECT_DOC_MAX_BYTES" in
    ''|*[!0-9]*)
      echo "Error: CODEX_PROJECT_DOC_MAX_BYTES must be an integer." >&2
      exit 1
      ;;
  esac

  if [ ! -f "$config" ]; then
    : > "$config"
  fi

  current="$(
    sed -n 's/^[[:space:]]*project_doc_max_bytes[[:space:]]*=[[:space:]]*\([0-9][0-9]*\).*/\1/p' \
      "$config" | head -n 1
  )"

  if [ -n "$current" ] && [ "$current" -ge "$CODEX_PROJECT_DOC_MAX_BYTES" ]; then
    echo "  .codex/config.toml keeps project_doc_max_bytes=$current."
    return
  fi

  if [ -n "$current" ]; then
    sed "s/^[[:space:]]*project_doc_max_bytes[[:space:]]*=.*/project_doc_max_bytes = $CODEX_PROJECT_DOC_MAX_BYTES/" \
      "$config" > "$temp"
  else
    awk -v setting="project_doc_max_bytes = $CODEX_PROJECT_DOC_MAX_BYTES" '
      BEGIN { inserted = 0 }
      !inserted && /^[[:space:]]*\[/ {
        print "# vibecode-matt-stack: preserve the full Codex instruction budget."
        print setting
        inserted = 1
      }
      { print }
      END {
        if (!inserted) {
          print "# vibecode-matt-stack: preserve the full Codex instruction budget."
          print setting
        }
      }
    ' "$config" > "$temp"
  fi

  mv "$temp" "$config"
  echo "  .codex/config.toml project_doc_max_bytes=$CODEX_PROJECT_DOC_MAX_BYTES."
}

if [ ! -d "$CODEX_DIR" ]; then
  echo "  Warning: .codex/ does not exist; skipping Codex link setup."
  exit 0
fi

for directory_name in agents skills; do
  target="$CODEX_DIR/$directory_name"
  source_dir="$PROJECT_ROOT/.claude/$directory_name"
  relative_target="../.claude/$directory_name"

  if [ ! -d "$source_dir" ]; then
    echo "  Warning: .claude/$directory_name does not exist; skipping."
    continue
  fi

  if [ -L "$target" ]; then
    rm "$target"
  elif existing_directory_is_current "$target" "$source_dir"; then
    echo "  .codex/$directory_name already mirrors .claude/$directory_name; skipping."
    continue
  elif [ -e "$target" ]; then
    backup="$target.bak.$(date +%s)"
    echo "  Backing up existing .codex/$directory_name to $backup"
    mv "$target" "$backup"
  fi

  create_directory_link "$source_dir" "$target" "$relative_target"
done

configure_codex_doc_budget

echo "Codex symlinks configured."
