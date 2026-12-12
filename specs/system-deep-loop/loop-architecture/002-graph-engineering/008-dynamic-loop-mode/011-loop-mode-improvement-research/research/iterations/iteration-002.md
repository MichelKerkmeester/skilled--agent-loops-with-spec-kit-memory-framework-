# Iteration 2: Q2 Integration

## Focus

Q2: where do the system-deep-loop hub and mode registry, skill advisor routing, the sk-create-goal Loop row lint, the system-spec-kit packet docs and the seven runtime mirrors disagree with the loop mode or with each other. I read each surface's loop entry and compared it with the runner (`loop.cjs`) and the contract, which iteration 1 already covered.

## Actions Taken

1. Read the hub's `mode-registry.json`, `hub-router.json`, `SKILL.md`, `graph-metadata.json`, `command-metadata.json` and `leaf-manifest.json` loop entries.
2. Read the advisor's loop rows in `command-attach.ts`, `skill_advisor.py` and the command routing corpus.
3. Compared the goal lint's loop check in `lint-goal-criteria.cjs` with the runner's `parseGoal` and the shared `loop-patterns.cjs`.
4. Listed the `/deep:loop` entry in all seven runtime trees and read the two deep-loop dispatch guards.
5. Compared the system-spec-kit `folder-structure.md` loop section with the contract.

## Findings

### I1 (P2, new): the goal lint and the runner read the Loop row differently, so a goal can pass the lint and still fail `loop.cjs check`

The runner requires the cap and the no-progress exit on the Loop row itself. It parses one row, then calls `findLoopCap(row)` and tests `LOOP_EXIT_PATTERN` against that row [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:105-120]. The lint scans every line of the Decisions section and the Completion Criteria together and passes when any line carries a cap and any line carries an exit [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:309-313] [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:246-272]. A goal with `Loop: rotation` in Decisions and `Cap: 3 rounds, then stop and report` in a completion criterion passes the lint, and the runner refuses it with `goal.md Loop row must include a cap` [INFERENCE: based on the two scopes above].

Three smaller drifts sit beside it:

- The shape regex differs. The lint uses `\bLoop:\s*` [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:68], the runner `\bLoop\s*:\s*` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:106], and the shared module `\bloop\s*:\s*` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop-patterns.cjs:71]. So `Loop : graph` is a loop to the runner but not to the lint.
- The runner refuses a second Loop row [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:101-103]. The lint reports one finding per loop line and never flags a duplicate [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:302-317].
- The runner masks quoted text before parsing [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:105]. The lint does not.

The shared module already exports the cap and exit grammar to both [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop-patterns.cjs:138] [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:21-24], so only the row-level rule is duplicated.

- Fix: move the Loop row parse (shape regex, quote mask, one-row rule, row-scoped cap and exit) into `loop-patterns.cjs` as one exported function. `parseGoal` calls it, and the lint calls it whenever a `Loop:` Decisions row exists. The lint keeps its section-wide rule for prose review loops that have no Loop row.
- Benefit: a goal that passes `/create:goal` also passes `loop.cjs check`, so the first `/deep:loop` step stops failing on a goal the author was told is valid. Cost: about 20 lines moved and 2 tests. Risk: low. Goals that keep the cap only in a criterion get a new lint finding, which is the intent.
- Priority: P2.

### I2 (P2, partially new): the advisor has no lexical score for loop mode and the routing corpus carries three loop prompts

The registry gives loop the `metadata` routing class [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:96-98]. Research and review are `lexical` [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:49-52]. The generated lexical projection holds only those two [SOURCE: .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py:3551-3557]. The `/deep:loop` command row has `scorerRow: false` [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/command-attach.ts:157], so the command is offered through the hub's mode map [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/command-attach.ts:41-45] once the hub router picks `loop` from its `loop-aliases` keywords [SOURCE: .skilled/skills/system-deep-loop/hub-router.json:44-46]. The command routing corpus has three `/deep:loop` prompts [SOURCE: .skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/command-prompts.jsonl:114-116]. None of them is phrased as a rotation, such as "run each check over every module", or as a dependency graph.

The routing class label also disagrees with its own contract. The contract defines `metadata` as "resolved by skill membership; no advisor map entry" and `command-bridge` as "routed by its /deep:* command" [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:12]. Loop has a generated command bridge [SOURCE: .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json:637]. So `command-bridge` describes it better [INFERENCE: based on the contract text and the bridge row].

- Fix: add about 8 loop prompts (rotation, graph and list phrasings, plus two near-misses that must stay `/deep:research`) to the command corpus and rerun the baseline. Separately, relabel loop to `command-bridge`, or document why `metadata` is right.
- Benefit: loop routing recall becomes measured rather than assumed, and a plain "go through these and verify each" prompt is less likely to land on `/deep:research`. Cost: corpus rows plus one baseline run. The relabel touches the drift guard named at [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:26]. Risk: low for the corpus. The relabel risks a drift-guard failure if the guard keys on the class.
- Priority: P2 for the corpus, P3 for the relabel.

### I3 (P3, new): the hub's graph metadata leaves loop mode out

`graph-metadata.json` lists the research and review packet SKILL.md files as key files but not `deep-loop/SKILL.md` [SOURCE: .skilled/skills/system-deep-loop/graph-metadata.json:142-148]. Its domain list stops at research, review and runtime [SOURCE: .skilled/skills/system-deep-loop/graph-metadata.json:138-140]. Its causal summary says the skill "merges active deep-loop persona modes (deep-research, deep-review)" [SOURCE: .skilled/skills/system-deep-loop/graph-metadata.json:170]. The intent signals do carry loop phrases [SOURCE: .skilled/skills/system-deep-loop/graph-metadata.json:120-125], and `description.json` names all three modes [SOURCE: .skilled/skills/system-deep-loop/description.json:3]. So the omission is in the structural fields only.

- Fix: add `deep-loop/SKILL.md` and `deep-loop/scripts/loop.cjs` to the key files and entities, add a loop domain, and name the loop mode and its custom backend in the causal summary. Then regenerate the skill graph.
- Benefit: graph consumers and the doctor's graph-freshness audit see three modes. Cost: about 6 JSON lines plus a regeneration. Risk: low.
- Priority: P3.

### I4 (P3, new): the hub says loop mode leads, while its tie-break ranks loop last

`SKILL.md` states "The dynamic loop mode leads the three" [SOURCE: .skilled/skills/system-deep-loop/SKILL.md:12] [SOURCE: .skilled/skills/system-deep-loop/SKILL.md:27]. The router's tie-break is `research, review, loop` [SOURCE: .skilled/skills/system-deep-loop/hub-router.json:7]. The order is defensible, because loop mutates the workspace [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:88], so a tie that resolves to a read-only mode is the safer guess. The prose and the data just say different things [INFERENCE: whether a tie inside `ambiguityDelta: 1` defers before the tie-break applies was not traced].

- Fix: keep the tie-break and change "leads" to say loop is listed first, or add one sentence stating that a tie prefers the read-only modes.
- Benefit: removes a false reading of the hub. Cost: one sentence. Risk: none. Priority: P3.

### I5 (observation, links to Q3): no runtime guard sees loop-mode worker dispatches

The OpenCode and Vibe deep-loop guards share one core that checks a dispatch's Deep Route header against the registry agent for the target [SOURCE: .opencode/plugins/system-deep-loop-guard.js:4-13] [SOURCE: .vibe/plugins/repo-guards/deep-loop-guard.mjs:5-11]. Loop mode has `agent: null` [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:94] and dispatches generic workers through Task [SOURCE: .skilled/commands/deep/loop.md:4]. So the single-writer rule is enforced only by `next` returning one writer, not at dispatch. This is consistent with the design, because the runner owns readiness. It matters for Q3 fan-out, since a second driver calling `next` gets the same writer and no guard stops it.

## Ruled Out

- Mirror drift for `/deep:loop`. All seven runtimes reach the canonical command. Claude symlinks the file [SOURCE: .claude/commands/deep/loop.md:1], OpenCode symlinks the whole `deep` directory, Codex, Pi, DSH and Vibe carry generated pointer prompts [SOURCE: .codex/prompts/deep-loop.md:1] [SOURCE: .pi/prompts/deep-loop.md:1] [SOURCE: .dsh/prompts/deep-loop.md:1] [SOURCE: .vibe/prompts/deep-loop.md:1], and Devin has no command tree and reaches skills through its `skills` symlink, the same as research and review. Loop has no agent, so no agent mirror is missing.
- Spec-kit doc drift. `folder-structure.md` names the Loop row, the frontmatter requirement and the single writer [SOURCE: .skilled/skills/system-spec-kit/references/structure/folder-structure.md:306-312], matching the contract [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:36].
- Tool surface drift. The registry's loop tool surface matches the command's `allowed-tools`, Task included [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:85-90] [SOURCE: .skilled/commands/deep/loop.md:4].
- Leaf manifest drift. The loop leaf is the contract alone [SOURCE: .skilled/skills/system-deep-loop/leaf-manifest.json:4-8], which matches the packet SKILL.md rule to load it on every invocation [SOURCE: .skilled/skills/system-deep-loop/deep-loop/SKILL.md:35].

## Dead Ends

- Mirror parity for `/deep:loop` is settled. Do not re-check it unless a mirror generator changes.

## Edge Cases

- Ambiguous input: "disagree with each other" was read as disagreement in loop-mode behavior or description, not cosmetic wording.
- Contradictory evidence: I4. SKILL.md and hub-router.json say different things about precedence. Both are cited, and the tie-break is judged the safer truth.
- Missing dependencies: none. The advisor's live scoring was not run, so I2's recall gap is inferred from corpus size, not measured.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-deep-loop/{mode-registry.json, hub-router.json, SKILL.md, graph-metadata.json, command-metadata.json, leaf-manifest.json, description.json}
- .skilled/skills/system-skilled-advisor/runtime/lib/command-attach.ts:41-45,157
- .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py:2955-2963,3551-3557
- .skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/command-prompts.jsonl:114-116
- .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:21-24,62-72,246-317
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:94-122; loop-patterns.cjs:64-71,138
- Runtime trees .claude, .codex, .opencode, .pi, .devin, .dsh, .vibe; both deep-loop guard plugins
- .skilled/skills/system-spec-kit/references/structure/folder-structure.md:306-312

## Questions Answered

- Q2 Integration: answered. Four disagreements (I1 to I4) plus one observation for Q3. The mirrors, spec-kit docs, tool surface and leaf manifest agree.

## Questions Remaining

- Q3 Automation, Q4 UX, Q5 Ranking.

## Assessment

- New information ratio: 0.80
- Questions addressed: Q2
- Questions answered: Q2

## Reflection

- What worked and why: comparing each surface against the runner's own parse, instead of against the docs, found I1, because the lint and the runner each look correct alone.
- What did not work and why: the advisor's live scorer was not run, so I2 rests on corpus size and the class label, not a measured miss.
- What I would do differently: run the command-routing baseline for the three loop rows to turn I2 into a measured number.

## Recommended Next Focus

Q3 Automation: trace the `.skilled/commands/deep/assets/deep-loop.yaml` steps the AI performs by hand (setup, dispatch, record, close) against what `loop.cjs` could do. Then scope what resume after interruption, `next --claim` for fan-out (see I5 and iteration 1 F7) and an unattended run would need.
