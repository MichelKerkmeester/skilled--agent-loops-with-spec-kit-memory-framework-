---
title: "Implementation Summary"
description: "The style library in sk-design-md-generator no longer holds any SQLite code. Queries and hydration read flat files only, ranked by one bounded source scan that now covers the whole corpus."
trigger_phrases:
  - "remove style database implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/022-remove-style-database"
    last_updated_at: "2026-12-11T17:25:11Z"
    last_updated_by: "generate-context"
    recent_action: "Committed the removal as d971a70bb87, alignment runs not started"
    next_safe_action: "Run /local-skilled-alignment HEAD :auto --lanes codex, then /local-doc-alignment"
    packet_purpose: "Purpose: The style library answers every query and hydration from flat files with one lexical ranker, and no file under the skill imports `node:sqlite`."
    blockers: []
    key_files:
      - ".skilled/skills/sk-design/sk-design-md-generator/styles/lib/engine/rank-lexical.mjs"
      - ".skilled/skills/sk-design/sk-design-md-generator/styles/lib/engine/style-library.mjs"
      - ".skilled/skills/sk-design/sk-design-md-generator/styles/tests/engine/rank-lexical.test.mjs"
    session_dedup:
      fingerprint: "sha256:5d8dc6e64f6ee078b9becc73efcc40b085c629ab477e98aeb46665710a30996e"
      session_id: "scaffold-022-remove-style-database"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "df128bdb-3cfe-4343-bbff-c9e13917a8b3"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-11T17:25:11Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 022-remove-style-database |
| **Completed** | 2026-12-11 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built
<!-- FILL: Open with the user-visible change in two sentences, then list each changed file. GOOD: `--keep 3` leaves three archives in `logs/archive`. A plain run leaves all ten. WEAK: Implemented the feature. -->

The style library in sk-design-md-generator no longer imports `node:sqlite` anywhere. Every query and hydration reads the committed flat files, and one bounded source scan ranks the results across all 1,290 styles.

### Remove the SQLite style database and the FTS accelerator from sk-design-md-generator

You now have one retrieval path to read, test and trust. The persistent style database, its legacy, shadow and persistent mode switch, the oracle that compared the two paths and the 73-test SQLite suite are gone, along with 6,731 lines. The flat-file engine also stopped building a throwaway SQLite FTS5 index per query. A default query now reports `rankingMode: "source-scan"` and `degraded: false`, and `degraded` turns true only when a scan limit cuts the ranking short.

### Files Changed

Paths under `styles/` are relative to `.skilled/skills/sk-design/sk-design-md-generator/`.

| File | Action | Purpose |
|------|--------|---------|
| `styles/lib/database/` (9 files) | Deleted | Schema, indexer, retrieval, vectors, operator, generation manifest, telemetry, canonical helpers, README |
| `styles/tests/database/` (13 files) | Deleted | The SQLite test suite |
| `styles/tests/oracle/` (18 files) | Deleted | Differential oracle and golden fixtures |
| `styles/database/` (2 files) | Deleted | Publication folder note and `.gitignore` |
| `styles/lib/engine/persistent-adapter.mjs` | Deleted | Backend mode switch |
| `styles/lib/engine/rank-lexical.mjs` | Renamed from `rank-fts.mjs`, modified | Source scan only, byte cap sized to the corpus, truncation reported as `degraded` |
| `styles/lib/engine/style-library.mjs` | Modified | `runQuery` and `runHydrate` read flat files directly, no backend flags |
| `styles/lib/paths.mjs` | Modified | `DATABASE_ROOT` removed |
| `styles/tests/engine/rank-lexical.test.mjs` | Renamed from `fallback.test.mjs`, rewritten | Full scan, record-limit and byte-limit cases |
| `styles/tests/engine/index.mjs`, `eligibility-first.test.mjs` | Modified | Follow the rename, drop `useFts` |
| Seven `styles/**/README.md` files | Modified | Describe the flat-file path only |
| `.env.example` | Modified | `SK_DESIGN_STYLE_DB_MODE` removed |
| `sk-doc/scripts/tests/code-folder/durable-directory-manifest.json` | Regenerated | Five deleted folders dropped |
| `sk-doc/scripts/tests/code-folder/baseline-readme-verdicts.json` | Modified | Five deleted-README entries dropped |
| `system-spec-kit/runtime/cli/retrieval/fixtures/lane-residue-allowlist.json` | Modified | Seven rows for deleted files dropped |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered
<!-- FILL: Name the commands that proved it and the order they ran. GOOD: Ran `--keep 3` and a plain run, then the suite. All three passed. WEAK: Tested and shipped. -->

The baseline came first: engine 20 of 20, database 73 of 73, `build --check` exit 0 and a default query printing `fts5-bm25`. The 43 tracked files went out with `git rm` after `git status --ignored` showed nothing untracked inside them. The ranker and the facade were rewritten, then the docs and the fixtures in other skills. The first post-change query reported `degraded: true`: the 24 MiB byte cap stopped the scan at 1,252 of 1,290 styles because the corpus reads 24.7 MiB. That limit was harmless while FTS5 did the ranking, so the cap now equals the record cap times the 64 KiB document cap. A gate review returned APPROVED with two P2 suggestions, and both were applied: the truncation signal and a stale spec line. The removal was committed on `main` as `d971a70bb87`.

A follow-up `/local-skilled-alignment` run (Luna xhigh fast lanes, native critic) and a `/local-doc-alignment` run on the style library topic found one code gap and several stale docs. The 64 KiB per-document clip hid a match in `reflect-notes`, the one DESIGN.md over that size at 145,551 bytes, without setting `degraded`. The per-document clip was then removed outright, so each DESIGN.md is read whole and the byte cap became a flat 64 MiB, well above the 26 MB corpus. The extractor still wrote to the pre-restructure `styles/<slug>/` and `styles/_manifest.json`, so it now takes its paths from `lib/paths.mjs`. The stale indexer wording, the SKILL.md changelog pointer and the extractor READMEs were corrected.

A later corpus refresh captured the 51 styles Refero published in late September 2026, raising the record cap to 1,341 and regenerating the corpus baseline. The extractor's self-test showed Refero had also changed its export format upstream without bumping `lastmod`, so all 1,290 older bundles were recaptured in the new format. The extractor self-test passes again, and a read-only Luna xhigh review confirmed every folder, manifest row and DESIGN.md. The library folder was then flattened: style folders and both manifests now sit directly in `styles/library/`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Remove the FTS5 ranker as well as the persistent database | The operator ruled that the generator needs no database or SQLite feature (decision-record.md Q001) |
| Rename `rank-fts.mjs` to `rank-lexical.mjs` | A module named for FTS that holds no FTS sends the next reader looking for code that is gone |
| Size the byte cap from the record and document caps | The scan is now the only ranker, so a cap that binds first would silently sink the last styles by id |
| Edit the README verdict baseline by hand instead of `--write` | A full rewrite pulled in about 75 unrelated READMEs added since the baseline froze |
| Drop the scaffolded `goal.md` | No session goal was requested and the workflow default only offers one |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

Acceptance: 7 of 7 criteria Met, 0 waived or superseded, see `acceptance-criteria.md`. The tasks.md checklist holds P0 8 of 8 and P1 12 of 12.

| Check | Result |
|-------|--------|
| `node --test styles/tests/engine/index.mjs` | PASS, 21 tests, 0 fail (baseline 20) |
| Query `surface-testimonial-card`, limit 5 | PASS, `reflect-notes` ranks first (1,162nd before the clip fix), `degraded: false` |
| `style-library.mjs build --check` | PASS, exit 0 |
| CLI query `product interface restrained motion`, limit 3 | PASS, `source-scan`, `degraded: false`, 3 cards. Top three before: `a80507cb`, `1bd3b2ba`, `b38702a0`. After: `96845df2`, `3f56ea4d`, `e327d332` |
| `rg -l "node:sqlite\|DatabaseSync\|fts5"` over the skill | PASS, no output (baseline 11 files) |
| Removed-name sweep (AC-005) | PASS, no output |
| `test_readme_manifest.py`, `test_readme_verdict_parity.py` | PASS, `manifest=reproducible`, `PARITY PASS` |
| `quality-gate.cjs` on the six changed code files | PASS, 0 findings |
| `verify_alignment_drift.py` on `styles/` | PASS, 0 findings over 2,600 files |
| Gate review | APPROVED, 0 P0, 0 P1, 2 P2 applied |
| Browser testing | N/A, no page or UI changed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Ranking changed.** Default queries now rank by weighted term counts, not BM25, so top cards differ for some text. A consumer that tuned prompts to BM25 order should recheck them.
2. **Two generated fixtures still list the deleted READMEs.** `system-spec-kit/runtime/cli/retrieval/fixtures/corpus-manifest.json` and `generation-diagnostics.json` refresh on the next trigger-index rebuild.
3. **The extractor path fix is not exercised live.** `extract-refero.mjs` crawls a remote site, so the path change was checked by `node --check` and by resolving the imported paths, not by a capture run.
4. **The record cap equals today's corpus size.** If the corpus grows past 1,290 styles, raise `MAX_SOURCE_SCAN_RECORDS` or queries report `degraded: true`.
<!-- /ANCHOR:limitations -->

---
