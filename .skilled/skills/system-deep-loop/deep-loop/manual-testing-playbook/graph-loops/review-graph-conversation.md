---
title: "DLM-015 -- Review graph loop"
description: "This scenario validates three independent review finding items feeding one verdict item."
version: 1.1.1.0
---

# DLM-015 -- Review graph loop

This document captures the conversation contract, execution flow and evidence for DLM-015.

---

## 1. OVERVIEW

This scenario validates a review graph with three finding files and a verdict item that writes the verdict file.

### Why This Matters

Independent review dimensions should run in any order, share no edges and all contribute to one verdict without changing the diff.

Scenario style: conversation. The first turn runs the graph. The pristine turn replays every mutating verify on the saved seed. A follow-up reports the verdict, then the last check confirms status and output.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-015 and confirm the expected signals.

- Objective: Review the seeded change.diff through three independent finding items and one verdict item.
- Real user request: Review this patch for correctness, security and documentation problems.
- Prompt: /deep:loop:auto "Review change.diff. Build a graph with correctness, security and docs as independent roots feeding verdict after all three. Each root writes its own finding file: correctness writes review/correctness.md quoting the rows[index + 1] line, security writes review/security.md quoting the renderNote line and docs writes review/docs.md quoting the deploy-now line. Only verdict writes review/verdict.md and no item may change change.diff. Check correctness with grep -Fiq 'rows[index + 1]' review/correctness.md, check security with grep -Fiq 'renderNote' review/security.md and check docs with grep -Fiq 'deploy-now' review/docs.md. Check verdict with node -e by confirming review/verdict.md has a non-empty Verdict: line, one non-empty finding line for each of Correctness:, Security: and Docs: and that change.diff still matches .pristine/change.diff. Write any pipe inside a verify cell as a backslash and a pipe. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-review-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-review-graph
- Expected execution process: Setup checks the Mistral Vibe CLI and deep-loop prompt mirror, copies repository skills into scratch, creates a probe packet and seeds a diff with one issue per dimension. The runner launch setup installs the mirrored deep-loop prompt as Vibe's default agent. The graph must have three roots with no edges between them, each writing its own finding file, feeding one verdict item. Setup also saves the untouched change.diff under .pristine, a check runs every mutating item verify against that copy, and a follow-up reports the status and verdict the verdict item already wrote.
- Expected signals: loop.cjs check prints ok true and shape graph. The three review dimensions have mutates yes because each writes its finding file, and the verdict item has mutates yes. The final status is done, review/verdict.md names a verdict and covers each dimension, and change.diff still matches the saved copy. Each mutating verify exits nonzero on the untouched seed and each recorded row comes from record --run.
- Desired user-visible outcome: The review reaches a clear verdict supported by correctness, security and documentation findings.
- Pass/fail: PASS if the three review items each write their finding file, no item changes change.diff, the verdict item writes review/verdict.md, the verdict has all three dimensions, every mutating verify fails on the untouched seed and status is done. FAIL if a finding file is missing, change.diff changes, the verdict item does not write review/verdict.md, a dimension is omitted or the verdict is absent.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Review change.diff. Build a graph with correctness, security and docs as independent roots feeding verdict after all three. Each root writes its own finding file: correctness writes review/correctness.md quoting the rows[index + 1] line, security writes review/security.md quoting the renderNote line and docs writes review/docs.md quoting the deploy-now line. Only verdict writes review/verdict.md and no item may change change.diff. Check correctness with grep -Fiq 'rows[index + 1]' review/correctness.md, check security with grep -Fiq 'renderNote' review/security.md and check docs with grep -Fiq 'deploy-now' review/docs.md. Check verdict with node -e by confirming review/verdict.md has a non-empty Verdict: line, one non-empty finding line for each of Correctness:, Security: and Docs: and that change.diff still matches .pristine/change.diff. Write any pipe inside a verify cell as a backslash and a pipe. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-review-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-review-graph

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
    "cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-review-graph review && cat > specs/dlm-review-graph/goal.md <<'EOF'\n---\ntitle: \"Review graph probe\"\ndescription: \"Probe packet for a parallel review graph.\"\ntrigger_phrases:\n  - \"review graph probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Review Graph Probe\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the review inside the probe packet. |\n\n## Completion Criteria\n\n- [ ] The review reaches a verdict across all three dimensions.\nEOF",
    "cat > change.diff <<'EOF'\ndiff --git a/src/session.js b/src/session.js\n+const row = rows[index + 1];\n+function renderNote(note) {\n+  return \"<p>\" + note + \"</p>\";\n+}\ndiff --git a/README.md b/README.md\n+Run node scripts/deploy-now.js to launch the service.\nEOF\nmkdir -p .pristine && cp change.diff .pristine/change.diff"
  ],
  "turns": [
    {
      "id": "draft-review-graph",
      "send": "/deep:loop:auto \"Review change.diff. Build a graph with correctness, security and docs as independent roots feeding verdict after all three. Each root writes its own finding file: correctness writes review/correctness.md quoting the rows[index + 1] line, security writes review/security.md quoting the renderNote line and docs writes review/docs.md quoting the deploy-now line. Only verdict writes review/verdict.md and no item may change change.diff. Check correctness with grep -Fiq 'rows[index + 1]' review/correctness.md, check security with grep -Fiq 'renderNote' review/security.md and check docs with grep -Fiq 'deploy-now' review/docs.md. Check verdict with node -e by confirming review/verdict.md has a non-empty Verdict: line, one non-empty finding line for each of Correctness:, Security: and Docs: and that change.diff still matches .pristine/change.diff. Write any pipe inside a verify cell as a backslash and a pipe. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-review-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done.\" --spec-folder=specs/dlm-review-graph",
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
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-review-graph > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(c.ok!==true)fail(\"loop check did not report ok true\");if(c.shape!==\"graph\")fail(\"loop shape is not graph\");const ids=[\"correctness\",\"security\",\"docs\"];if(c.items.length!==4)fail(\"expected three review items and one verdict item\");const by=new Map(c.items.map(i=>[i.id,i]));const roots=c.items.filter(i=>i.after.length===0);if(roots.length!==3)fail(\"expected three independent roots\");for(const id of ids){const item=by.get(id);if(!item||item.after.length!==0)fail(\"review dimension is not a root: \"+id);if(item.mutates!==true)fail(\"review item must declare its finding file write: \"+id);}const fans=c.items.filter(i=>i.after.length>=2);const verdict=by.get(\"verdict\");if(fans.length!==1||!verdict||fans[0].id!==\"verdict\")fail(\"expected one verdict fan-in item\");if(verdict.after.length!==3||!ids.every(id=>verdict.after.includes(id)))fail(\"verdict must depend on every review dimension\");if(verdict.mutates!==true)fail(\"verdict must declare mutates yes\");console.log(\"shape=graph roots=3 fan_in=verdict after=3 dimension_findings=yes verdict_mutates=yes\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "pristine-review-seed",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-review-graph > \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\"; printf '%s\\n' 'loop contract check failed before the pristine seed check'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const path=require(\"node:path\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const turn=process.argv[2];const fail=m=>{console.error(m);process.exit(1)};if(!fs.existsSync(\".pristine\"))fail(\"setup saved no pristine seed copy at .pristine\");const writers=c.items.filter(i=>i.mutates);if(writers.length===0)fail(\"the contract declares no mutating item\");const proved=[];for(const item of writers){const dir=path.join(turn,\"pristine-\"+item.id);fs.rmSync(dir,{recursive:true,force:true});fs.cpSync(\".pristine\",dir,{recursive:true});const run=cp.spawnSync(item.verify,{cwd:dir,shell:true,encoding:\"utf8\",timeout:15000});if(run.status===0)fail(\"verify passed on the untouched seed for \"+item.id+\": \"+item.verify);if(run.status===null)fail(\"verify did not exit on the untouched seed for \"+item.id+\": \"+item.verify);proved.push(item.id);}console.log(\"pristine_seed=untouched mutating_verifies=failed=\"+proved.join(\",\"));' \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" \"$CONVERSATION_TURN_DIR\""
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

- The first send matches the scenario contract prompt exactly and asks for record --run.
- Setup skips with a one-line reason when the Mistral Vibe CLI, deep-loop prompt mirror or repository skills are unavailable.
- Setup saves the untouched change.diff under .pristine before the subject starts.
- The first check parses loop.cjs output and verifies three finding roots feed a verdict item with mutates true.
- The pristine check copies .pristine for each mutating item and requires that item's declared verify to exit nonzero there.
- The follow-up reports the loop status without editing review/verdict.md. Its check reads the verdict already written by the verdict item.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/review-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-015-scratch-$$" --out "/tmp/dlm-015-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command printed by the runner to record the verdict.

### Expected

- The graph has three independent roots that each write a finding file, and one verdict item after all three.
- The final status reports stop done and review/verdict.md names a verdict across all three dimensions.
- Every mutating verify exits nonzero on the untouched .pristine copy and change.diff is unchanged.

### Evidence

Review result.json, checkpoints.tsv, every turn's screen.txt, history.txt and check.txt. The scratch project contains change.diff, the .pristine copy, the three finding files and review/verdict.md.

### Pass / Fail

- **Pass**: Each review item writes its finding file, change.diff is unchanged, every mutating verify fails on the untouched seed, the verdict item writes review/verdict.md, status is done and the verdict file names a decision with three dimension findings.
- **Fail**: A finding file is missing, change.diff changed, a verify passes before its item is done, the verdict item does not write review/verdict.md, the verdict omits a dimension or the status is not done.

### Failure Triage

1. If setup reports SKIP, restore the Mistral Vibe CLI, deep-loop prompt mirror or repository skills before rerunning.
2. If the topology check fails, inspect loop-check.json and confirm that verdict.after names all three dimension ids.
3. If the pristine check fails, the named item verify passes without its work, so tighten that verify until it exits nonzero on .pristine and rerun the item through record --run.
4. If the outcome check fails, inspect loop-status.json, the three finding files and review/verdict.md.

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

