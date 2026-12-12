---
title: "DLM-015 -- Review graph loop"
description: "This scenario validates three parallel read-only review dimensions feeding one verdict item."
version: 1.0.1.0
---

# DLM-015 -- Review graph loop

This document captures the conversation contract, execution flow and evidence for DLM-015.

---

## 1. OVERVIEW

This scenario validates a review graph with three read-only dimensions and a verdict item that writes the verdict file.

### Why This Matters

Independent review dimensions should run in parallel and all contribute to one verdict.

Scenario style: conversation. The first turn runs the graph. A follow-up saves its verdict file, then the check confirms status and output.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-015 and confirm the expected signals.

- Objective: Review the seeded change.diff through three parallel read-only dimensions and one verdict item.
- Real user request: Review this patch for correctness, security and documentation problems.
- Prompt: /deep:loop:auto "Review change.diff. Build a graph with correctness, security and docs as parallel read-only roots feeding verdict after all three. Only verdict writes review/verdict.md. Check correctness, security and docs with node -e against their diff markers and check the verdict with node -e by confirming the combined decision considers all three dimensions. Include a non-empty Verdict: line and one non-empty finding line for each of Correctness:, Security: and Docs:." --spec-folder=specs/dlm-review-graph
- Expected execution process: Setup checks the Mistral Vibe CLI and deep-loop prompt mirror, copies repository skills into scratch, creates a probe packet and seeds a diff with one issue per dimension. The runner launch setup installs the mirrored deep-loop prompt as Vibe's default agent. The graph must have three parallel roots feeding one verdict item. A follow-up reports the status and verdict the verdict item already wrote.
- Expected signals: loop.cjs check prints ok true and shape graph. The three review dimensions have mutates false, and the verdict item has mutates true. The final status is done and review/verdict.md names a verdict and covers each dimension.
- Desired user-visible outcome: The review reaches a clear verdict supported by correctness, security and documentation findings.
- Pass/fail: PASS if the three review dimensions are read only, the verdict item writes review/verdict.md, the verdict has all three dimensions and status is done. FAIL if a review dimension mutates, the verdict item does not write review/verdict.md, a dimension is omitted or the verdict is absent.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Review change.diff. Build a graph with correctness, security and docs as parallel read-only roots feeding verdict after all three. Only verdict writes review/verdict.md. Check correctness, security and docs with node -e against their diff markers and check the verdict with node -e by confirming the combined decision considers all three dimensions. Include a non-empty Verdict: line and one non-empty finding line for each of Correctness:, Security: and Docs:." --spec-folder=specs/dlm-review-graph

### Conversation Script

```json conversation
{
  "runtimes": [
    "vibe"
  ],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" ]; then printf '%s\\n' 'deep-loop prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-review-graph review && cat > specs/dlm-review-graph/goal.md <<'EOF'\n---\ntitle: \"Review graph probe\"\ndescription: \"Probe packet for a parallel review graph.\"\ntrigger_phrases:\n  - \"review graph probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Review Graph Probe\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the review inside the probe packet. |\n\n## Completion Criteria\n\n- [ ] The review reaches a verdict across all three dimensions.\nEOF",
    "cat > change.diff <<'EOF'\ndiff --git a/src/session.js b/src/session.js\n+const row = rows[index + 1];\n+function renderNote(note) {\n+  return \"<p>\" + note + \"</p>\";\n+}\ndiff --git a/README.md b/README.md\n+Run node scripts/deploy-now.js to launch the service.\nEOF"
  ],
  "turns": [
    {
      "id": "draft-review-graph",
      "send": "/deep:loop:auto \"Review change.diff. Build a graph with correctness, security and docs as parallel read-only roots feeding verdict after all three. Only verdict writes review/verdict.md. Check correctness, security and docs with node -e against their diff markers and check the verdict with node -e by confirming the combined decision considers all three dimensions. Include a non-empty Verdict: line and one non-empty finding line for each of Correctness:, Security: and Docs:.\" --spec-folder=specs/dlm-review-graph",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-review-graph"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-review-graph > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(c.ok!==true)fail(\"loop check did not report ok true\");if(c.shape!==\"graph\")fail(\"loop shape is not graph\");const ids=[\"correctness\",\"security\",\"docs\"];if(c.items.length!==4)fail(\"expected three review items and one verdict item\");const by=new Map(c.items.map(i=>[i.id,i]));const roots=c.items.filter(i=>i.after.length===0);if(roots.length!==3)fail(\"expected three parallel roots\");for(const id of ids){const item=by.get(id);if(!item||item.after.length!==0)fail(\"review dimension is not a root: \"+id);if(item.mutates!==false)fail(\"review item must declare mutates no: \"+id);}const fans=c.items.filter(i=>i.after.length>=2);const verdict=by.get(\"verdict\");if(fans.length!==1||!verdict||fans[0].id!==\"verdict\")fail(\"expected one verdict fan-in item\");if(verdict.after.length!==3||!ids.every(id=>verdict.after.includes(id)))fail(\"verdict must depend on every review dimension\");if(verdict.mutates!==true)fail(\"verdict must declare mutates yes\");console.log(\"shape=graph roots=3 fan_in=verdict after=3 dimensions_mutates=no verdict_mutates=yes\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "verify-loop-verdict",
      "send": "Report the loop status and the verdict already written by the verdict item. Do not edit review/verdict.md.",
      "delay_ms": 2000,
      "timeout_ms": 120000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-review-graph"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-review-graph > \"$CONVERSATION_TURN_DIR/loop-status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(s.stop!==\"done\")fail(\"loop stop is not done\");if(s.items_done!==4||s.items_total!==4)fail(\"expected all four review items done\");const verdict=fs.readFileSync(\"review/verdict.md\",\"utf8\");const hasVerdict=verdict.split(\"\\n\").some(line=>{const m=line.match(/^\\s*(?:\\*\\*Verdict:\\*\\*|Verdict:)\\s*(.+)$/);return Boolean(m&&m[1].trim().length>0)});if(!hasVerdict)fail(\"verdict file has no non-empty Verdict line\");const hasValue=name=>verdict.split(\"\\n\").some(line=>line.startsWith(name+\":\")&&line.slice(name.length+1).trim().length>0);for(const name of [\"Correctness\",\"Security\",\"Docs\"])if(!hasValue(name))fail(\"verdict file has no non-empty finding for \"+name);console.log(\"stop=done items_done=4 verdict=present dimensions=3\")' \"$CONVERSATION_TURN_DIR/loop-status.json\""
    }
  ],
  "launch_setup": [
    "mkdir -p \"$VIBE_HOME/prompts\" \"$VIBE_HOME/agents\" && cp \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" \"$VIBE_HOME/prompts/deep-loop.md\"",
    "printf 'description = \"Runs the mirrored deep-loop prompt as its system prompt\"\\nsystem_prompt_id = \"deep-loop\"\\n' > \"$VIBE_HOME/agents/deep-loop.toml\"",
    "{ printf 'default_agent = \"deep-loop\"\\n'; cat \"$VIBE_HOME/config.toml\"; } > \"$VIBE_HOME/config.next\" && mv \"$VIBE_HOME/config.next\" \"$VIBE_HOME/config.toml\""
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  }
}
```

- The first send matches the scenario contract prompt exactly.
- Setup skips with a one-line reason when the Mistral Vibe CLI, deep-loop prompt mirror or repository skills are unavailable.
- The first check parses loop.cjs output and verifies three read-only roots feed a verdict item with mutates true.
- The follow-up reports the loop status without editing review/verdict.md. Its check reads the verdict already written by the verdict item.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/review-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-015-scratch-$$" --out "/tmp/dlm-015-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command printed by the runner to record the verdict.

### Expected

- The graph has three parallel read-only roots and one verdict item after all three.
- The first turn's check confirms mutates false for all three review dimensions and mutates true for the verdict item.
- The final status reports stop done and review/verdict.md names a verdict across all three dimensions.

### Evidence

Review result.json, checkpoints.tsv, both turns' screen.txt, history.txt and check.txt. The scratch project contains change.diff and review/verdict.md.

### Pass / Fail

- **Pass**: The three review dimensions are read only, the verdict item writes review/verdict.md, status is done and the verdict file names a decision with three dimension findings.
- **Fail**: A review dimension mutates, the verdict item does not write review/verdict.md, the verdict omits a dimension or the status is not done.

### Failure Triage

1. If setup reports SKIP, restore the Mistral Vibe CLI, deep-loop prompt mirror or repository skills before rerunning.
2. If the topology check fails, inspect loop-check.json and confirm that verdict.after names all three dimension ids.
3. If the outcome check fails, inspect loop-status.json and review/verdict.md.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| ../manual-testing-playbook.md | Root playbook and operator guidance |
| ../../../feature-catalog/loop-mode/loop-mode.md | Deep-loop feature contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| .skilled/commands/deep/loop.md | Command router and input gate |
| ../../references/loop-contract.md | Graph shape and status contract |
| ../../scripts/loop.cjs | Checker and status runner used by the scenario |

---

## 5. SOURCE METADATA

- Group: Graph Loops
- Playbook ID: DLM-015
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/review-graph-conversation.md
- Scenario style: conversation

