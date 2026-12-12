#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: MCP-FIGMA DOCTOR
# ───────────────────────────────────────────────────────────────
# mcp-figma doctor: REPORT-ONLY diagnostics. Changes nothing, installs nothing,
# never exposes the daemon token, never connects or patches.
#
# Exit Codes:
#   0 - The report was printed. Findings live in the report, not the status

set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=SCRIPTDIR/_common.sh
. "$HERE/_common.sh"

log "== mcp-figma doctor (read-only) =="

# Platform / runtime
case "$(uname -s)" in Darwin) ok "Platform: macOS";; *) warn "Platform: $(uname -s) (unsupported/unverified)";; esac
if command -v node >/dev/null 2>&1; then
  nm="$(node_major)"; { [ -n "$nm" ] && [ "$nm" -ge "$NODE_MIN_MAJOR" ] 2>/dev/null && ok "Node $(node -v)"; } || warn "Node $(node -v 2>/dev/null||echo none) (<$NODE_MIN_MAJOR)"
else warn "Node not found"; fi
if command -v npm >/dev/null 2>&1; then ok "npm $(npm -v)"; else warn "npm not found"; fi

# Binary identity (the collision check)
log "-- figma binary --"
if command -v figma-ds-cli >/dev/null 2>&1; then ok "figma-ds-cli: $(command -v figma-ds-cli) ($(figma-ds-cli --version 2>/dev/null|head -1||echo '?'))"; else info "figma-ds-cli: not on PATH"; fi
if command -v figma-cli >/dev/null 2>&1; then ok "figma-cli: $(command -v figma-cli) (silships repo build, if from upstream)"; else info "figma-cli: not on PATH (expected unless installed from the silships repo)"; fi
if command -v figma >/dev/null 2>&1; then warn "a 'figma' command is on PATH, likely the UNRELATED unic/figma-cli, NOT the silships tool"; fi
if b="$(figma_bin)"; then ok "Resolved skill binary: $b"; else err "No silships figma binary resolved, run install.sh (do NOT 'npm i -g figma-cli')"; fi

# Figma Desktop
log "-- Figma Desktop --"
if p="$(figma_desktop_path)"; then ok "Found: $p"; else warn "Not found in /Applications or ~/Applications"; fi
if pgrep -x Figma >/dev/null 2>&1; then ok "Figma Desktop: running"; else info "Figma Desktop: not running (CLI ops need it open with a file)"; fi

# Daemon
log "-- Daemon --"
if [ -f "$DAEMON_TOKEN_FILE" ]; then ok "Token file present: $DAEMON_TOKEN_FILE (contents NOT shown)"; else info "No token file ($DAEMON_TOKEN_FILE), daemon not initialized yet"; fi
if [ -f "$DAEMON_PID_FILE" ]; then
  pid="$(tr -cd '0-9' < "$DAEMON_PID_FILE" 2>/dev/null || true)"
  if [ -n "$pid" ] && ps -p "$pid" -o command= 2>/dev/null | grep -qi 'figma'; then ok "Daemon process $pid is running ($DAEMON_PID_FILE)"
  else info "PID file $DAEMON_PID_FILE names no running figma process (stale)"; fi
else info "No PID file ($DAEMON_PID_FILE)"; fi
case "$(port_listening "$DAEMON_PORT"; echo $?)" in
  0) ok "Daemon port $DAEMON_PORT: LISTENING";;
  1) info "Daemon port $DAEMON_PORT: not listening";;
  *) info "Daemon port $DAEMON_PORT: unknown (lsof unavailable)";;
esac
case "$(port_listening "$CDP_PORT"; echo $?)" in
  0) info "CDP port $CDP_PORT: LISTENING (yolo/remote-debugging active or another CDP client)";;
  1) info "CDP port $CDP_PORT: not listening";;
  *) info "CDP port $CDP_PORT: unknown";;
esac

# Optional MCP (Code Mode, figma-console-mcp manual)
log "-- Optional Figma MCP via Code Mode (figma-console-mcp) --"
# The packet runs both from .skilled and vendored into other repositories at a
# different depth, so the nearest .utcp_config.json above the script is the one
# Code Mode reads, not one a fixed number of levels up.
find_utcp() {
  local dir="$HERE"
  while [ "$dir" != "/" ]; do
    [ -f "$dir/.utcp_config.json" ] && { printf '%s' "$dir/.utcp_config.json"; return 0; }
    dir="$(dirname "$dir")"
  done
  return 1
}
UTCP="$(find_utcp || true)"
if [ -n "$UTCP" ]; then
  if grep -q '"figma"' "$UTCP" 2>/dev/null; then ok "Code Mode 'figma' manual registered in .utcp_config.json"; else info "No 'figma' manual in .utcp_config.json"; fi
  if grep -q 'figma-developer-mcp' "$UTCP" 2>/dev/null; then warn "The 'figma' manual still runs the read-only figma-developer-mcp; replace it with figma-console-mcp (print-utcp-snippets.sh)"; fi
else info "No .utcp_config.json in any folder above the packet (optional MCP is opt-in)"; fi
info "Token must be in .env as: figma_FIGMA_ACCESS_TOKEN=figd_... (Code Mode prefixes the manual name)"
info "Write tools need the Desktop Bridge plugin running in Figma (~/.figma-console-mcp/plugin/manifest.json)"

log ""
log "Doctor is read-only. To connect: connect-safe.sh (safe) or connect-yolo.sh (gated patch)."
