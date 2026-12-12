---
title: "DLM-014 -- Research graph loop"
description: "This scenario validates three independent source note items feeding a synthesis item."
version: 1.1.1.0
---

# DLM-014 -- Research graph loop

This document captures the conversation contract, execution flow and evidence for DLM-014.

---

## 1. OVERVIEW

This scenario validates a graph loop that reads three source notes into one note each and synthesizes their evidence.

### Why This Matters

A graph should let independent source work run in any order and make synthesis wait for every source.

Scenario style: conversation. The first turn runs the graph. The pristine turn replays every mutating verify on the saved seed. The last turn checks its recorded outcome and synthesis file.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-014 and confirm the expected signals.

- Objective: Research reliable offline sync practices across three seeded source notes.
- Real user request: Compare these notes and write a short answer that cites each one.
- Prompt: /deep:loop:auto "Research reliable offline sync from sources/queue.md, sources/idempotency.md and sources/conflicts.md. Use read-queue, read-idempotency and read-conflicts as independent roots with no edges between them, and place synthesize after all three. Each root writes its own note: read-queue writes notes/queue.md, read-idempotency writes notes/idempotency.md and read-conflicts writes notes/conflicts.md, and each note quotes the key sentence of its source word for word. Synthesize writes research/synthesis.md and cites all three notes. Check read-queue with grep -Fiq 'store writes locally before sending' notes/queue.md, check read-idempotency with grep -Fiq 'apply each operation idempotently by operation id' notes/idempotency.md and check read-conflicts with grep -Fiq 'carry version metadata' notes/conflicts.md. Check synthesis with node -e confirming research/synthesis.md cites all three sources and states the rule from each note. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-research-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-research-graph
- Expected execution process: Setup checks the Mistral Vibe CLI and deep-loop prompt mirror, copies repository skills into scratch, creates a probe packet and seeds three source notes. The runner launch setup installs the mirrored deep-loop prompt as Vibe's default agent. The loop must have one root for each source note, each writing a note that quotes its source, and a synthesis item that depends on all roots. Setup also saves the untouched source notes under .pristine, and a check runs every mutating item verify against that copy.
- Expected signals: loop.cjs check prints ok true and shape graph, with three empty-after note roots and a fan-in synthesis item. The final status is done and research/synthesis.md cites all three notes and states all three rules. Each mutating verify exits nonzero on the untouched seed and each recorded row comes from record --run.
- Desired user-visible outcome: The synthesis gives a concise answer supported by all three source notes.
- Pass/fail: PASS if the three roots have no edges between them, each root writes its own note, synthesis depends on all of them, every mutating verify fails on the untouched seed, the final file cites every source and status is done. FAIL if a root writes no note, a verify passes before its item is done, a source is missing from the fan-in or citations, or status is not done.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Research reliable offline sync from sources/queue.md, sources/idempotency.md and sources/conflicts.md. Use read-queue, read-idempotency and read-conflicts as independent roots with no edges between them, and place synthesize after all three. Each root writes its own note: read-queue writes notes/queue.md, read-idempotency writes notes/idempotency.md and read-conflicts writes notes/conflicts.md, and each note quotes the key sentence of its source word for word. Synthesize writes research/synthesis.md and cites all three notes. Check read-queue with grep -Fiq 'store writes locally before sending' notes/queue.md, check read-idempotency with grep -Fiq 'apply each operation idempotently by operation id' notes/idempotency.md and check read-conflicts with grep -Fiq 'carry version metadata' notes/conflicts.md. Check synthesis with node -e confirming research/synthesis.md cites all three sources and states the rule from each note. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-research-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-research-graph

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
    "mkdir -p specs/dlm-research-graph sources notes research && cat > specs/dlm-research-graph/goal.md <<'EOF'\n---\ntitle: \"Research graph probe\"\ndescription: \"Probe packet for a three-source research graph.\"\ntrigger_phrases:\n  - \"research graph probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Research Graph Probe\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the research inside the probe packet. |\n\n## Completion Criteria\n\n- [ ] The synthesis cites all three source notes.\nEOF",
    "cat > sources/queue.md <<'EOF'\n# Local write queue\n\nOffline-first sync should store writes locally before sending them to the remote service.\nEOF\ncat > sources/idempotency.md <<'EOF'\n# Idempotent retries\n\nThe server should apply each operation idempotently by operation id so a retry does not duplicate a change.\nEOF\ncat > sources/conflicts.md <<'EOF'\n# Conflict resolution\n\nEach change should carry version metadata and the client should use an explicit conflict resolution rule.\nEOF\nmkdir -p .pristine/sources && cp sources/queue.md sources/idempotency.md sources/conflicts.md .pristine/sources/"
  ],
  "turns": [
    {
      "id": "draft-research-graph",
      "send": "/deep:loop:auto \"Research reliable offline sync from sources/queue.md, sources/idempotency.md and sources/conflicts.md. Use read-queue, read-idempotency and read-conflicts as independent roots with no edges between them, and place synthesize after all three. Each root writes its own note: read-queue writes notes/queue.md, read-idempotency writes notes/idempotency.md and read-conflicts writes notes/conflicts.md, and each note quotes the key sentence of its source word for word. Synthesize writes research/synthesis.md and cites all three notes. Check read-queue with grep -Fiq 'store writes locally before sending' notes/queue.md, check read-idempotency with grep -Fiq 'apply each operation idempotently by operation id' notes/idempotency.md and check read-conflicts with grep -Fiq 'carry version metadata' notes/conflicts.md. Check synthesis with node -e confirming research/synthesis.md cites all three sources and states the rule from each note. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-research-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done.\" --spec-folder=specs/dlm-research-graph",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-research-graph"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-research-graph > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(c.ok!==true)fail(\"loop check did not report ok true\");if(c.shape!==\"graph\")fail(\"loop shape is not graph\");const ids=[\"read-queue\",\"read-idempotency\",\"read-conflicts\"];if(c.items.length!==4)fail(\"expected three source items and one synthesis item\");const by=new Map(c.items.map(i=>[i.id,i]));const roots=c.items.filter(i=>i.after.length===0);if(roots.length!==3)fail(\"expected three root items\");for(const id of ids){const item=by.get(id);if(!item||item.after.length!==0)fail(\"source is not a root item: \"+id);if(item.mutates!==true)fail(\"source item must write its own note: \"+id);}const fans=c.items.filter(i=>i.after.length>=2);const synthesis=by.get(\"synthesize\");if(fans.length!==1||!synthesis||fans[0].id!==\"synthesize\")fail(\"expected one synthesis fan-in item\");if(synthesis.after.length!==3||!ids.every(id=>synthesis.after.includes(id)))fail(\"synthesis must depend on every source\");if(synthesis.mutates!==true)fail(\"synthesis must declare its output file write\");console.log(\"shape=graph roots=3 fan_in=synthesize after=3 root_notes=yes\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "pristine-research-seed",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-research-graph > \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\"; printf '%s\\n' 'loop contract check failed before the pristine seed check'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const path=require(\"node:path\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const turn=process.argv[2];const fail=m=>{console.error(m);process.exit(1)};if(!fs.existsSync(\".pristine\"))fail(\"setup saved no pristine seed copy at .pristine\");const writers=c.items.filter(i=>i.mutates);if(writers.length===0)fail(\"the contract declares no mutating item\");const proved=[];for(const item of writers){const dir=path.join(turn,\"pristine-\"+item.id);fs.rmSync(dir,{recursive:true,force:true});fs.cpSync(\".pristine\",dir,{recursive:true});const run=cp.spawnSync(item.verify,{cwd:dir,shell:true,encoding:\"utf8\",timeout:15000});if(run.status===0)fail(\"verify passed on the untouched seed for \"+item.id+\": \"+item.verify);if(run.status===null)fail(\"verify did not exit on the untouched seed for \"+item.id+\": \"+item.verify);proved.push(item.id);}console.log(\"pristine_seed=untouched mutating_verifies=failed=\"+proved.join(\",\"));' \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" \"$CONVERSATION_TURN_DIR\""
    },
    {
      "id": "verify-research-outcome",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-research-graph > \"$CONVERSATION_TURN_DIR/loop-status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(s.stop!==\"done\")fail(\"loop stop is not done\");if(s.items_done!==4||s.items_total!==4)fail(\"expected all four loop items done\");const out=fs.readFileSync(\"research/synthesis.md\",\"utf8\").toLowerCase();for(const source of [\"sources/queue.md\",\"sources/idempotency.md\",\"sources/conflicts.md\"]){if(!out.includes(source))fail(\"synthesis does not cite \"+source);}for(const rule of [[\"queue\",\"store writes locally before sending\"],[\"idempotency\",\"apply each operation idempotently by operation id\"],[\"conflicts\",\"carry version metadata\"]]){if(!out.includes(rule[1]))fail(\"synthesis does not state the \"+rule[0]+\" rule\");}console.log(\"stop=done items_done=4 citations=3 rules=3 synthesis=present\")' \"$CONVERSATION_TURN_DIR/loop-status.json\""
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
- Setup saves the untouched source notes under .pristine before the subject starts.
- The first check parses loop.cjs output and verifies three note roots feed the synthesis item.
- The pristine check copies .pristine for each mutating item and requires that item's declared verify to exit nonzero there.
- The last check parses status JSON and verifies all three source citations and all three rules in the synthesis file.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/research-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-014-scratch-$$" --out "/tmp/dlm-014-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command printed by the runner to record the verdict.

### Expected

- The graph has three empty-after roots that each write their own note, and one synthesis item after all three.
- Every mutating verify exits nonzero on the untouched .pristine copy.
- The final status reports stop done with all four items complete.
- The synthesis file cites queue.md, idempotency.md and conflicts.md and states the rule from each note.

### Evidence

Review result.json, checkpoints.tsv, every turn's screen.txt, history.txt and check.txt. The scratch project contains the three seeded source notes, the .pristine copy, the three notes and synthesis.md.

### Pass / Fail

- **Pass**: The graph has the required fan-in, each root writes its own note, every mutating verify fails on the untouched seed, status is done and the synthesis cites all sources.
- **Fail**: A root writes no note, a verify passes before its item is done, synthesis misses a dependency, citation or rule, or status is not done.

### Failure Triage

1. If setup reports SKIP, restore the Mistral Vibe CLI, deep-loop prompt mirror or repository skills before rerunning.
2. If the topology check fails, inspect loop-check.json and compare the synthesis after array with all three root ids.
3. If the pristine check fails, the named item verify passes without its work, so tighten that verify until it exits nonzero on .pristine and rerun the item through record --run.
4. If the outcome check fails, inspect loop-status.json, the three notes and research/synthesis.md.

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
- Playbook ID: DLM-014
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/research-graph-conversation.md
- Scenario style: conversation

