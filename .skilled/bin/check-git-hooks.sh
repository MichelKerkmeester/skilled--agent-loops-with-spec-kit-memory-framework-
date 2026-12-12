#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: Check Git Hooks
# ───────────────────────────────────────────────────────────────
# Detect-and-warn guard for AI SessionStart hook chains.
#
# Companion to install-git-hooks.sh. A SessionStart hook cannot install missing
# git hooks into an already-running session, but it CAN warn the operator when a
# versioned hook under .opencode/scripts/git-hooks/ has no matching effective
# hook symlink — the state a fresh clone or a forgotten install step leaves behind,
# and the same silent gap that can drop post-merge/post-rewrite autostash-guard
# coverage.
#
# Live-sync self-heal: with the live-sync loop enabled (SYSTEM_LIVE_SYNC_DISABLED
# absent), this guard also auto-runs the installer from the MAIN checkout so a
# fresh clone heals itself without an operator step. It never auto-installs from
# a linked worktree, and disabling the guard or the live-sync loop stops it.
#
# Wire it into any runtime's SessionStart hook chain, e.g. as an extra hook command:
#   bash /abs/path/.opencode/bin/check-git-hooks.sh
#
# It is intentionally non-fatal: it prints one warning line naming every invalid
# hook to stderr and always exits 0, so it never blocks a session.
#
# Silence with SPECKIT_GIT_HOOKS_GUARD=off.

set -euo pipefail

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

[ "${SPECKIT_GIT_HOOKS_GUARD:-on}" = "off" ] && exit 0

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"

# >>> source-root selection (identical in every hook script)
# The source tree sits under .skilled or .opencode, and a checkout may carry both, one,
# or an empty placeholder of either. The authored sentinel inside the tree decides,
# never a directory existing, and .skilled wins when both carry it. These scripts run
# for every repository on the machine, so a missing file means either this repository
# ships no toolchain or its install is broken, and the same sentinel tells them apart.
SOURCE_ROOT="$REPO_ROOT/.skilled"
[[ -f "$SOURCE_ROOT/skills/system-spec-kit/SKILL.md" ]] || SOURCE_ROOT="$REPO_ROOT/.opencode"
_in_toolchain_repo() {
  [[ -n "$REPO_ROOT" && -f "$SOURCE_ROOT/skills/system-spec-kit/SKILL.md" ]]
}
# <<< source-root selection

# shared hook kill-switch (master + per-concern); fail-open if guard absent
__hf_root="$REPO_ROOT"
__hook_flags_loaded=0
if [ -n "$__hf_root" ] && [ -r "$SOURCE_ROOT/hooks/shared/hook-flags.sh" ]; then
  # shellcheck source=/dev/null
  . "$SOURCE_ROOT/hooks/shared/hook-flags.sh"
  __hook_flags_loaded=1
  hook_enabled git-hooks-check || exit 0
fi

# Not a git repo: nothing to guard.
[ -z "$REPO_ROOT" ] && exit 0

HOOK_SOURCE_DIR="$SOURCE_ROOT/scripts/git-hooks"
HOOK_TARGET_DIR="$(git -C "$REPO_ROOT" rev-parse --git-path hooks 2>/dev/null || true)"
[ -n "$HOOK_TARGET_DIR" ] || exit 0
case "$HOOK_TARGET_DIR" in
  /*) ;;
  *) HOOK_TARGET_DIR="$REPO_ROOT/$HOOK_TARGET_DIR" ;;
esac

# No versioned hook source in this checkout: nothing to guard, unless the checkout
# ships the toolchain, where the missing directory is itself worth a warning.
if [ ! -d "$HOOK_SOURCE_DIR" ]; then
  if _in_toolchain_repo; then
    printf '%s\n' "[check-git-hooks] WARNING: hook source directory is missing: $HOOK_SOURCE_DIR" >&2
  fi
  exit 0
fi

# ───────────────────────────────────────────────────────────────
# 2. HELPER FUNCTIONS
# ───────────────────────────────────────────────────────────────

canonical_path() {
  local path="$1"
  local path_dir
  local path_name
  path_dir="$(dirname "$path")"
  path_name="$(basename "$path")"
  (cd -P "$path_dir" 2>/dev/null && printf '%s/%s\n' "$(pwd -P)" "$path_name")
}

resolved_link_path() {
  local link_path="$1"
  local link_target
  link_target="$(readlink "$link_path" 2>/dev/null || true)"
  [ -n "$link_target" ] || return 1
  case "$link_target" in
    /*) ;;
    *) link_target="$(dirname "$link_path")/$link_target" ;;
  esac
  canonical_path "$link_target"
}

# ───────────────────────────────────────────────────────────────
# 3. MAIN LOGIC
# ───────────────────────────────────────────────────────────────

# A linked worktree shares the main checkout's hooks dir, and those links rightly point
# at the main checkout's scripts (a link into a session tree dies with the tree). Compare
# against that copy, or every correct link reads as mismatched from inside a worktree.
EXPECTED_SOURCE_DIR="$HOOK_SOURCE_DIR"
__git_dir="$(git -C "$REPO_ROOT" rev-parse --absolute-git-dir 2>/dev/null || true)"
__common_dir="$(cd "$REPO_ROOT" && cd "$(git rev-parse --git-common-dir 2>/dev/null)" 2>/dev/null && pwd -P || true)"
if [ -n "$__git_dir" ] && [ -n "$__common_dir" ] \
  && [ "$(cd "$__git_dir" && pwd -P)" != "$__common_dir" ] \
  && [ "$(basename "$__common_dir")" = ".git" ]; then
  __main_source_dir="$(dirname "$__common_dir")/$(basename "$SOURCE_ROOT")/scripts/git-hooks"
  [ -d "$__main_source_dir" ] && EXPECTED_SOURCE_DIR="$__main_source_dir"
fi

INVALID=()
for hook in "$HOOK_SOURCE_DIR"/*; do
  [ -f "$hook" ] || continue
  name="$(basename "$hook")"
  [ "$name" = "README.md" ] && continue
  target="$HOOK_TARGET_DIR/$name"
  if [ ! -L "$target" ]; then
    INVALID+=("$name (missing)")
  elif [ ! -e "$target" ]; then
    INVALID+=("$name (broken)")
  elif [ "$(resolved_link_path "$target" || true)" != "$(canonical_path "$EXPECTED_SOURCE_DIR/$name" || true)" ]; then
    INVALID+=("$name (mismatched)")
  elif [ ! -x "$target" ]; then
    INVALID+=("$name (non-executable)")
  fi
done

if [ "${#INVALID[@]}" -gt 0 ]; then
  JOINED="$(IFS=', '; echo "${INVALID[*]}")"
  printf '%s\n' "[check-git-hooks] Invalid git hook symlink(s): $JOINED. Fix: bash .opencode/scripts/install-git-hooks.sh (silence: SPECKIT_GIT_HOOKS_GUARD=off)" >&2

  # Self-heal: when live-sync is not disabled, repair the symlinks from the MAIN
  # checkout only. A linked worktree shares the main checkout's hooks dir, so
  # installing from a session tree would point the shared symlinks at scripts
  # that vanish when the worktree is removed — never auto-install there.
  __live_sync_enabled=1
  if [ "$__hook_flags_loaded" = "1" ]; then
    hook_enabled live-sync || __live_sync_enabled=0
  fi
  if [ "$__live_sync_enabled" = "1" ]; then
    _self_dir="$(git rev-parse --git-dir 2>/dev/null || true)"
    _self_common="$(git rev-parse --git-common-dir 2>/dev/null || true)"
    case "$_self_dir" in
      /*) ;;
      *) _self_dir="$REPO_ROOT/$_self_dir" ;;
    esac
    case "$_self_common" in
      /*) ;;
      *) _self_common="$REPO_ROOT/$_self_common" ;;
    esac
    if [ -n "$_self_dir" ] && [ -n "$_self_common" ] && [ "$_self_dir" = "$_self_common" ]; then
      if [ -f "$SOURCE_ROOT/scripts/install-git-hooks.sh" ]; then
        if bash "$SOURCE_ROOT/scripts/install-git-hooks.sh" >&2; then
          printf '%s\n' "[check-git-hooks] auto-installed git hook symlinks (self-heal)" >&2
        else
          printf '%s\n' "[check-git-hooks] self-heal install failed; run it manually" >&2
        fi
      elif _in_toolchain_repo; then
        printf '%s\n' "[check-git-hooks] WARNING: self-heal skipped, installer is missing: $SOURCE_ROOT/scripts/install-git-hooks.sh" >&2
      fi
    fi
  fi
fi

exit 0
