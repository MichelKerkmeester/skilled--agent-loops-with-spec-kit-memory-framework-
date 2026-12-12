---
title: "Implementation Summary"
description: "One /local-alignment command now runs both alignment checks: a git target gets the change scope and a topic name gets the topic scope. --with-topics chains the topic checks a change touched, and the two old names forward to it."
trigger_phrases:
  - "unified local alignment implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "commands/008-unified-local-alignment"
    last_updated_at: "2026-12-12T14:57:38Z"
    last_updated_by: "claude-code"
    recent_action: "Built /local-alignment, the aliases and the mirrors, and verified them with tests and a live run"
    next_safe_action: "None. Retire the aliases when the operator decides"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-unified-local-alignment"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 008-unified-local-alignment |
| **Completed** | 2026-12-12 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built
<!-- FILL: Open with the user-visible change in two sentences, then list each changed file. GOOD: `--keep 3` leaves three archives in `logs/archive`. A plain run leaves all ten. WEAK: Implemented the feature. -->

You now run one command for both alignment checks. `/local-alignment HEAD` checks what a change broke, `/local-alignment style-library-flat-files` checks a topic's docs against its code, and `/local-alignment HEAD --with-topics` does both in one go.

### Merge /local-skilled-alignment and /local-doc-alignment into one /local-alignment command with change and topic scopes

The command reads its first word. A name in `topics.json` picks the topic scope, and anything else, or nothing, picks the change scope on that git target. `--change` and `--topic` force either, and a flag that belongs to the other scope fails with exit 2 instead of being ignored. Both scopes still run their original workflow YAML, so each check behaves exactly as before. `/local-skilled-alignment` and `/local-doc-alignment` still work and forward to the new command.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/commands/local-alignment.md` | Created | The unified router |
| `.skilled/commands/assets/local-alignment/resolve-mode.cjs` | Created | Scope, flag and input resolution, and the topics a change touched |
| `.skilled/commands/assets/local-alignment/tests/resolve-mode.test.cjs` | Created | 8 resolver tests |
| `.skilled/commands/assets/local-alignment/local-alignment-presentation.txt` | Created | Scope line, errors and chained-topic lines |
| `.skilled/commands/local-skilled-alignment.md` | Modified | Alias of `/local-alignment --change` |
| `.skilled/commands/local-doc-alignment.md` | Modified | Alias of `/local-alignment --topic` |
| `.claude`, `.cursor`, `.codex`, `.pi`, `.dsh` and `.vibe` entries for `local-alignment` | Created | Runtime mirrors |
| `.skilled/skills/sk-doc/sk-create-command/assets/command-contract.json` | Modified | The coverage note names the new command and its aliases |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered
<!-- FILL: Name the commands that proved it and the order they ran. GOOD: Ran `--keep 3` and a plain run, then the suite. All three passed. WEAK: Tested and shipped. -->

The baseline of the existing alignment suites came first: 110 tests, 107 passing and 3 failing in the lane runner's Devin and Claude dispatch tests. The resolver and its tests came next, then the router, the presentation file, the aliases and the generated mirrors. The three suites then printed 118 tests with the same 3 failures, the resolver read a real run's `scope.json`, and a live `/local-alignment HEAD :auto --no-lanes` run wrote its report. The command files are local-only and gitignored, so only this packet and the command contract note are committed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions
<!-- FILL: Write one decision per row. Give the reason, not the label. GOOD: Option over environment variable: one run can pick a different count without editing config. WEAK: Used the best approach. -->

| Decision | Why |
|----------|-----|
| Keep both workflow YAMLs and asset folders unchanged | Many scripts and tests resolve each other by those paths, and an unchanged engine keeps both checks behaving as before |
| Resolve the scope in a script, not in router prose | The choice and the flag rules are now tested instead of left to the model reading the router |
| A topic name wins over a git target of the same name | Topic names are a closed list, and `--change` covers the rare clash |
| Keep the old names as aliases | Existing habits and notes keep working until the operator retires them |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification
<!-- FILL: Write one check per row with the exact output. GOOD: `ls logs/archive | wc -l` after `--keep 3`: 3. After a plain run: 10. Suite: PASSED. WEAK: All tests pass. -->

| Check | Result |
|-------|--------|
| Resolver tests | PASS, 8 of 8 |
| Alignment suites, before and after | 110 tests with 3 failures, then 118 tests with the same 3 failures |
| Doctor contract tests | PASS, 208 of 208 |
| Prompt sync `--check` for codex, pi, dsh and vibe | PASS, 53 prompts each |
| `topics-for-scope` on a real change scope | Printed `doctor-ownership` and `system-skilled-bots` |
| Live `/local-alignment HEAD :auto --no-lanes` | Wrote `scope.json`, `battery.json`, `findings.json`, `fix-plan.md` and `report.md` |
| sk-create-command `validate_document.py --type command` on the router and both aliases | VALID, 0 issues each, after the router took the canonical six sections and the aliases a PURPOSE and INSTRUCTIONS section |
| `generate-command-routers.cjs --check` | routers=43 clean=43, no drift |
| Fresh Opus review, read-only | Six findings, all reproduced and fixed: a custom `--config` preset was rejected (P1), and five P2 edge cases: Object prototype words, empty flag values, a suffix on `--flag=value`, a missing `scope.json` crashing `topics-for-scope`, and arguments glued into one word. The resolver now also reports `scope_source`. Resolver tests 15 of 15 |
| Review rounds 2 to 5, each a fresh read-only Opus reviewer | Round 2: 1 P1, 3 P2. Round 3: 3 P2. Round 4: 6 P2. Round 5: 1 P2. All fixed, each with a regression test: a change-only flag now picks the change scope over a topic name, `--with-topics` refuses a custom `--config`, the combined status covers FAIL, CANCELLED and a declined chain, glued arguments and `--no-value-flag=value` are rejected, malformed JSON exits 2, and `/local-doc-alignment` with no topic keeps `ERROR="no topic"`. Resolver tests 21 of 21 |
| Review rounds 6 to 8 | Round 6: 3 P2 (spaced non-path values, hint pointers, the `overlays` target note). Round 7: 1 P2 (a single-dash word such as `-h` became the target). Round 8: NO FINDINGS. Resolver tests 23 of 23 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations
<!-- FILL: Name one real limit and the workaround. GOOD: `--keep` deletes the older archives for good. Copy `logs/archive/` aside first when a run may cut too deep. WEAK: No limitations. -->

1. **Workflow progress lines still use the old names.** Each scope's presentation contract prints `/local-skilled-alignment` or `/local-doc-alignment` in its progress and result lines. The router's own scope line says `/local-alignment`, so a run is still clear about which command started it.
2. **`--with-topics` was not run live.** Its topic lookup is tested and ran on a real `scope.json`, but no full chained run with lanes was executed.
<!-- /ANCHOR:limitations -->

---


