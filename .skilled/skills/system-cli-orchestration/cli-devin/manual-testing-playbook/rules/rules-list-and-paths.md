---
title: "DV-017 -- Rules paths and loaded inheritance"
description: "Verify Devin's own Windsurf rules path and its loaded Cursor, Claude, Standard, and Windsurf rule entries."
version: 1.4.2.0
---

# DV-017 -- Rules paths and loaded inheritance

This document captures the realistic user-testing contract, execution flow, source anchors, and validation criteria for `DV-017`.

## 1. OVERVIEW

Inspect both `devin rules paths` and `devin rules list` to confirm the cross-runtime rule inheritance currently observed in this repository.

### Why This Matters

Rules are context inputs, not slash commands. The path report proves where Devin looks; the list proves which Cursor, Claude, Standard, and Windsurf sources are actually loaded.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm the rule roots and loaded inheritance classes.
- Real user request: `Which repository rules does Devin load, and where does it look for them?`
- Prompt: `Do not edit files. Report the rule roots and loaded rule sources visible to this Devin session.`
- Expected execution process: Run `devin rules paths`, `devin rules list`, and a read-only print request; compare the outputs with `.cursor/rules/`, root `CLAUDE.md`, and `AGENTS.md`.
- Expected signals: Devin reports its own `.windsurf/rules/*.md` directory as always-on, also reads `.cursor/rules/*.md` conditionally, and lists `skill-routing [Cursor]`, `CLAUDE [Claude]`, `AGENTS [Standard]`, and `global_rules [Windsurf]`.
- Desired user-visible outcome: A concrete rule-inheritance matrix, not a claim that Devin has `.devin/rules/`.
- Pass/fail: PASS when paths and entries match; FAIL when a source is missing or a nonexistent `.devin/rules/` path is reported as authoritative; SKIP on auth/availability blockers.

---

## 3. TEST EXECUTION

### Prompt

Prompt: `Do not edit files. Report the rule roots and loaded rule sources visible to this Devin session.`

### Commands

1. `devin rules paths > /tmp/cli-devin-dv017-paths.txt 2>&1; echo "exit=$?" >> /tmp/cli-devin-dv017-paths.txt`
2. `devin rules list > /tmp/cli-devin-dv017-list.txt 2>&1; echo "exit=$?" >> /tmp/cli-devin-dv017-list.txt`
3. `devin -p "Do not edit files. Report the rule roots and loaded rule sources visible to this Devin session." --model swe-2-1-max --permission-mode normal </dev/null > /tmp/cli-devin-dv017-prompt.txt 2>&1; echo "exit=$?" >> /tmp/cli-devin-dv017-prompt.txt`
4. Compare all three outputs with the repository files.

### Expected

Cursor + Claude + Standard + Windsurf inheritance

### Evidence

Captured output files from every command in §3, the table's Expected Signal cell (`Cursor + Claude + Standard + Windsurf inheritance`), and the exit code recorded alongside each command.

### Pass / Fail

- **Pass**: when paths and entries match.
- **Fail**: when a source is missing or a nonexistent `.devin/rules/` path is reported as authoritative
- **Skip**: on auth/availability blockers..

### Failure Triage

1. **Signal mismatch**: the captured output does not match the Expected Signal cell; re-run the exact command sequence above and diff the new output against it.
2. **Preflight/blocker**: if the required binary, auth, or workspace precondition is unavailable, record the SKIP with that exact blocker rather than guessing a result.
3. **Unexpected mutation**: if the repository or a temporary workspace shows an unexpected diff, treat the scenario as FAIL regardless of the command's own exit code.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Rules category scope |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `../../SKILL.md` | Verified rules paths and loaded list |
| `../../../../.cursor/rules/` | Cursor conditional rules |
| `../../../../AGENTS.md` | Standard repository rules |

---

## 5. SOURCE METADATA

- Group: Rules
- Playbook ID: DV-017
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `rules/rules-list-and-paths.md`
