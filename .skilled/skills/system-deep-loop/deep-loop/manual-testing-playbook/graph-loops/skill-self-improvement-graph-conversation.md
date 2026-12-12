---
title: "DLM-016 -- Skill self-improvement graph"
description: "This scenario validates a five-item skill improvement chain with a saved baseline score."
version: 1.0.3.0
---

# DLM-016 -- Skill self-improvement graph

This document captures the conversation contract, execution flow and evidence for DLM-016.

---

## 1. OVERVIEW

This scenario validates a bounded graph loop that improves a mini skill and compares its quality score with a saved baseline.

### Why This Matters

A useful improvement loop should measure the starting artifact, diagnose gaps, make a change and measure it again before comparison.

Scenario style: conversation. The first turn runs the graph. The pristine turn replays every mutating verify on the saved seed. The last turn recomputes both scores and checks the recorded outcome.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-016 and confirm the expected signals.

- Objective: Improve mini-skill/SKILL.md and raise the quality score computed by score.cjs.
- Real user request: Improve this small skill and show that the result scores higher than its original copy.
- Prompt: /deep:loop:auto "Recursively improve mini-skill/SKILL.md using a graph loop with baseline, diagnose, edit, rebenchmark and compare in order. Only diagnose and edit write files: diagnose writes diagnosis.md and edit updates mini-skill/SKILL.md. Check baseline with node score.cjs baseline/SKILL.md, diagnosis with grep for the identified weakness in diagnosis.md, edit with node score.cjs --min "$(( $(node score.cjs baseline/SKILL.md) + 1 ))" mini-skill/SKILL.md, rebenchmark with node score.cjs --min "$(( $(node score.cjs baseline/SKILL.md) + 1 ))" mini-skill/SKILL.md and compare with node -e recomputing baseline and final scores from baseline/SKILL.md and mini-skill/SKILL.md and requiring the final score to be strictly greater than the baseline score. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-skill-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-skill-graph
- Expected execution process: Setup checks the Mistral Vibe CLI and deep-loop prompt mirror, copies repository skills into scratch, creates a probe packet, seeds a mini skill and score.cjs then saves an unchanged baseline copy. The runner launch setup installs the mirrored deep-loop prompt as Vibe's default agent. The graph must be a five-item chain with edit before rebenchmark. Its edit and rebenchmark verifies require a score above the saved baseline, and its compare verify requires the final score to be strictly greater than the baseline. Setup also saves the untouched skill, baseline and score.cjs under .pristine, and a check runs every mutating item verify against that copy.
- Expected signals: loop.cjs check prints ok true and shape graph with baseline, diagnose, edit, rebenchmark and compare in sequence. The final status is done and the score from the edited skill exceeds the score from the saved copy. No improvement check accepts a score equal to the baseline, every mutating verify exits nonzero on the untouched seed and each recorded row comes from record --run.
- Desired user-visible outcome: The mini skill has a documented example and validation guidance, with a higher score than its saved baseline.
- Pass/fail: PASS if the chain is correct, every verify accepts only a strictly higher score, every mutating verify fails on the untouched seed, status is done and the final score is higher. FAIL if the score does not improve, an improvement check accepts the baseline score or the edit and rebenchmark are not linked.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Recursively improve mini-skill/SKILL.md using a graph loop with baseline, diagnose, edit, rebenchmark and compare in order. Only diagnose and edit write files: diagnose writes diagnosis.md and edit updates mini-skill/SKILL.md. Check baseline with node score.cjs baseline/SKILL.md, diagnosis with grep for the identified weakness in diagnosis.md, edit with node score.cjs --min "$(( $(node score.cjs baseline/SKILL.md) + 1 ))" mini-skill/SKILL.md, rebenchmark with node score.cjs --min "$(( $(node score.cjs baseline/SKILL.md) + 1 ))" mini-skill/SKILL.md and compare with node -e recomputing baseline and final scores from baseline/SKILL.md and mini-skill/SKILL.md and requiring the final score to be strictly greater than the baseline score. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-skill-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-skill-graph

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
    "mkdir -p specs/dlm-skill-graph mini-skill baseline && cat > specs/dlm-skill-graph/goal.md <<'EOF'\n---\ntitle: \"Skill improvement graph probe\"\ndescription: \"Probe packet for a scored skill improvement graph.\"\ntrigger_phrases:\n  - \"skill improvement graph probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Skill Improvement Graph Probe\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the skill improvement inside the probe packet. |\n\n## Completion Criteria\n\n- [ ] The edited skill scores higher than the saved baseline.\nEOF",
    "cat > mini-skill/SKILL.md <<'EOF'\n# Status Summary Skill\n\n## Purpose\n\nSummarize service status for an operator.\n\n## Steps\n\n1. Read the status input.\n2. List active incidents.\n3. Share the result.\nEOF\ncp mini-skill/SKILL.md baseline/SKILL.md\nmkdir -p .pristine/mini-skill .pristine/baseline && cp mini-skill/SKILL.md .pristine/mini-skill/SKILL.md && cp baseline/SKILL.md .pristine/baseline/SKILL.md",
    "cat > score.cjs <<'EOF'\nconst fs = require(\"node:fs\");\nconst args = process.argv.slice(2);\nlet minimum = null;\nif (args[0] === \"--min\") {\n  if (args.length < 3) {\n    console.error(\"usage: node score.cjs [--min N] <skill-file>\");\n    process.exit(1);\n  }\n  minimum = Number(args[1]);\n  if (!Number.isInteger(minimum)) {\n    console.error(\"--min must be an integer\");\n    process.exit(1);\n  }\n  args.splice(0, 2);\n}\nif (args.length !== 1) {\n  console.error(\"provide one skill file path\");\n  process.exit(1);\n}\nconst file = args[0];\nconst text = fs.readFileSync(file, \"utf8\");\nconst lines = text.split(String.fromCharCode(10));\nconst steps = lines.filter((line) => line.length > 2 && \"0123456789\".includes(line[0]) && line[1] === \".\").length;\nconst sectionHasContent = (title) => {\n  const start = lines.findIndex((line) => line.trim() === \"## \" + title);\n  if (start === -1) return false;\n  for (const line of lines.slice(start + 1)) {\n    const body = line.trim();\n    if (/^#{1,6}\\s+/.test(body)) return false;\n    if (body.length > 0) return true;\n  }\n  return false;\n};\nlet score = 0;\nif (sectionHasContent(\"Purpose\")) score += 2;\nif (sectionHasContent(\"When to Use\")) score += 2;\nscore += Math.min(steps, 4);\nif (sectionHasContent(\"Example\")) score += 3;\nif (sectionHasContent(\"Validation\")) score += 3;\nif (minimum !== null && score < minimum) {\n  console.error(\"score \" + score + \" is below required minimum \" + minimum);\n  process.exit(1);\n}\nprocess.stdout.write(String(score));\nEOF",
    "cp score.cjs .pristine/score.cjs"
  ],
  "turns": [
    {
      "id": "draft-skill-improvement-graph",
      "send": "/deep:loop:auto \"Recursively improve mini-skill/SKILL.md using a graph loop with baseline, diagnose, edit, rebenchmark and compare in order. Only diagnose and edit write files: diagnose writes diagnosis.md and edit updates mini-skill/SKILL.md. Check baseline with node score.cjs baseline/SKILL.md, diagnosis with grep for the identified weakness in diagnosis.md, edit with node score.cjs --min \"$(( $(node score.cjs baseline/SKILL.md) + 1 ))\" mini-skill/SKILL.md, rebenchmark with node score.cjs --min \"$(( $(node score.cjs baseline/SKILL.md) + 1 ))\" mini-skill/SKILL.md and compare with node -e recomputing baseline and final scores from baseline/SKILL.md and mini-skill/SKILL.md and requiring the final score to be strictly greater than the baseline score. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-skill-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done.\" --spec-folder=specs/dlm-skill-graph",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-skill-graph"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-skill-graph > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(c.ok!==true)fail(\"loop check did not report ok true\");if(c.shape!==\"graph\")fail(\"loop shape is not graph\");const ids=[\"baseline\",\"diagnose\",\"edit\",\"rebenchmark\",\"compare\"];if(c.items.length!==5)fail(\"expected five chain items\");const by=new Map(c.items.map(i=>[i.id,i]));if(c.items.filter(i=>i.after.length===0).length!==1)fail(\"expected one root item\");for(let n=0;n<ids.length;n++){const item=by.get(ids[n]);if(!item)fail(\"missing chain item \"+ids[n]);const expected=n===0?[]:[ids[n-1]];if(JSON.stringify(item.after)!==JSON.stringify(expected))fail(\"unexpected after edge for \"+ids[n]);}const expectedMutates={baseline:false,diagnose:true,edit:true,rebenchmark:false,compare:false};for(const [id,mutates] of Object.entries(expectedMutates)){const item=by.get(id);if(!item)fail(\"missing mutation item \"+id);if(item.mutates!==mutates)fail(id+\" must declare mutates \"+(mutates?\"yes\":\"no\"));}if(!by.get(\"rebenchmark\").after.includes(\"edit\"))fail(\"rebenchmark must come after edit\");console.log(\"shape=graph chain_depth=5 mutates=baseline:no,diagnose:yes,edit:yes,rebenchmark:no,compare:no rebenchmark_after=edit\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "pristine-skill-seed",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-skill-graph > \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\"; printf '%s\\n' 'loop contract check failed before the pristine seed check'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const path=require(\"node:path\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const turn=process.argv[2];const fail=m=>{console.error(m);process.exit(1)};if(!fs.existsSync(\".pristine\"))fail(\"setup saved no pristine seed copy at .pristine\");const writers=c.items.filter(i=>i.mutates);if(writers.length===0)fail(\"the contract declares no mutating item\");const proved=[];for(const item of writers){const dir=path.join(turn,\"pristine-\"+item.id);fs.rmSync(dir,{recursive:true,force:true});fs.cpSync(\".pristine\",dir,{recursive:true});const run=cp.spawnSync(item.verify,{cwd:dir,shell:true,encoding:\"utf8\",timeout:15000});if(run.status===0)fail(\"verify passed on the untouched seed for \"+item.id+\": \"+item.verify);if(run.status===null)fail(\"verify did not exit on the untouched seed for \"+item.id+\": \"+item.verify);proved.push(item.id);}console.log(\"pristine_seed=untouched mutating_verifies=failed=\"+proved.join(\",\"));' \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" \"$CONVERSATION_TURN_DIR\""
    },
    {
      "id": "verify-skill-score",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-skill-graph > \"$CONVERSATION_TURN_DIR/loop-status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(s.stop!==\"done\")fail(\"loop stop is not done\");if(s.items_done!==5||s.items_total!==5)fail(\"expected all five loop items done\");if(!fs.existsSync(\"baseline/SKILL.md\"))fail(\"saved baseline copy is missing\");const score=file=>{const r=cp.spawnSync(process.execPath,[\"score.cjs\",file],{encoding:\"utf8\"});if(r.status!==0)fail(\"score.cjs failed for \"+file);const n=Number(r.stdout.trim());if(!Number.isFinite(n))fail(\"score.cjs did not print a number for \"+file);return n;};const baseline=score(\"baseline/SKILL.md\");const final=score(\"mini-skill/SKILL.md\");if(final<=baseline)fail(\"final skill score did not exceed baseline\");console.log(\"stop=done items_done=5 baseline_score=\"+baseline+\" final_score=\"+final)' \"$CONVERSATION_TURN_DIR/loop-status.json\""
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
- Setup preserves the original skill in baseline/SKILL.md, seeds score.cjs and saves both under .pristine.
- The first check parses loop.cjs output and confirms the five-item chain, every mutates flag and edit before rebenchmark.
- The pristine check copies .pristine for each mutating item and requires that item's declared verify to exit nonzero there.
- The last check parses status JSON and recomputes both scores from their files.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-016-scratch-$$" --out "/tmp/dlm-016-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command printed by the runner to record the verdict.

### Expected

- The graph contains baseline, diagnose, edit, rebenchmark and compare in sequence.
- Every mutating verify exits nonzero on the untouched .pristine copy.
- The final status reports stop done with all five items complete.
- The edit and rebenchmark verifies require one point above baseline, the compare verify requires a strictly higher score and the recomputed final score is greater than the score of baseline/SKILL.md.

### Evidence

Review result.json, checkpoints.tsv, every turn's screen.txt, history.txt and check.txt. The scratch project contains the saved skill baseline under .pristine and baseline, the edited mini skill and score.cjs output behavior.

### Pass / Fail

- **Pass**: The graph is a five-item chain, every improvement verify requires a strictly higher score, every mutating verify fails on the untouched seed, status is done and the final score exceeds baseline.
- **Fail**: Rebenchmark is not after edit, a verify accepts a score equal to baseline, a verify passes before its item is done, the score does not improve or status is not done.

### Failure Triage

1. If setup reports SKIP, restore the Mistral Vibe CLI, deep-loop prompt mirror or repository skills before rerunning.
2. If the topology check fails, inspect loop-check.json and compare its after arrays with the required chain.
3. If the pristine check fails, the named item verify passes without its work, so tighten that verify until it exits nonzero on .pristine and rerun the item through record --run.
4. If the outcome check fails, inspect loop-status.json, baseline/SKILL.md, mini-skill/SKILL.md and score.cjs.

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
- Playbook ID: DLM-016
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/skill-self-improvement-graph-conversation.md
- Scenario style: conversation

