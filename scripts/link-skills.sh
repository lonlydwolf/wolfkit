#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/link-skills.sh [--dry-run] [--unlink] [--help]

Symlinks active Wolfkit skills from skills/core/* (and skills/incubating/* if
present; never skills/archive/*) into:
  $HOME/.agents/skills/<name>  -> <repo>/skills/<collection>/<name>
  $HOME/.claude/skills/<name>  -> ../../.agents/skills/<name> (adjusted for
                                   physical paths on shared or symlinked
                                   ~/.claude dotfiles layouts)

Any existing symlink pointing into this repository's skills/ tree is treated as
managed (including dangling links after promotion or archival), and links for
skills that are no longer active are pruned automatically.

Options:
  --dry-run, -n   Show planned actions without modifying the filesystem
  --unlink        Remove managed symlinks created by this script
  --help, -h      Show this help message

Exit codes:
  0  All operations succeeded
  1  Filesystem error, unreachable SKILL.md, or invalid invocation
  2  One or more targets were skipped due to non-symlink or unrelated symlink conflicts
EOF
}

DRY_RUN=0
UNLINK=0

while (($# > 0)); do
  case "$1" in
    --dry-run|-n)
      DRY_RUN=1
      shift
      ;;
    --unlink)
      UNLINK=1
      shift
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      echo "error: unknown option '$1'" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ -z "${HOME:-}" ]]; then
  echo "error: HOME is not set" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd -P)"
REPO_SKILLS_PREFIX="$REPO_ROOT/skills/"

# Resolve the physical path of an existing or not-yet-existing path by walking
# up to the nearest existing ancestor and calling pwd -P.
resolve_physical_path() {
  local target="$1"
  local suffix=""
  local cur="$target"

  while [[ ! -e "$cur" ]]; do
    local base
    base="$(basename "$cur")"
    local parent
    parent="$(dirname "$cur")"
    if [[ "$parent" == "$cur" ]]; then
      printf '%s' "$target"
      return 0
    fi
    if [[ -z "$suffix" ]]; then
      suffix="$base"
    else
      suffix="$base/$suffix"
    fi
    cur="$parent"
  done

  local phys_base
  if [[ -d "$cur" ]]; then
    phys_base="$(cd "$cur" && pwd -P)"
  else
    local dir_part
    dir_part="$(cd "$(dirname "$cur")" && pwd -P)"
    phys_base="$dir_part/$(basename "$cur")"
  fi

  if [[ -z "$suffix" ]]; then
    printf '%s' "$phys_base"
  else
    printf '%s/%s' "${phys_base%/}" "$suffix"
  fi
}

# Resolve a symlink's target into a physical path (returns non-zero if dangling
# or unreadable).
resolve_symlink_target() {
  local link_path="$1"
  local raw_target
  raw_target="$(readlink "$link_path")" || return 1

  local resolved
  if [[ "$raw_target" == /* ]]; then
    resolved="$raw_target"
  else
    local link_dir_phys
    link_dir_phys="$(cd "$(dirname "$link_path")" && pwd -P)" || return 1
    resolved="$link_dir_phys/$raw_target"
  fi

  if [[ -d "$resolved" ]]; then
    (cd "$resolved" && pwd -P)
    return $?
  fi
  return 1
}

# Compute relative path from one physical absolute directory to another.
relpath_dir() {
  local from="$1"
  local to="$2"
  local IFS='/'
  local -a from_parts=()
  local -a to_parts=()
  read -ra from_parts <<< "${from#/}"
  read -ra to_parts <<< "${to#/}"

  local i=0
  while (( i < ${#from_parts[@]} && i < ${#to_parts[@]} )) && [[ "${from_parts[i]}" == "${to_parts[i]}" ]]; do
    ((i += 1))
  done

  local -a rel=()
  local j
  for (( j = i; j < ${#from_parts[@]}; j++ )); do
    rel+=("..")
  done
  for (( j = i; j < ${#to_parts[@]}; j++ )); do
    rel+=("${to_parts[j]}")
  done

  if (( ${#rel[@]} == 0 )); then
    printf '.'
  else
    local IFS='/'
    printf '%s' "${rel[*]}"
  fi
}

AGENTS_DIR="$HOME/.agents/skills"
CLAUDE_DIR="$HOME/.claude/skills"

# Collect active skills from skills/core/* and skills/incubating/* (never skills/archive/*).
declare -a SKILL_DIRS=()
declare -a SKILL_NAMES=()
for collection in core incubating; do
  collection_path="$REPO_ROOT/skills/$collection"
  if [[ -d "$collection_path" && ! -L "$collection_path" ]]; then
    collection_phys="$(cd "$collection_path" && pwd -P)"
    for candidate in "$collection_path"/*; do
      if [[ -d "$candidate" && ! -L "$candidate" && -f "$candidate/SKILL.md" ]]; then
        phys_dir="$(cd "$candidate" && pwd -P)"
        if [[ "$phys_dir" != "$collection_phys/"* ]]; then
          continue
        fi
        SKILL_DIRS+=("$phys_dir")
        SKILL_NAMES+=("$(basename "$phys_dir")")
      fi
    done
  fi
done

if (( ${#SKILL_DIRS[@]} == 0 )); then
  echo "error: no active skills found under $REPO_ROOT/skills/{core,incubating}" >&2
  exit 1
fi

is_active_skill_name() {
  local needle="$1"
  local active
  for active in "${SKILL_NAMES[@]}"; do
    if [[ "$active" == "$needle" ]]; then
      return 0
    fi
  done
  return 1
}

HAS_ERROR=0
HAS_SKIP=0

if (( UNLINK == 0 && DRY_RUN == 0 )); then
  if ! mkdir -p "$AGENTS_DIR"; then
    echo "error: failed to create directory $AGENTS_DIR" >&2
    exit 1
  fi
  if ! mkdir -p "$CLAUDE_DIR"; then
    echo "error: failed to create directory $CLAUDE_DIR" >&2
    exit 1
  fi
fi

AGENTS_PHYS="$(resolve_physical_path "$AGENTS_DIR")"
CLAUDE_PHYS="$(resolve_physical_path "$CLAUDE_DIR")"
SHARED_SKILLS_DIR=0
CLAUDE_TO_AGENTS_REL=""

if [[ "$CLAUDE_PHYS" == "$AGENTS_PHYS" ]]; then
  SHARED_SKILLS_DIR=1
else
  CLAUDE_TO_AGENTS_REL="$(relpath_dir "$CLAUDE_PHYS" "$AGENTS_PHYS")"
fi

is_under_repo_skills() {
  local p="$1"
  [[ "$p" == "$REPO_SKILLS_PREFIX"* ]]
}

# A link in ~/.agents/skills/ is managed by this repository if it is a symlink
# whose raw or resolved target points into $REPO_ROOT/skills/ (including
# dangling links left behind after a skill moves between collections).
is_agents_link_ours() {
  local link_path="$1"
  [[ -L "$link_path" ]] || return 1

  local raw_target
  raw_target="$(readlink "$link_path")" || return 1
  if is_under_repo_skills "$raw_target"; then
    return 0
  fi

  local resolved=""
  if resolved="$(resolve_symlink_target "$link_path" 2>/dev/null)" && is_under_repo_skills "$resolved"; then
    return 0
  fi

  # Also handle relative dangling symlinks whose lexical physical target lands
  # inside $REPO_ROOT/skills/.
  if [[ "$raw_target" != /* ]]; then
    local link_dir_phys
    link_dir_phys="$(cd "$(dirname "$link_path")" && pwd -P 2>/dev/null || true)"
    if [[ -n "$link_dir_phys" ]]; then
      local phys_candidate
      phys_candidate="$(resolve_physical_path "$link_dir_phys/$raw_target")"
      if is_under_repo_skills "$phys_candidate"; then
        return 0
      fi
    fi
  fi

  return 1
}

is_claude_link_ours() {
  local link_path="$1"
  local expected_rel="$2"
  local expected_agents_entry="$3"
  [[ -L "$link_path" ]] || return 1

  local raw_target
  raw_target="$(readlink "$link_path")" || return 1
  if [[ "$raw_target" == "$expected_rel" ]] || is_under_repo_skills "$raw_target"; then
    return 0
  fi

  local resolved=""
  if resolved="$(resolve_symlink_target "$link_path" 2>/dev/null)"; then
    if is_under_repo_skills "$resolved" || [[ "$resolved" == "$expected_agents_entry" ]]; then
      return 0
    fi
  fi
  return 1
}

remove_managed_pair() {
  local name="$1"
  local action_verb="$2"
  local past_verb="$3"
  local agents_link="$AGENTS_DIR/$name"
  local claude_link="$CLAUDE_DIR/$name"
  local claude_target="$CLAUDE_TO_AGENTS_REL/$name"
  local agents_entry_phys="$AGENTS_PHYS/$name"

  local agents_is_conflict=0
  if [[ -e "$agents_link" || -L "$agents_link" ]]; then
    if ! is_agents_link_ours "$agents_link"; then
      agents_is_conflict=1
    fi
  fi

  # 1. Remove claude_link first (while agents_link still resolves) when not shared.
  if (( SHARED_SKILLS_DIR == 0 )); then
    if [[ -e "$claude_link" || -L "$claude_link" ]]; then
      if (( agents_is_conflict == 0 )) && is_claude_link_ours "$claude_link" "$claude_target" "$agents_entry_phys"; then
        if (( DRY_RUN == 1 )); then
          echo "[dry-run] $action_verb $claude_link"
        else
          if ! rm "$claude_link"; then
            echo "error: failed to $action_verb $claude_link" >&2
            HAS_ERROR=1
          else
            echo "$past_verb $claude_link"
          fi
        fi
      else
        echo "warn: skipping conflict at $claude_link (not managed by this repository)" >&2
        HAS_SKIP=1
      fi
    fi
  fi

  # 2. Remove agents_link.
  if [[ -e "$agents_link" || -L "$agents_link" ]]; then
    if (( agents_is_conflict == 0 )); then
      if (( DRY_RUN == 1 )); then
        echo "[dry-run] $action_verb $agents_link"
      else
        if ! rm "$agents_link"; then
          echo "error: failed to $action_verb $agents_link" >&2
          HAS_ERROR=1
        else
          echo "$past_verb $agents_link"
        fi
      fi
    else
      echo "warn: skipping conflict at $agents_link (not managed by this repository)" >&2
      HAS_SKIP=1
    fi
  fi
}

# Prune stale symlinks pointing into this repository's skills/ tree that are no
# longer active (for example, skills archived or removed).
prune_stale_managed_links() {
  local action_verb="$1"
  local past_verb="$2"
  local entry entry_name

  if [[ -d "$AGENTS_DIR" ]]; then
    for entry in "$AGENTS_DIR"/*; do
      [[ -e "$entry" || -L "$entry" ]] || continue
      entry_name="$(basename "$entry")"
      if is_active_skill_name "$entry_name"; then
        continue
      fi
      if is_agents_link_ours "$entry"; then
        remove_managed_pair "$entry_name" "$action_verb" "$past_verb"
      fi
    done
  fi

  if (( SHARED_SKILLS_DIR == 0 )) && [[ -d "$CLAUDE_DIR" ]]; then
    for entry in "$CLAUDE_DIR"/*; do
      [[ -e "$entry" || -L "$entry" ]] || continue
      entry_name="$(basename "$entry")"
      if is_active_skill_name "$entry_name"; then
        continue
      fi
      if is_agents_link_ours "$entry"; then
        remove_managed_pair "$entry_name" "$action_verb" "$past_verb"
      fi
    done
  fi
}

for skill_src in "${SKILL_DIRS[@]}"; do
  name="$(basename "$skill_src")"
  agents_link="$AGENTS_DIR/$name"
  claude_link="$CLAUDE_DIR/$name"
  claude_target="$CLAUDE_TO_AGENTS_REL/$name"
  agents_entry_phys="$AGENTS_PHYS/$name"

  if (( UNLINK == 1 )); then
    remove_managed_pair "$name" "unlink" "unlinked"
    continue
  fi

  # Link mode:
  # 1. Link $HOME/.agents/skills/<name> -> <skill_src>.
  if [[ -e "$agents_link" || -L "$agents_link" ]]; then
    if ! is_agents_link_ours "$agents_link"; then
      echo "warn: skipping $name: conflict at $agents_link (existing non-symlink or unrelated symlink)" >&2
      HAS_SKIP=1
      continue
    fi
  fi

  if (( DRY_RUN == 1 )); then
    echo "[dry-run] link $agents_link -> $skill_src"
  else
    if ! ln -sfn "$skill_src" "$agents_link"; then
      echo "error: failed to create symlink $agents_link -> $skill_src" >&2
      HAS_ERROR=1
      continue
    fi
    if [[ ! -f "$agents_link/SKILL.md" ]]; then
      echo "error: $agents_link/SKILL.md is not reachable after linking" >&2
      HAS_ERROR=1
      continue
    fi
    echo "linked $agents_link -> $skill_src"
  fi

  # 2. Link $HOME/.claude/skills/<name> -> <relative path to .agents/skills/<name>>,
  #    unless ~/.claude/skills and ~/.agents/skills resolve to the same physical directory.
  if (( SHARED_SKILLS_DIR == 1 )); then
    if (( DRY_RUN == 1 )); then
      echo "[dry-run] shared skills directory ($CLAUDE_PHYS); $claude_link already points to $skill_src"
    else
      if [[ ! -f "$claude_link/SKILL.md" ]]; then
        echo "error: $claude_link/SKILL.md is not reachable through shared directory $CLAUDE_PHYS" >&2
        HAS_ERROR=1
        continue
      fi
    fi
    continue
  fi

  if [[ -e "$claude_link" || -L "$claude_link" ]]; then
    if ! is_claude_link_ours "$claude_link" "$claude_target" "$agents_entry_phys"; then
      echo "warn: skipping Claude link for $name: conflict at $claude_link (existing non-symlink or unrelated symlink)" >&2
      HAS_SKIP=1
      continue
    fi
  fi

  if (( DRY_RUN == 1 )); then
    echo "[dry-run] link $claude_link -> $claude_target"
  else
    if ! ln -sfn "$claude_target" "$claude_link"; then
      echo "error: failed to create symlink $claude_link -> $claude_target" >&2
      HAS_ERROR=1
      continue
    fi
    if [[ ! -f "$claude_link/SKILL.md" ]]; then
      echo "error: $claude_link/SKILL.md is not reachable after linking" >&2
      HAS_ERROR=1
      continue
    fi
    echo "linked $claude_link -> $claude_target"
  fi
done

if (( UNLINK == 1 )); then
  prune_stale_managed_links "unlink" "unlinked"
else
  prune_stale_managed_links "prune" "pruned"
fi

if (( HAS_ERROR != 0 )); then
  exit 1
fi
if (( HAS_SKIP != 0 )); then
  exit 2
fi
exit 0
