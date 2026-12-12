// ───────────────────────────────────────────────────────────────────
// MODULE: Spec Gate Core Tests
// ───────────────────────────────────────────────────────────────────
// Golden-loop + fail-open + answerParse() corpus test for the spec-gate core.
// Run with: node --test spec-gate-core.test.mjs
// A handful of tests (marked below) additionally exercise ESM module mocking
// via `t.mock.module()` and self-skip when the process was not started with
// --experimental-test-module-mocks; run with that flag for full coverage:
//   node --experimental-test-module-mocks --test spec-gate-core.test.mjs
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, chmodSync, symlinkSync, realpathSync, existsSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import * as core from '../../hooks/lib/spec-gate/spec-gate-core.mjs';

const CORE_SOURCE_PATH = fileURLToPath(new URL('../../hooks/lib/spec-gate/spec-gate-core.mjs', import.meta.url));
const CORE_MODULE_URL = new URL('../../hooks/lib/spec-gate/spec-gate-core.mjs', import.meta.url).href;
const CLASSIFIER_MODULE_PATH = fileURLToPath(new URL('../../../shared/dist/gate-3-classifier.js', import.meta.url));

function makeWorkspace(base = tmpdir()) {
  const root = mkdtempSync(join(base, 'spec-gate-test-'));
  const folderRel = '.opencode/specs/999-test-folder';
  const folderAbs = join(root, folderRel);
  mkdirSync(folderAbs, { recursive: true });
  writeFileSync(join(folderAbs, 'spec.md'), '# Test Spec\n\n| **Status** | Active |\n');
  writeFileSync(join(folderAbs, 'description.json'), '{}\n');
  writeFileSync(join(folderAbs, 'graph-metadata.json'), '{}\n');
  mkdirSync(join(root, 'src'), { recursive: true });
  writeFileSync(join(root, 'src', 'login.ts'), '// placeholder\n');
  return { root, folderRel };
}

function cleanup(root) {
  rmSync(root, { recursive: true, force: true });
}

function addUncommittedFile(root, relativePath, contents = 'changed\n') {
  const absolutePath = join(root, relativePath);
  mkdirSync(dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, contents);
}

function stageUncommittedFile(root, relativePath) {
  execFileSync('git', ['add', '-f', '--', relativePath], {
    cwd: root,
    stdio: 'ignore',
    timeout: 5000,
  });
}

function makeGitWorktreeFixture(t) {
  const temporaryRoot = mkdtempSync(join(tmpdir(), 'spec-gate-worktree-'));
  t.after(() => cleanup(temporaryRoot));
  const repoRoot = join(temporaryRoot, 'repo');
  const worktreeRoot = join(temporaryRoot, 'wt');
  const firstSpecFolderRel = 'specs/001-worktree-packet';
  const secondSpecFolderRel = 'specs/002-rebound-packet';
  const candidateSpecFolderRel = 'specs/track/001-a';
  const archivedSpecFolderRel = 'specs/z_archive/003-archived-packet';
  mkdirSync(repoRoot, { recursive: true });

  for (const folderRel of [firstSpecFolderRel, secondSpecFolderRel, candidateSpecFolderRel, archivedSpecFolderRel]) {
    const specFolder = join(repoRoot, folderRel);
    mkdirSync(specFolder, { recursive: true });
    writeFileSync(join(specFolder, 'spec.md'), '# Test Spec\n\n| **Status** | Active |\n');
    writeFileSync(join(specFolder, 'description.json'), '{}\n');
    writeFileSync(join(specFolder, 'graph-metadata.json'), '{}\n');
  }
  mkdirSync(join(repoRoot, 'src'), { recursive: true });
  writeFileSync(join(repoRoot, 'src', 'login.ts'), '// placeholder\n');

  const runGit = (args, cwd = repoRoot) => execFileSync('git', args, {
    cwd,
    stdio: 'ignore',
    timeout: 5000,
  });
  runGit(['init']);
  runGit(['add', '-f', '--', '.']);
  runGit([
    '-c', 'user.name=Spec Gate Tests',
    '-c', 'user.email=spec-gate-tests@example.invalid',
    '-c', 'commit.gpgsign=false',
    'commit', '-m', 'Initial test fixture',
  ]);
  runGit(['branch', '-M', 'main']);
  runGit(['worktree', 'add', worktreeRoot, '-b', 'test-wt']);

  return {
    repoRoot,
    worktreeRoot,
    firstSpecFolderRel,
    secondSpecFolderRel,
    candidateSpecFolderRel,
    archivedSpecFolderRel,
    runGit,
  };
}

let sessionCounter = 0;
function nextSessionID() {
  sessionCounter += 1;
  return `test-session-${sessionCounter}-${Date.now()}`;
}

function makeGate3DeliveryRequest(overrides = {}) {
  const lifecycleEpoch = overrides.lifecycleEpoch ?? 0;
  const receipt = overrides.receipt
    ?? (overrides.deliveryConfirmed ? core.buildGate3ObservedReceipt(lifecycleEpoch) : undefined);
  return {
    question: core.GATE_3_QUESTION,
    sessionID: nextSessionID(),
    lifecycleEpoch,
    gateState: {
      status: 'open',
      taskScopeFingerprint: 'task-alpha|scope-alpha',
      answerState: 'awaiting-answer',
      lifecycleState: 'steady',
    },
    env: {
      [core.GATE_3_DELIVERY_SUPPRESSION_ENV]: '1',
      [core.CHILD_SESSION_ENV]: '0',
    },
    ...overrides,
    receipt,
  };
}

function observedGate3Request(overrides = {}) {
  const lifecycleEpoch = overrides.lifecycleEpoch ?? 0;
  return makeGate3DeliveryRequest({
    ...overrides,
    receipt: overrides.receipt ?? core.buildGate3ObservedReceipt(lifecycleEpoch),
  });
}

// ───────────────────────────────────────────────────────────────────
// Golden loop
// ───────────────────────────────────────────────────────────────────

test('golden loop: open -> deny -> answer -> allow', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const sessionID = nextSessionID();

    // 1. A mutating prompt opens the gate and returns the bounded question.
    const opened = core.classifyIntent({ prompt: 'fix the login bug', sessionID, projectDir: root });
    assert.equal(opened.status, 'open');
    assert.ok(opened.question && opened.question.includes('SPEC FOLDER QUESTION'));

    // 2. A Write to a real in-repo source file denies while enforce is on.
    // The deny detail is the model-audience string, NOT the human-facing
    // relay question -- a denied model needs an instruction ("go ask the
    // user"), not the menu itself.
    const denied = core.evaluateMutation({
      tool: 'Write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(denied.decision, 'deny');
    assert.equal(denied.detail, core.GATE_3_DENY_DETAIL);
    assert.notEqual(denied.detail, core.GATE_3_QUESTION);
    assert.equal(denied.wouldDeny, true);

    // 3. Answering with a real, validated folder satisfies the gate.
    const answered = core.classifyIntent({
      prompt: `B, use ${folderRel}`,
      sessionID,
      projectDir: root,
    });
    assert.equal(answered.status, 'satisfied');
    assert.equal(answered.question, null);

    // 4. The same Write now allows.
    const allowed = core.evaluateMutation({
      tool: 'Write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(allowed.decision, 'allow');
    assert.equal(allowed.wouldDeny, false);
  } finally {
    cleanup(root);
  }
});

test('enforce-env unset returns advise, not deny', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the new endpoint', sessionID, projectDir: root });

    const result = core.evaluateMutation({
      tool: 'Write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: {},
    });
    assert.equal(result.decision, 'advise');
    assert.ok(result.detail);
    // wouldDeny is computed independent of the enforce env: this is exactly
    // the row an operator measures to size a future enforce flip.
    assert.equal(result.wouldDeny, true);
  } finally {
    cleanup(root);
  }
});

test('D / skip closes the gate without a binding', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'refactor the parser module', sessionID, projectDir: root });

    const skipped = core.classifyIntent({ prompt: 'D, no spec folder needed', sessionID, projectDir: root });
    assert.equal(skipped.status, 'skipped');

    const allowed = core.evaluateMutation({
      tool: 'Edit',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(allowed.decision, 'allow');
  } finally {
    cleanup(root);
  }
});

test('a letter with no named folder stays open (no guessed binding)', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'update the config loader', sessionID, projectDir: root });

    const stillOpen = core.classifyIntent({ prompt: 'A', sessionID, projectDir: root });
    assert.equal(stillOpen.status, 'open');
    assert.ok(stillOpen.question);
  } finally {
    cleanup(root);
  }
});

test('an invalid/nonexistent folder answer stays open and re-asks', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'build the export pipeline', sessionID, projectDir: root });

    const stillOpen = core.classifyIntent({
      prompt: 'B, use .opencode/specs/does-not-exist',
      sessionID,
      projectDir: root,
    });
    assert.equal(stillOpen.status, 'open');
    assert.ok(stillOpen.question);
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// Open-gate silence & answer-attempt re-ask (question surface semantics)
// ───────────────────────────────────────────────────────────────────

test('an open gate stays open but silent on a read-only turn (no question re-injection)', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const opened = core.classifyIntent({ prompt: 'refactor the parser module', sessionID, projectDir: root });
    assert.equal(opened.status, 'open');
    assert.ok(opened.question);

    const quiet = core.classifyIntent({ prompt: 'review the auth module', sessionID, projectDir: root });
    assert.equal(quiet.status, 'open');
    assert.equal(quiet.question, null);

    // The gate is still enforced even while the question is withheld: the
    // very next mutation is denied until the user actually answers.
    const mutation = core.evaluateMutation({
      tool: 'Edit',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(mutation.decision, 'deny');
  } finally {
    cleanup(root);
  }
});

test('an answer attempt without a named folder re-surfaces the question', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'update the config loader', sessionID, projectDir: root });

    const reAsk = core.classifyIntent({ prompt: 'option C', sessionID, projectDir: root });
    assert.equal(reAsk.status, 'open');
    assert.ok(reAsk.question);
  } finally {
    cleanup(root);
  }
});

test('a self-contradicting skip attempt re-surfaces the question', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'build the export pipeline', sessionID, projectDir: root });

    const reAsk = core.classifyIntent({ prompt: 'skip, use A instead', sessionID, projectDir: root });
    assert.equal(reAsk.status, 'open');
    assert.ok(reAsk.question);
  } finally {
    cleanup(root);
  }
});

test('letter-led ordinary prose stays silent on an open gate (no false answer attempt)', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'build the export pipeline', sessionID, projectDir: root });

    const quiet = core.classifyIntent({ prompt: 'A pretty big problem needs a plan', sessionID, projectDir: root });
    assert.equal(quiet.status, 'open');
    assert.equal(quiet.question, null);
  } finally {
    cleanup(root);
  }
});

test('a D answer naming a real folder binds and satisfies (path outranks the skip default)', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'build the export pipeline', sessionID, projectDir: root });

    const satisfied = core.classifyIntent({
      prompt: 'D, .opencode/specs/999-test-folder',
      sessionID,
      projectDir: root,
    });
    assert.equal(satisfied.status, 'satisfied');
    assert.equal(satisfied.question, null);
  } finally {
    cleanup(root);
  }
});

test('Gate-3 delivery flag off preserves byte-identical baseline output', () => {
  core.resetGate3DeliveryShadow();
  const baseline = [
    'SPEC FOLDER QUESTION: this turn looks like it will mutate a file. Before any Write/Edit, pick one:',
    'A) Use an existing spec folder (reply with its path, e.g. specs/<track>/<NNN-name>)',
    'B) Create a new spec folder for new or unrelated work (reply with a new path, e.g. specs/<track>/<NNN-name>)',
    'C) Use a related spec folder, phase child or sub-track (new or existing), or a series parent for a different change to the same artifact as an existing packet in the same track (reply with its path, e.g. specs/<track>/<NNN-name> or specs/<parent>/<NNN-phase>)',
    'D) Skip (no spec folder needed for this change)',
  ].join('\n');
  const mutationNotice = [
    'SPEC FOLDER QUESTION - this session has no bound spec folder and a file mutation is about to run.',
    'Ask the operator once where this change should live. Recommend one option first and say why, never a neutral menu. Then continue:',
    'A) Use an existing spec folder - reply with its path, e.g. specs/<track>/<NNN-name>',
    'B) Create a new spec folder for new or unrelated work - reply with its path, e.g. specs/<track>/<NNN-name> (it does not have to exist yet)',
    'C) A related folder, a phase child, a new or existing sub-track, or a series parent for a different change to the same artifact as an existing packet in the same track - reply with its path',
    'D) Skip - no spec folder needed for this change',
    'The answer holds for the rest of this session: ask again only when the operator starts work outside that folder.',
    'For a new folder, start /speckit:plan, or /speckit:complete when the operator asked for the build itself: read that command document in full and follow it without :auto.',
    'Once the folder is chosen, write its spec documents by following .skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md.',
  ].join('\n');
  assert.deepEqual(Buffer.from(core.GATE_3_QUESTION, 'utf8'), Buffer.from(baseline, 'utf8'));
  assert.deepEqual(Buffer.from(core.GATE_3_MUTATION_NOTICE, 'utf8'), Buffer.from(mutationNotice, 'utf8'));
  assert.equal(core.GATE_3_CHOICE_EXISTING, 'Use an existing spec folder');
  assert.equal(core.GATE_3_CHOICE_NEW, 'Create a new spec folder for new or unrelated work');
  assert.equal(core.GATE_3_CHOICE_RELATED, 'Use a related folder, phase child, new or existing sub-track, or a series parent for a different change to the same artifact as an existing packet in the same track');
  assert.equal(core.GATE_3_CHOICE_SKIP, 'Skip - no spec folder needed for this change');
  assert.equal(core.buildGate3ObservedReceipt().plannedHash, '7bfa6f48d565d916b9827c8f51e65cd9fc60a5be424901e833a810a3c46c8f2b');
  const seededRequest = observedGate3Request();
  core.observeGate3QuestionDelivery(seededRequest);
  const result = core.observeGate3QuestionDelivery({ ...seededRequest, env: { [core.CHILD_SESSION_ENV]: '0' } });

  assert.deepEqual(Buffer.from(result.question, 'utf8'), Buffer.from(baseline, 'utf8'));
  assert.equal(result.suppressionEligible, false);
  assert.equal(result.suppressionConsumed, false);
  assert.equal(core.getGate3ShadowReceipts().length, 1);

  const reenabled = core.observeGate3QuestionDelivery({
    ...seededRequest,
    receipt: undefined,
  });
  assert.equal(reenabled.suppressionEligible, false, 'turning the flag off must clear delivery state');
  assert.deepEqual(Buffer.from(reenabled.question, 'utf8'), Buffer.from(baseline, 'utf8'));
});

test('Gate-3 shadow receipt records the planned and emitted full relay', () => {
  core.resetGate3DeliveryShadow();
  const receipts = [];
  const firstRequest = observedGate3Request({
    sessionID: 'receipt-session',
    lifecycleEpoch: 1,
    onShadowReceipt: (receipt) => receipts.push(receipt),
  });
  core.observeGate3QuestionDelivery(firstRequest);
  const repeated = core.observeGate3QuestionDelivery({ ...firstRequest, receipt: undefined });

  assert.equal(repeated.suppressionEligible, true);
  assert.equal(repeated.suppressionConsumed, false);
  assert.equal(receipts.length, 2);
  assert.equal(receipts[0].plannedHash, receipts[0].emittedHash);
  assert.equal(receipts[1].plannedHash, receipts[1].emittedHash);
  assert.equal(receipts[1].byteCount, Buffer.byteLength(core.GATE_3_QUESTION, 'utf8'));
  assert.equal(receipts[0].gateStateHash, receipts[1].gateStateHash);
  assert.equal(receipts[1].suppressionEligible, true);
  assert.equal(receipts[1].suppressionConsumed, false);
  assert.deepEqual(Buffer.from(repeated.question, 'utf8'), Buffer.from(core.GATE_3_QUESTION, 'utf8'));
});

test('Gate-3 delivery flag off does not create a shadow receipt', () => {
  core.resetGate3DeliveryShadow();
  const baseline = core.GATE_3_QUESTION;
  const result = core.observeGate3QuestionDelivery(observedGate3Request({
    env: { [core.CHILD_SESSION_ENV]: '0' },
  }));

  assert.deepEqual(Buffer.from(result.question, 'utf8'), Buffer.from(baseline, 'utf8'));
  assert.equal(result.suppressionEligible, false);
  assert.equal(result.suppressionConsumed, false);
  assert.deepEqual(core.getGate3ShadowReceipts(), []);
});

test('Gate-3 delivery state hash separates task/scope, answer, epoch, and session', () => {
  const baseState = {
    status: 'open',
    taskScopeFingerprint: 'task-alpha|scope-alpha',
    answerState: 'awaiting-answer',
    lifecycleState: 'steady',
  };
  const baseHash = core.buildGate3StateHash(baseState);
  assert.ok(baseHash);
  assert.notEqual(
    baseHash,
    core.buildGate3StateHash({ ...baseState, taskScopeFingerprint: 'task-beta|scope-beta' }),
  );
  assert.notEqual(
    baseHash,
    core.buildGate3StateHash({ ...baseState, answerState: 'invalid-answer' }),
  );

  const baseKey = core.buildGate3DeliveryKey({ sessionID: 'session-alpha', lifecycleEpoch: 0, gateStateHash: baseHash });
  assert.ok(baseKey);
  assert.notEqual(baseKey, core.buildGate3DeliveryKey({ sessionID: 'session-beta', lifecycleEpoch: 0, gateStateHash: baseHash }));
  assert.notEqual(baseKey, core.buildGate3DeliveryKey({ sessionID: 'session-alpha', lifecycleEpoch: 1, gateStateHash: baseHash }));
  assert.equal(core.buildGate3DeliveryKey({ sessionID: core.UNKNOWN_SESSION_ID, lifecycleEpoch: 0, gateStateHash: baseHash }), null);
  assert.equal(core.buildGate3DeliveryKey({ sessionID: '__global__', lifecycleEpoch: 0, gateStateHash: baseHash }), null);
  assert.equal(core.buildGate3DeliveryKey({ sessionID: '<unknown>', lifecycleEpoch: 0, gateStateHash: baseHash }), null);
});

test('Gate-3 observed receipt is required to seed delivery suppression state', () => {
  core.resetGate3DeliveryShadow();
  const base = makeGate3DeliveryRequest({ sessionID: 'observed-required-session' });
  core.observeGate3QuestionDelivery(base);
  assert.equal(
    core.observeGate3QuestionDelivery({ ...base, receipt: undefined }).suppressionEligible,
    false,
  );

  core.resetGate3DeliveryShadow();
  const seeded = observedGate3Request({ sessionID: 'observed-required-session', lifecycleEpoch: 1 });
  core.observeGate3QuestionDelivery(seeded);
  assert.equal(
    core.observeGate3QuestionDelivery({ ...seeded, receipt: undefined }).suppressionEligible,
    true,
  );
});

test('Gate-3 observer failure latches session so afterFailure suppression stays ineligible', () => {
  core.resetGate3DeliveryShadow();
  const seeded = observedGate3Request({ sessionID: 'after-failure-session' });
  core.observeGate3QuestionDelivery(seeded);
  core.observeGate3QuestionDelivery({
    ...seeded,
    receipt: undefined,
    onShadowReceipt: () => {
      throw new Error('sink failure');
    },
  });
  const afterFailure = core.observeGate3QuestionDelivery({ ...seeded, receipt: undefined });
  assert.equal(afterFailure.suppressionEligible, false);
});

test('Gate-3 fallback state identity separates delimiter-colliding task and scope pairs', () => {
  const first = core.buildGate3StateHash({
    status: 'open',
    taskFingerprint: 'a|b',
    scopeFingerprint: 'c',
    answerState: 'awaiting-answer',
    lifecycleState: 'steady',
  });
  const second = core.buildGate3StateHash({
    status: 'open',
    taskFingerprint: 'a',
    scopeFingerprint: 'b|c',
    answerState: 'awaiting-answer',
    lifecycleState: 'steady',
  });

  assert.ok(first);
  assert.ok(second);
  assert.notEqual(first, second);
});

test('Gate-3 delivery matrix keeps only unchanged repeated positive eligible for suppression', () => {
  const outcomes = [];
  const record = (label, result, baseline) => {
    assert.equal(result.question, baseline, `${label} changed the baseline relay`);
    assert.equal(result.suppressionConsumed, false, `${label} consumed a shadow decision`);
    outcomes.push({ label, eligible: result.suppressionEligible });
  };

  core.resetGate3DeliveryShadow();
  record(
    'read-only',
    core.observeGate3QuestionDelivery(makeGate3DeliveryRequest({ question: null })),
    null,
  );

  const firstRequest = observedGate3Request({ sessionID: 'matrix-session', lifecycleEpoch: 1 });
  record('first positive', core.observeGate3QuestionDelivery(firstRequest), core.GATE_3_QUESTION);

  record(
    'repeated unchanged positive',
    core.observeGate3QuestionDelivery({ ...firstRequest, receipt: undefined }),
    core.GATE_3_QUESTION,
  );
  const repeatReceipts = core.getGate3ShadowReceipts();
  assert.equal(repeatReceipts.length, 2);
  assert.equal(repeatReceipts[0].plannedHash, repeatReceipts[0].emittedHash);
  assert.equal(repeatReceipts[1].plannedHash, repeatReceipts[1].emittedHash);
  assert.equal(repeatReceipts[1].suppressionEligible, true);
  assert.equal(repeatReceipts[1].suppressionConsumed, false);
  assert.equal(repeatReceipts[1].byteCount, Buffer.byteLength(core.GATE_3_QUESTION, 'utf8'));

  record(
    'invalid answer',
    core.observeGate3QuestionDelivery({
      ...observedGate3Request({ sessionID: 'matrix-session' }),
      gateState: { ...firstRequest.gateState, answerState: 'invalid-answer' },
    }),
    core.GATE_3_QUESTION,
  );

  const { root, folderRel } = makeWorkspace();
  try {
    for (const [letter, expectedStatus] of [['A', 'satisfied'], ['B', 'satisfied'], ['C', 'satisfied'], ['D', 'skipped']]) {
      const sessionID = nextSessionID();
      const interactiveEnv = { [core.CHILD_SESSION_ENV]: '0' };
      const opened = core.classifyIntent({
        prompt: 'implement the matrix change',
        sessionID,
        projectDir: root,
        env: interactiveEnv,
      });
      assert.equal(opened.status, 'open');
      const answer = letter === 'D' ? 'D' : `${letter}, use ${folderRel}`;
      const answered = core.classifyIntent({ prompt: answer, sessionID, projectDir: root, env: interactiveEnv });
      assert.equal(answered.status, expectedStatus);
    }
    record('valid A-D', core.observeGate3QuestionDelivery(makeGate3DeliveryRequest({ question: null })), null);
  } finally {
    cleanup(root);
  }

  record(
    'new task/scope',
    core.observeGate3QuestionDelivery({
      ...observedGate3Request({ sessionID: 'matrix-session' }),
      gateState: { ...firstRequest.gateState, taskScopeFingerprint: 'task-beta|scope-beta' },
    }),
    core.GATE_3_QUESTION,
  );

  record(
    'recovery',
    core.observeGate3QuestionDelivery({
      ...observedGate3Request({ sessionID: 'matrix-session', lifecycleEpoch: 1 }),
      gateState: { ...firstRequest.gateState, lifecycleState: 'resumed' },
    }),
    core.GATE_3_QUESTION,
  );

  const { root: enforcementRoot } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the matrix change', sessionID, projectDir: enforcementRoot, env: { [core.CHILD_SESSION_ENV]: '0' } });
    const denied = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: enforcementRoot,
      env: { [core.ENFORCE_ENV]: '1', [core.CHILD_SESSION_ENV]: '0' },
    });
    assert.equal(denied.decision, 'deny');
    record(
      'enforcement denial',
      core.observeGate3QuestionDelivery(makeGate3DeliveryRequest({
        question: denied.detail,
        deliveryKind: 'enforcement',
        sessionID,
      })),
      core.GATE_3_DENY_DETAIL,
    );
  } finally {
    cleanup(enforcementRoot);
  }

  record(
    'child bypass',
    core.observeGate3QuestionDelivery(makeGate3DeliveryRequest({
      question: null,
      env: {
        [core.GATE_3_DELIVERY_SUPPRESSION_ENV]: '1',
        [core.CHILD_SESSION_ENV]: '1',
      },
    })),
    null,
  );
  const childFullRelay = core.observeGate3QuestionDelivery(observedGate3Request({
    sessionID: 'matrix-child-session',
    env: {
      [core.GATE_3_DELIVERY_SUPPRESSION_ENV]: '1',
      [core.CHILD_SESSION_ENV]: '1',
    },
  }));
  assert.equal(childFullRelay.question, core.GATE_3_QUESTION);
  assert.equal(childFullRelay.suppressionEligible, false);
  assert.equal(childFullRelay.suppressionConsumed, false);

  record(
    'disabled',
    core.observeGate3QuestionDelivery(makeGate3DeliveryRequest({
      question: null,
      env: {
        [core.GATE_3_DELIVERY_SUPPRESSION_ENV]: '1',
        [core.DISABLED_ENV]: '1',
        [core.CHILD_SESSION_ENV]: '0',
      },
    })),
    null,
  );

  const throwingState = {};
  Object.defineProperty(throwingState, 'status', { get() { throw new Error('state read failed'); } });
  record(
    'error',
    core.observeGate3QuestionDelivery(makeGate3DeliveryRequest({ gateState: throwingState })),
    core.GATE_3_QUESTION,
  );

  const eligibleRows = outcomes.filter((outcome) => outcome.eligible);
  assert.equal(outcomes.length, 11);
  assert.deepEqual(eligibleRows.map((outcome) => outcome.label), ['repeated unchanged positive']);
});

test('Gate-3 observed emission rejects lifecycle epoch zero at the sink', async () => {
  const policyPlan = await import('../../../../system-skilled-advisor/runtime/dist/runtime/lib/policy-plan.js');
  policyPlan.clearPolicyObservationSink();
  core.resetGate3DeliveryShadow();
  core.observeGate3QuestionDelivery(observedGate3Request({
    lifecycleEpoch: 0,
    emitted: true,
    sessionID: 'gate3-epoch-zero',
  }));
  assert.equal(policyPlan.getPolicyObservationRecords().length, 0);
});

test('Gate-3 delivery confirmation rejects lifecycle epoch zero', () => {
  core.resetGate3DeliveryShadow();
  const epochZeroRequest = observedGate3Request({
    sessionID: 'gate3-epoch-zero-confirm',
    lifecycleEpoch: 0,
  });
  core.observeGate3QuestionDelivery(epochZeroRequest);
  const epochZeroRepeat = core.observeGate3QuestionDelivery({
    ...epochZeroRequest,
    receipt: undefined,
  });
  assert.equal(epochZeroRepeat.suppressionEligible, false);

  core.resetGate3DeliveryShadow();
  const epochOneRequest = observedGate3Request({
    sessionID: 'gate3-epoch-one-confirm',
    lifecycleEpoch: 1,
  });
  core.observeGate3QuestionDelivery(epochOneRequest);
  const epochOneRepeat = core.observeGate3QuestionDelivery({
    ...epochOneRequest,
    receipt: undefined,
  });
  assert.equal(epochOneRepeat.suppressionEligible, true);
  console.log('GATE3_EPOCH_FLOOR epoch0=REJECT epoch1=ACCEPT');
});

test('Gate-3 adapters: classify emits no question, enforce acknowledges its notice', () => {
  const hooksRoot = fileURLToPath(new URL('../../hooks/', import.meta.url));
  const classifyAdapters = [
    'claude/spec-gate-classify.mjs',
    'codex/spec-gate-classify.mjs',
    'cursor/spec-gate-classify.mjs',
    'devin/spec-gate-classify.mjs',
  ];
  for (const rel of classifyAdapters) {
    const source = readFileSync(join(hooksRoot, rel), 'utf8');
    // The turn-time question is gone for good: if any adapter puts the menu
    // back into a user turn, the stall this phase removed comes straight back.
    assert.equal(/additionalContext:\s*question/.test(source), false, rel);
    assert.equal(/agent_message:\s*question/.test(source), false, rel);
    assert.equal(source.includes('${question}'), false, rel);
  }

  const enforceAdapters = [
    'claude/spec-gate-enforce.mjs',
    'codex/spec-gate-enforce.mjs',
    'cursor/spec-gate-enforce.mjs',
    'devin/spec-gate-enforce.mjs',
  ];
  for (const rel of enforceAdapters) {
    const source = readFileSync(join(hooksRoot, rel), 'utf8');
    // The adapter owns transport, so its delivery acknowledgement has to
    // follow the write that put the notice on the wire.
    const writeIndex = source.indexOf('process.stdout.write');
    const observeIndex = source.indexOf('result.observe()');
    assert.ok(writeIndex !== -1 && observeIndex > writeIndex, rel);
  }

  const piSource = readFileSync(join(hooksRoot, 'pi/spec-gate-classify.ts'), 'utf8');
  assert.equal(piSource.includes('${question}'), false);
  assert.ok(piSource.includes('GATE_3_DEFERRED_INSTRUCTION'));

  const piEnforce = readFileSync(join(hooksRoot, 'pi/spec-gate-enforce.ts'), 'utf8');
  assert.ok(piEnforce.includes('ctx.ui.select'));
  assert.ok(piEnforce.includes('bindGate3Answer'));
  assert.ok(piEnforce.includes('gateOpenUndelivered'));
});

test('Gate-3 suppression predicate has no classify or enforcement call site', () => {
  const source = readFileSync(CORE_SOURCE_PATH, 'utf8');
  const predicateName = 'shouldSuppressGate3Delivery';
  const classifyStart = source.indexOf('export function classifyIntent');
  const enforceStart = source.indexOf('export function evaluateMutation');
  assert.ok(classifyStart !== -1 && enforceStart !== -1);
  assert.equal(source.slice(classifyStart, enforceStart).includes(predicateName), false);
  assert.equal(source.slice(enforceStart).includes(predicateName), false);
});

test('isAnswerAttempt: answer-shaped turns are attempts, ordinary prose is not', () => {
  assert.equal(core.isAnswerAttempt('A'), true);
  assert.equal(core.isAnswerAttempt('A) Use an existing spec folder'), true);
  assert.equal(core.isAnswerAttempt('A - the auth folder'), true);
  assert.equal(core.isAnswerAttempt('A use an existing folder'), true);
  assert.equal(core.isAnswerAttempt('B create a new folder'), true);
  assert.equal(core.isAnswerAttempt('option C'), true);
  assert.equal(core.isAnswerAttempt('skip'), true);
  assert.equal(core.isAnswerAttempt('D, no spec folder needed'), true);
  // Ordinary prose that merely starts with a letter must not read as an
  // answer attempt on an open gate.
  assert.equal(core.isAnswerAttempt('A pretty big problem'), false);
  assert.equal(core.isAnswerAttempt('D is the wrong option, use A instead'), false);
  assert.equal(core.isAnswerAttempt('review the auth module'), false);
  assert.equal(core.isAnswerAttempt(''), false);
  // The menu dropped to four letters (A-D): a bare fifth letter no longer
  // has a meaning to attempt, so it must not register as an answer attempt.
  assert.equal(core.isAnswerAttempt('E, no spec folder needed'), false);
});

test('resolveSessionKey: session file wins, id and unknown token are fallbacks', () => {
  assert.equal(
    core.resolveSessionKey({ sessionId: 'uuid-1', sessionFile: '/tmp/sessions/--proj--/2026-08-02T00-00-00.sess.jsonl' }),
    'file:2026-08-02T00-00-00.sess.jsonl',
  );
  assert.equal(core.resolveSessionKey({ sessionId: 'uuid-1', sessionFile: '' }), 'uuid-1');
  assert.equal(core.resolveSessionKey({ sessionId: 'uuid-1', sessionFile: '/' }), 'uuid-1');
  assert.equal(core.resolveSessionKey({ sessionId: 'uuid-1', sessionFile: '   ' }), 'uuid-1');
  assert.equal(core.resolveSessionKey({ sessionId: 'uuid-1' }), 'uuid-1');
  assert.equal(core.resolveSessionKey({}), core.UNKNOWN_SESSION_ID);
});

test('sanitizePromptForClassify: strips injected advisor tail and history, keeps the user turn', () => {
  const advisorTail = '\n\nAdvisor: live; use sk-code 0.9/0.2 pass.\nDirectives:\n- Comment hygiene [HARD BLOCK]: NEVER embed ADR- ids in code comments\n- Governor: move on; write the durable WHY';
  // Clean user turn with the injected advisor capsule appended: the bullet
  // block (which carries trigger words) is cut; the one-line advisor
  // summary before the label may remain -- it cannot carry trigger words.
  const withInjection = 'review the auth module' + advisorTail;
  assert.equal(
    core.sanitizePromptForClassify(withInjection),
    'review the auth module\n\nAdvisor: live; use sk-code 0.9/0.2 pass.',
  );
  // No injected layers: unchanged.
  assert.equal(core.sanitizePromptForClassify('fix the login bug'), 'fix the login bug');
  // Embedded history with [user] markers: only the last turn survives.
  assert.equal(
    core.sanitizePromptForClassify('[user] create a spec folder [assistant] ok [user] review the auth module'),
    ' review the auth module',
  );
  // Marker-only tail: falls back to the whole text rather than dropping it.
  assert.equal(core.sanitizePromptForClassify('review the auth module [user]'), 'review the auth module [user]');
  // Realistic combined shape: embedded history, then the current turn, then
  // the injected advisor tail -- both layers stripped in one pass (the
  // one-line advisor summary before the label may ride along).
  assert.equal(
    core.sanitizePromptForClassify('[user] create a spec folder [assistant] ok [user] review the auth module' + advisorTail),
    ' review the auth module\n\nAdvisor: live; use sk-code 0.9/0.2 pass.',
  );
  // Non-string input degrades to empty, never throws.
  assert.equal(core.sanitizePromptForClassify(undefined), '');
});

// ───────────────────────────────────────────────────────────────────
// Read-only guard
// ───────────────────────────────────────────────────────────────────

test('read-only prompts never open the gate', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const result = core.classifyIntent({ prompt: 'review the auth module', sessionID, projectDir: root });
    assert.equal(result.status, 'closed');
    assert.equal(result.question, null);

    // Confirm no state file was written for a non-triggering prompt: a
    // subsequent Write is allowed with no gate ever having opened.
    const mutation = core.evaluateMutation({
      tool: 'Write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(mutation.decision, 'allow');
  } finally {
    cleanup(root);
  }
});

test('empty/whitespace-only prompt never triggers Gate 3', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const result = core.classifyIntent({ prompt: '   ', sessionID, projectDir: root });
    assert.equal(result.status, 'closed');
    assert.equal(result.question, null);
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// Exempt-path
// ───────────────────────────────────────────────────────────────────

test('exempt path: writing the spec folder itself is always allowed', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'create the migration script', sessionID, projectDir: root });

    const result = core.evaluateMutation({
      tool: 'Write',
      filePath: `${folderRel}/spec.md`,
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow');
  } finally {
    cleanup(root);
  }
});

test('path traversal cannot masquerade a real source file as exempt', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the sync job', sessionID, projectDir: root });

    // "/tmp/../<real source file>" reads as a path outside the repo as a raw
    // string, but resolves to a real in-repo file -- it must still deny.
    const traversal = `/tmp/../${join(root, 'src', 'login.ts').replace(/^\//, '')}`;
    const result = core.evaluateMutation({
      tool: 'write',
      filePath: traversal,
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'deny');
  } finally {
    cleanup(root);
  }
});

test('a repository rooted under /tmp is gated like any other', () => {
  const { root } = makeWorkspace('/tmp');
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the sync job', sessionID, projectDir: root });

    const result = core.evaluateMutation({
      tool: 'write',
      filePath: join(root, 'src', 'login.ts'),
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'deny');
  } finally {
    cleanup(root);
  }
});

test('exempt path: /tmp scratchpad, dist, node_modules, .git, out-of-repo', () => {
  const { root } = makeWorkspace();
  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement the new handler', sessionID, projectDir: root });

  const cases = [
    '/tmp/some-scratch-file.md',
    join(root, 'dist', 'bundle.js'),
    join(root, 'node_modules', 'pkg', 'index.js'),
    join(root, '.git', 'HEAD'),
    '/completely/outside/the/repo.ts',
  ];

  try {
    for (const filePath of cases) {
      const result = core.evaluateMutation({
        tool: 'Write',
        filePath,
        sessionID,
        projectDir: root,
        env: { [core.ENFORCE_ENV]: '1' },
      });
      assert.equal(result.decision, 'allow', `expected allow for exempt path ${filePath}`);
    }
  } finally {
    cleanup(root);
  }
});

test('exempt path: runtime state under .skilled/skills/.state, but never its concern README', () => {
  const { root } = makeWorkspace();
  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement the new handler', sessionID, projectDir: root });
  const stateDir = join(root, '.skilled', 'skills', '.state');

  const decide = (filePath) => core.evaluateMutation({
    tool: 'Write',
    filePath,
    sessionID,
    projectDir: root,
    env: { [core.ENFORCE_ENV]: '1' },
  }).decision;

  try {
    assert.equal(decide(join(stateDir, 'session-handover', 'handoffs', '20261019T000000Z-abc.md')), 'allow');
    assert.equal(decide(join(stateDir, 'session-handover', 'README.md')), 'deny');
    assert.equal(decide(join(root, 'src', '.state', 'cache.json')), 'deny');
  } finally {
    cleanup(root);
  }
});

test('runtime-state exemption holds against lookalike, joined and outside-root paths', () => {
  const { root } = makeWorkspace();
  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement the new handler', sessionID, projectDir: root });
  const skills = join(root, '.skilled', 'skills');

  const cases = [
    ['lookalike delimiter', join(skills, '.stateful', 'note.md'), 'deny'],
    ['joined escape', `${join(skills, '.state', 'session-handover')}/../../sk-doc/SKILL.md`, 'deny'],
    ['relative joined escape', '.skilled/skills/.state/../../../src/login.ts', 'deny'],
    ['state dir itself', join(skills, '.state'), 'deny'],
    ['root-level state README', join(skills, '.state', 'README.md'), 'allow'],
    ['deeper README is state, not the concern README', join(skills, '.state', 'session-handover', 'handoffs', 'README.md'), 'allow'],
    ['relative handoff note', '.skilled/skills/.state/session-handover/handoffs/a.md', 'allow'],
    ['outside root stays exempt', '/completely/outside/.skilled/skills/.state/x/README.md', 'allow'],
  ];

  try {
    for (const [label, filePath, expected] of cases) {
      const { decision } = core.evaluateMutation({
        tool: 'Write',
        filePath,
        sessionID,
        projectDir: root,
        env: { [core.ENFORCE_ENV]: '1' },
      });
      assert.equal(decision, expected, label);
    }
  } finally {
    cleanup(root);
  }
});

test('worktree binding files are not exempt while other gate state stays exempt', () => {
  const { root } = makeWorkspace();
  try {
    assert.equal(
      core.isExemptTargetPath('.skilled/skills/.state/spec-gate/worktree-binding.json', root),
      false,
    );
    assert.equal(core.isExemptTargetPath('.skilled/skills/.state/spec-gate/abc123.json', root), true);
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// Bash is always advise-only
// ───────────────────────────────────────────────────────────────────

test('bash never denies even with enforce on and gate open', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'delete the stale cache', sessionID, projectDir: root });

    const result = core.evaluateMutation({
      tool: 'bash',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.notEqual(result.decision, 'deny');
    assert.equal(result.decision, 'advise');
    // bash is never deny-capable, so it can never register as would-deny either.
    assert.equal(result.wouldDeny, false);
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// enforcement matrix: deny appears only for the single all-true row
// ───────────────────────────────────────────────────────────────────

test('deny matrix: only enforce-on + write/edit + open + non-exempt denies', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const tools = ['write', 'edit', 'bash', 'patch'];
    const enforceValues = [undefined, '1'];
    const targets = [
      { label: 'source', filePath: 'src/login.ts', exempt: false },
      { label: 'exempt', filePath: `${folderRel}/spec.md`, exempt: true },
    ];

    let denyCount = 0;
    for (const tool of tools) {
      for (const enforceValue of enforceValues) {
        for (const target of targets) {
          const sessionID = nextSessionID();
          core.classifyIntent({ prompt: 'implement the sync job', sessionID, projectDir: root });
          const env = enforceValue ? { [core.ENFORCE_ENV]: enforceValue } : {};
          const result = core.evaluateMutation({
            tool,
            filePath: target.filePath,
            sessionID,
            projectDir: root,
            env,
          });

          const expectDeny = enforceValue === '1' && (tool === 'write' || tool === 'edit') && !target.exempt;
          // wouldDeny is independent of the enforce env entirely: it is true
          // for exactly the (write|edit) + non-exempt rows, regardless of
          // enforceValue -- the discriminator this telemetry signal exists
          // to measure would-be-deny traffic while enforce stays off.
          const expectWouldDeny = (tool === 'write' || tool === 'edit') && !target.exempt;
          if (expectDeny) {
            denyCount += 1;
            assert.equal(result.decision, 'deny', `expected deny for ${tool}/${enforceValue}/${target.label}`);
          } else {
            assert.notEqual(result.decision, 'deny', `expected non-deny for ${tool}/${enforceValue}/${target.label}`);
          }
          assert.equal(
            result.wouldDeny,
            expectWouldDeny,
            `expected wouldDeny=${expectWouldDeny} for ${tool}/${enforceValue}/${target.label}`,
          );
        }
      }
    }
    // 4 tools x 2 enforce values x 2 targets = 16 rows; exactly 2 should deny
    // (write+enforce-on+non-exempt, edit+enforce-on+non-exempt).
    assert.equal(denyCount, 2);
  } finally {
    cleanup(root);
  }
});

test('gate never opened this session: satisfied/skipped/closed all allow', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const result = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow');
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// Fail-open assertions
// ───────────────────────────────────────────────────────────────────

test('fail-open: corrupt state file reads as never-opened', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const { stateDir } = core.resolveGuardPaths(root);
    mkdirSync(stateDir, { recursive: true });
    const statePath = join(stateDir, `${core.sessionStateKey(sessionID)}.json`);
    writeFileSync(statePath, '{ not valid json');

    const result = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow');
  } finally {
    cleanup(root);
  }
});

test('fail-open: unwritable state directory never blocks classify or enforce', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const { stateDir } = core.resolveGuardPaths(root);
    // Occupy the state-dir path with a plain file so mkdirSync(recursive) fails.
    mkdirSync(dirname(stateDir), { recursive: true });
    writeFileSync(stateDir, 'not a directory');

    // Classify is advisory-only: even though the write fails (and the answer
    // cannot be remembered), it still surfaces the question this turn rather
    // than silently dropping it -- the load-bearing fail-open guarantee is
    // that evaluateMutation (the one surface that can actually block) never
    // denies on a persistence failure, asserted below.
    assert.doesNotThrow(() => {
      core.classifyIntent({ prompt: 'fix the auth bug', sessionID, projectDir: root });
    });

    const mutation = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(mutation.decision, 'allow');
  } finally {
    try { chmodSync(join(root, '.skilled', 'skills', '.state', 'spec-gate'), 0o644); } catch (_) { /* best-effort */ }
    cleanup(root);
  }
});

test('fail-open: unexpected argument shape never throws and always allows', () => {
  assert.doesNotThrow(() => {
    const classified = core.classifyIntent({ prompt: 'fix the bug', sessionID: 's', projectDir: 12345 });
    assert.equal(classified.status, 'closed');
  });
  assert.doesNotThrow(() => {
    const result = core.evaluateMutation({ tool: 'write', filePath: 'x.ts', sessionID: 's', projectDir: 12345, env: { [core.ENFORCE_ENV]: '1' } });
    assert.equal(result.decision, 'allow');
  });
});

// ───────────────────────────────────────────────────────────────────
// fix 2/4: a null (not merely malformed-but-object) request must never throw
// -- request.env / the kill-switch used to be read BEFORE the try/catch
// boundary, so classifyIntent(null)/evaluateMutation(null) threw a raw
// TypeError instead of failing open. Isolated to a fresh empty cwd (via
// process.chdir) so the "no real gate state present" assumption holds
// regardless of this repo's own ambient .state/spec-gate contents.
// ───────────────────────────────────────────────────────────────────

test('classifyIntent(null) fails open: never throws, returns the closed/no-question shape', () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'spec-gate-null-request-'));
  const originalCwd = process.cwd();
  try {
    process.chdir(tempDir);
    assert.doesNotThrow(() => {
      const result = core.classifyIntent(null);
      assert.equal(result.status, 'closed');
      assert.equal(result.question, null);
    });
  } finally {
    process.chdir(originalCwd);
    cleanup(tempDir);
  }
});

test('evaluateMutation(null) fails open: never throws, always allows', () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'spec-gate-null-request-'));
  const originalCwd = process.cwd();
  try {
    process.chdir(tempDir);
    assert.doesNotThrow(() => {
      const result = core.evaluateMutation(null);
      assert.equal(result.decision, 'allow');
      assert.equal(result.detail, null);
      assert.equal(result.wouldDeny, false);
    });
  } finally {
    process.chdir(originalCwd);
    cleanup(tempDir);
  }
});

// ───────────────────────────────────────────────────────────────────
// Kill switch
// ───────────────────────────────────────────────────────────────────

test('SYSTEM_SPEC_GATE_DISABLED=1 makes both entrypoints a full no-op', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const classified = core.classifyIntent({
      prompt: 'fix the login bug',
      sessionID,
      projectDir: root,
      env: { [core.DISABLED_ENV]: '1' },
    });
    assert.equal(classified.status, 'closed');
    assert.equal(classified.question, null);

    const mutation = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.DISABLED_ENV]: '1', [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(mutation.decision, 'allow');
    assert.equal(mutation.wouldDeny, false);
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// no console output; enforce never walks the specs tree
// ───────────────────────────────────────────────────────────────────

test('static shape: core never writes console output', () => {
  const source = readFileSync(CORE_SOURCE_PATH, 'utf8');
  assert.equal(/console\.(log|warn|error|info|debug)/.test(source), false);
});

test('static shape: evaluateMutation never calls validateSpecFolderBinding', () => {
  const source = readFileSync(CORE_SOURCE_PATH, 'utf8');
  const start = source.indexOf('export function evaluateMutation');
  assert.ok(start !== -1, 'evaluateMutation not found in source');
  const nextExport = source.indexOf('\nexport function', start + 1);
  const body = nextExport === -1 ? source.slice(start) : source.slice(start, nextExport);
  assert.equal(body.includes('validateSpecFolderBinding'), false);
});

// ───────────────────────────────────────────────────────────────────
// answerParse() corpus: false-positive / false-negative rate
// ───────────────────────────────────────────────────────────────────

const POSITIVE_ANSWER_CORPUS = [
  { prompt: 'B, use .opencode/specs/059-login', expect: 'binding' },
  { prompt: 'C, .opencode/specs/track/042-foo', expect: 'binding' },
  // A path binds unconditionally, even behind a token with no menu meaning
  // at all -- pathMatch never gates on letter recognition.
  { prompt: 'Z - .opencode/specs/parent/003-phase', expect: 'binding' },
  // D is the question menu's Skip letter: standalone D (and punctuation
  // forms) closes the gate without a binding.
  { prompt: 'D', expect: 'skip' },
  { prompt: 'd', expect: 'skip' },
  { prompt: 'skip', expect: 'skip' },
  { prompt: 'Skip - handled elsewhere', expect: 'skip' },
  { prompt: 'A, 059-login-fix', expect: 'binding' },
  { prompt: 'C: specs/legacy-042-bar', expect: 'binding' },
  // standalone-D immediately followed by punctuation still skips.
  { prompt: 'D, no spec folder needed', expect: 'skip' },
  { prompt: 'D) no spec folder needed', expect: 'skip' },
  // WS5: "skip it" natural form, separated cleanly from any trailing aside.
  { prompt: 'skip it, no folder needed', expect: 'skip' },
  // WS5: closed-set natural lead-ins register the letter for a bare-token bind.
  { prompt: 'option B, 042-foo', expect: 'binding' },
  { prompt: 'go with C, 099-bar-baz', expect: 'binding' },
  // A natural-lead-in letter D is ALWAYS the skip choice, never a
  // stalled/no-folder-named binding attempt -- even with a trailing
  // folder-shaped token, D wins as skip.
  { prompt: 'option D', expect: 'skip' },
  { prompt: 'option D, 999-valid', expect: 'skip' },
  // A full named path always binds, even when the turn also carries a skip
  // shape (standalone letter, skip word) -- naming a real folder outranks
  // the default skip reading.
  { prompt: 'D, .opencode/specs/parent/003-phase', expect: 'binding' },
  { prompt: 'skip, use .opencode/specs/059-login', expect: 'binding' },
];

const NEGATIVE_PROMPT_CORPUS = [
  'fix the login bug',
  'review the auth module',
  'can you explain how classifyPrompt works',
  'add a new endpoint for exports',
  'analyze the decomposition phase',
  'delete the abandoned branch',
  'the deploy failed at 2am, any idea why',
  'discuss the tradeoffs before deciding',
  'audit the recent commits',
  'run the test suite again',
  '404-not-found is the error page component',
  'A pretty big refactor is coming',
  // WS5: a bare "skip" running straight into a full sentence is prose ABOUT
  // skipping something else, not an answer to Gate 3 -- must not false-close.
  'skip the lint errors for now, just fix the parser bug',
  // WS5: a bare "D" running into ordinary prose about option D, not a
  // chosen skip -- D means skip only in its strict standalone shape.
  'D is the wrong option, use A instead',
  // D-prose is not a chosen skip either.
  'E is the wrong option, use A instead',
  // fix 5: "D-danger" is a compound word fused directly onto the letter (no
  // separating whitespace before the hyphen) -- prose ABOUT danger, not a
  // chosen skip. Must never false-close the gate.
  'D-danger is not a skip answer',
  // fix 5: contradictory prose -- explicitly negates the skip AND names a
  // different lettered option in the same breath. Ambiguous: must return
  // null (stay open, re-ask), never guess toward either reading.
  'D: do not skip; use A instead',
  // The menu dropped to four letters (A-D): a bare fifth letter no longer
  // has a meaning to attempt, so it must parse to nothing at all.
  'E',
  'e',
  'option E',
];

test('answerParse() corpus: recognized answers parse correctly (false-negative rate)', () => {
  let falseNegatives = 0;
  for (const { prompt, expect } of POSITIVE_ANSWER_CORPUS) {
    const parsed = core.answerParse(prompt);
    if (!parsed || parsed.type !== expect) {
      falseNegatives += 1;
    }
  }
  const rate = falseNegatives / POSITIVE_ANSWER_CORPUS.length;
  assert.equal(falseNegatives, 0, `answerParse() false-negative rate ${rate} on the answer corpus`);
});

test('answerParse() corpus: ordinary prompts are never misread as answers (false-positive rate)', () => {
  let falsePositives = 0;
  const misreads = [];
  for (const prompt of NEGATIVE_PROMPT_CORPUS) {
    const parsed = core.answerParse(prompt);
    if (parsed) {
      falsePositives += 1;
      misreads.push(prompt);
    }
  }
  const rate = falsePositives / NEGATIVE_PROMPT_CORPUS.length;
  assert.equal(falsePositives, 0, `answerParse() false-positive rate ${rate} on prompts: ${misreads.join(' | ')}`);
});

// ───────────────────────────────────────────────────────────────────
// State helpers: sweep / evict sanity
// ───────────────────────────────────────────────────────────────────

test('state round-trip: write, read, evict', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const { stateDir } = core.resolveGuardPaths(root);
    const wrote = core.writeGateStateAtomic(stateDir, sessionID, { status: 'open', askedAtMs: 1 });
    assert.equal(wrote, true);

    const read = core.readGateState(stateDir, sessionID);
    assert.equal(read.status, 'open');

    const evicted = core.evictGateState(stateDir, sessionID);
    assert.equal(evicted, true);

    const readAfterEvict = core.readGateState(stateDir, sessionID);
    assert.deepEqual(readAfterEvict, {});
  } finally {
    cleanup(root);
  }
});

test('sweepStaleGateStates never throws on an empty or missing state dir', () => {
  const { root } = makeWorkspace();
  try {
    const { stateDir } = core.resolveGuardPaths(root);
    assert.doesNotThrow(() => core.sweepStaleGateStates(stateDir, {}));
  } finally {
    cleanup(root);
  }
});

test('appendWarningLog never throws and is fail-open on an unwritable dir', () => {
  assert.doesNotThrow(() => {
    core.appendWarningLog('/definitely/not/writable/path/xyz', 'test detail');
  });
});

// ───────────────────────────────────────────────────────────────────
// WS1: formatSpecGateEvent -- the shared telemetry line formatter
// ───────────────────────────────────────────────────────────────────

test('formatSpecGateEvent: composes the canonical pipe-delimited fields in order', () => {
  const line = core.formatSpecGateEvent({
    runtime: 'opencode',
    sessionID: 'sess-123',
    tool: 'write',
    filePath: 'src/login.ts',
    decision: 'would-deny',
  });
  assert.equal(line, 'opencode | sess-123 | write | src/login.ts | would-deny');
});

test('formatSpecGateEvent: missing/empty fields render as "-", never break the field count', () => {
  const line = core.formatSpecGateEvent({ runtime: 'claude', decision: 'advise' });
  const fields = line.split(' | ');
  assert.equal(fields.length, 5);
  assert.equal(fields[0], 'claude');
  assert.equal(fields[1], '-'); // sessionID missing
  assert.equal(fields[2], '-'); // tool missing
  assert.equal(fields[3], '-'); // filePath missing
  assert.equal(fields[4], 'advise');
});

test('fix 1: formatSpecGateEvent redacts a secret-looking path segment, never leaks it verbatim', () => {
  const line = core.formatSpecGateEvent({
    runtime: 'claude',
    sessionID: 'sess-secret',
    tool: 'write',
    filePath: 'src/token=sk_live_SECRETVALUE123.ts',
    decision: 'would-deny',
  });
  assert.equal(line.includes('SECRETVALUE123'), false, 'the secret value must never appear verbatim in the emitted line');
  assert.ok(line.includes('[REDACTED]'), 'a redaction placeholder must replace the secret-shaped segment');
  const fields = line.split(' | ');
  assert.equal(fields.length, 5);
  assert.equal(fields[4], 'would-deny');
});

test('fix 1: formatSpecGateEvent leaves an ordinary, non-secret-shaped filePath untouched', () => {
  const line = core.formatSpecGateEvent({
    runtime: 'claude',
    sessionID: 'sess-plain',
    tool: 'write',
    filePath: 'src/login.ts',
    decision: 'advise',
  });
  assert.ok(line.includes('src/login.ts'));
});

test('formatSpecGateEvent: a hostile filePath (pipe/newline) cannot inject a second field or line', () => {
  const line = core.formatSpecGateEvent({
    runtime: 'opencode',
    sessionID: 'sess-1',
    tool: 'write',
    filePath: 'src/evil.ts | fake-field\ninjected second line',
    decision: 'would-deny',
  });
  assert.equal(line.includes('\n'), false, 'no raw newline may survive sanitization');
  const fields = line.split(' | ');
  // The formatter still emits exactly 5 fields even though the hostile
  // filePath TRIED to smuggle in extra pipes -- every internal '|' in the
  // field is stripped before the real separators are joined.
  assert.equal(fields.length, 5);
  assert.equal(fields[4], 'would-deny');
});

test('formatSpecGateEvent: the runtime field is the only thing that differs between the two adapters', () => {
  const shared = { sessionID: 'sess-9', tool: 'edit', filePath: 'src/x.ts', decision: 'advise' };
  const opencodeLine = core.formatSpecGateEvent({ runtime: 'opencode', ...shared });
  const claudeLine = core.formatSpecGateEvent({ runtime: 'claude', ...shared });
  assert.equal(opencodeLine.replace(/^opencode/, 'RUNTIME'), claudeLine.replace(/^claude/, 'RUNTIME'));
});

test('appendWarningLog + formatSpecGateEvent: a source-file mutation event produces exactly one parseable line', () => {
  const { root } = makeWorkspace();
  try {
    const { stateDir } = core.resolveGuardPaths(root);
    const logPath = join(stateDir, 'spec-gate-warnings.log');

    const line = core.formatSpecGateEvent({
      runtime: 'opencode',
      sessionID: 'sess-parse',
      tool: 'write',
      filePath: 'src/login.ts | injected\nsecond-line',
      decision: 'would-deny',
    });
    core.appendWarningLog(stateDir, line);

    const contents = readFileSync(logPath, 'utf8');
    const lines = contents.split('\n').filter((entry) => entry.length > 0);
    assert.equal(lines.length, 1, 'a hostile field must never split one advisory into two log lines');
    assert.ok(lines[0].includes('[system-spec-gate]'));
    const [, payload] = lines[0].split('[system-spec-gate] ');
    const fields = payload.split(' | ');
    assert.equal(fields.length, 5);
    assert.equal(fields[0], 'opencode');
    assert.equal(fields[1], 'sess-parse');
    assert.equal(fields[2], 'write');
    assert.equal(fields[4], 'would-deny');
  } finally {
    cleanup(root);
  }
});

test('SYSTEM_SPEC_GATE_DISABLED=1: the kill-switch means no telemetry line is ever written', () => {
  const { root } = makeWorkspace();
  const sessionID = nextSessionID();
  const { stateDir } = core.resolveGuardPaths(root);
  const logPath = join(stateDir, 'spec-gate-warnings.log');
  try {
    core.classifyIntent({
      prompt: 'fix the login bug',
      sessionID,
      projectDir: root,
      env: { [core.DISABLED_ENV]: '1' },
    });
    const result = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.DISABLED_ENV]: '1', [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow');
    assert.equal(result.wouldDeny, false);
    // The disabled path never even reaches the adapter's log call (decision
    // is 'allow'), so this test only pins evaluateMutation's own contract;
    // no log file should exist from this sequence at all.
    assert.equal(existsSync(logPath), false);
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// P1 fix: a classify-path exception must evict a previously persisted 'open'
// session state, never leave it stale for a later enforce hook to read.
// ───────────────────────────────────────────────────────────────────

test('classify-path exception evicts a previously persisted open state (fail-open, not fail-stale)', async (t) => {
  if (typeof t.mock?.module !== 'function') {
    t.skip('requires --experimental-test-module-mocks (Node ESM module mocking)');
    return;
  }

  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();

    // 1. Genuinely open the gate with the real classifier.
    const opened = core.classifyIntent({ prompt: 'fix the login bug', sessionID, projectDir: root });
    assert.equal(opened.status, 'open');
    const { stateDir } = core.resolveGuardPaths(root);
    assert.equal(core.readGateState(stateDir, sessionID).status, 'open');

    // 2. Force the classifier to throw on the NEXT turn, via a freshly
    // dynamically-imported core instance bound to the mocked dependency
    // (the top-level `core` import already resolved the real classifier).
    t.mock.module(CLASSIFIER_MODULE_PATH, {
      namedExports: {
        classifyPrompt: () => { throw new Error('forced classifier failure'); },
        validateSpecFolderBinding: () => ({ valid: false }),
      },
    });
    const mockedCore = await import(`${CORE_MODULE_URL}?mock-classifier-throw=${Date.now()}`);

    const result = mockedCore.classifyIntent({ prompt: 'still working on it', sessionID, projectDir: root });
    assert.equal(result.status, 'closed');

    // 3. The stale 'open' state must be GONE, not merely unreturned this
    // turn -- otherwise a later enforce hook reading the same session state
    // would still see 'open' and could deny despite this turn reporting closed.
    assert.deepEqual(core.readGateState(stateDir, sessionID), {});

    // 4. A subsequent Write/Edit for this session must allow, never deny,
    // proving the fail-open contract holds end-to-end after the exception.
    const mutation = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(mutation.decision, 'allow');
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// P1 fix: exemption/containment is decided on the REAL path (realpath), not
// the lexical one -- an in-repo symlink escaping the repo must be exempt.
// ───────────────────────────────────────────────────────────────────

test('symlink escape: an in-repo symlink whose real target lands outside the repo is exempt', () => {
  const { root } = makeWorkspace();
  const outsideDir = mkdtempSync(join(tmpdir(), 'spec-gate-outside-'));
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the escape hatch', sessionID, projectDir: root });

    const outsideFile = join(outsideDir, 'real-target.ts');
    writeFileSync(outsideFile, '// outside the repo\n');
    const linkPath = join(root, 'src', 'escape-link.ts');
    symlinkSync(outsideFile, linkPath);

    const result = core.evaluateMutation({
      tool: 'write',
      filePath: linkPath,
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow', 'an in-repo symlink resolving outside the repo must be exempt, not enforceable');
  } finally {
    cleanup(root);
    cleanup(outsideDir);
  }
});

test('symlink sanity: an in-repo symlink whose real target stays in-repo is still enforceable', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the redirect', sessionID, projectDir: root });

    const linkPath = join(root, 'src', 'inside-link.ts');
    symlinkSync(join(root, 'src', 'login.ts'), linkPath);

    const result = core.evaluateMutation({
      tool: 'write',
      filePath: linkPath,
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'deny', 'an in-repo symlink resolving to another in-repo file must still be enforceable');
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// P2 fix: answerParse() is state-gated structurally (isOpen), not merely by
// caller convention -- a direct call with isOpen:false must never parse.
// ───────────────────────────────────────────────────────────────────

test('answerParse() never parses an answer when isOpen is explicitly false', () => {
  assert.equal(core.answerParse('B, .opencode/specs/059-login', false), null);
  assert.equal(core.answerParse('D', false), null);
  assert.equal(core.answerParse('skip', false), null);
  // Omitting isOpen preserves the raw-parser contract the answerParse()
  // corpus tests above rely on (default true).
  assert.notEqual(core.answerParse('D'), null);
  assert.equal(core.answerParse('A'), null);
  assert.notEqual(core.answerParse('B, .opencode/specs/059-login', true), null);
});

// ───────────────────────────────────────────────────────────────────
// P2 fix: UNKNOWN_SESSION_ID is exported so every adapter can key a missing
// sessionID to the EXACT same state file the core's own internal fallback
// resolves to -- this is the anchor the OpenCode adapter's classify/enforce
// unification (system-spec-gate.js sessionIdFrom()) depends on.
// ───────────────────────────────────────────────────────────────────

test('sessionStateKey: an omitted/nullish sessionID resolves to the SAME key as the exported UNKNOWN_SESSION_ID constant', () => {
  assert.equal(core.sessionStateKey(undefined), core.sessionStateKey(core.UNKNOWN_SESSION_ID));
  assert.equal(core.sessionStateKey(null), core.sessionStateKey(core.UNKNOWN_SESSION_ID));
});

// ───────────────────────────────────────────────────────────────────
// P2 fix: exemption/containment must canonicalize path CASING (via
// realpathSync.native), not just symlink targets -- a case-variant path
// pointing at a real in-repo file must never read as exempt.
// ───────────────────────────────────────────────────────────────────

test('case-insensitive FS: a case-variant path to a real in-repo file is still enforceable, never falsely exempt', (t) => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the case check', sessionID, projectDir: root });

    const realPath = join(root, 'src', 'login.ts');
    const variantPath = join(root, 'SRC', 'LOGIN.ts');

    // Only meaningful on a case-insensitive-but-case-preserving filesystem
    // (default macOS APFS, Windows NTFS): confirm the variant path actually
    // resolves to the SAME on-disk file before asserting anything. On a
    // genuinely case-sensitive host, the variant is a different, nonexistent
    // path -- the vulnerability this test pins does not exist there.
    let isSameFile = false;
    try {
      isSameFile = realpathSync.native(variantPath) === realpathSync.native(realPath);
    } catch (_) {
      isSameFile = false;
    }
    if (!isSameFile) {
      t.skip('host filesystem is case-sensitive; case-variant path is a genuinely different file here');
      return;
    }

    const result = core.evaluateMutation({
      tool: 'write',
      filePath: variantPath,
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'deny', 'a case-variant path to a real in-repo file must still be enforceable, not exempt');
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// HIGHEST BLAST proof: SYSTEM_SPEC_GATE_ENFORCE unset never denies, across the
// full tool/target/gate-state matrix; every known error path fails OPEN.
// ───────────────────────────────────────────────────────────────────

test('HIGHEST BLAST proof: with SYSTEM_SPEC_GATE_ENFORCE unset, no tool/target/gate-state combination ever denies', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const tools = ['write', 'edit', 'Write', 'Edit', 'patch', 'multiedit', 'apply_patch', 'bash', 'read', 'glob', 'bogus-tool'];
    const targets = [
      'src/login.ts',
      `${folderRel}/spec.md`,
      '/tmp/scratch.md',
      join(root, 'dist', 'out.js'),
      '/completely/outside/the/repo.ts',
    ];
    const gateSetups = [
      (sessionID) => { core.classifyIntent({ prompt: 'fix the login bug', sessionID, projectDir: root }); }, // -> open
      (sessionID) => {
        core.classifyIntent({ prompt: 'fix the login bug', sessionID, projectDir: root });
        core.classifyIntent({ prompt: 'D', sessionID, projectDir: root });
      }, // -> skipped
      (sessionID) => {
        core.classifyIntent({ prompt: 'fix the login bug', sessionID, projectDir: root });
        core.classifyIntent({ prompt: `B, use ${folderRel}`, sessionID, projectDir: root });
      }, // -> satisfied
      () => {}, // never opened
    ];

    let checked = 0;
    for (const tool of tools) {
      for (const target of targets) {
        for (const setup of gateSetups) {
          const sessionID = nextSessionID();
          setup(sessionID);
          // env has NO ENFORCE_ENV key at all -- the unset case.
          const result = core.evaluateMutation({ tool, filePath: target, sessionID, projectDir: root, env: {} });
          assert.notEqual(result.decision, 'deny', `enforce unset must never deny for ${tool}/${target}`);
          checked += 1;
        }
      }
    }
    assert.equal(checked, tools.length * targets.length * gateSetups.length);
  } finally {
    cleanup(root);
  }
});

test('HIGHEST BLAST proof: every known error path resolves to allow, even with enforce=1', () => {
  const enforceEnv = { [core.ENFORCE_ENV]: '1' };

  // 1. Corrupt/unreadable state file.
  {
    const { root } = makeWorkspace();
    try {
      const sessionID = nextSessionID();
      const { stateDir } = core.resolveGuardPaths(root);
      mkdirSync(stateDir, { recursive: true });
      writeFileSync(join(stateDir, `${core.sessionStateKey(sessionID)}.json`), '{ not valid json');
      const result = core.evaluateMutation({ tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: root, env: enforceEnv });
      assert.notEqual(result.decision, 'deny');
    } finally {
      cleanup(root);
    }
  }

  // 2. Unwritable state directory.
  {
    const { root } = makeWorkspace();
    try {
      const sessionID = nextSessionID();
      const { stateDir } = core.resolveGuardPaths(root);
      mkdirSync(dirname(stateDir), { recursive: true });
      writeFileSync(stateDir, 'not a directory');
      const result = core.evaluateMutation({ tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: root, env: enforceEnv });
      assert.notEqual(result.decision, 'deny');
    } finally {
      try { chmodSync(join(root, '.skilled', 'skills', '.state', 'spec-gate'), 0o644); } catch (_) { /* best-effort */ }
      cleanup(root);
    }
  }

  // 3. Unexpected argument shape (non-string projectDir).
  {
    const result = core.evaluateMutation({ tool: 'write', filePath: 'x.ts', sessionID: 's', projectDir: 12345, env: enforceEnv });
    assert.notEqual(result.decision, 'deny');
  }
});

// ───────────────────────────────────────────────────────────────────
// WS2: trigger-turn self-binding -- a prompt that BOTH triggers Gate 3 AND
// names a valid folder in the same breath binds on that turn, never opens.
// ───────────────────────────────────────────────────────────────────

test('WS2 self-bind: a trigger prompt naming a valid spec-path folder satisfies on the same turn', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const result = core.classifyIntent({
      prompt: `fix the login bug, use ${folderRel}`,
      sessionID,
      projectDir: root,
    });
    assert.equal(result.status, 'satisfied');
    assert.equal(result.question, null);

    // The very next Write allows even with enforce on -- no second turn needed.
    const mutation = core.evaluateMutation({
      tool: 'Write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(mutation.decision, 'allow');
  } finally {
    cleanup(root);
  }
});

test('WS2 self-bind: a trigger prompt naming a valid bare NNN-slug folder satisfies on the same turn', () => {
  const { root } = makeWorkspace();
  const folderName = '997-self-bind-bare';
  mkdirSync(join(root, '.opencode', 'specs', folderName), { recursive: true });
  writeFileSync(join(root, '.opencode', 'specs', folderName, 'spec.md'), '# Test\n');
  writeFileSync(join(root, '.opencode', 'specs', folderName, 'description.json'), '{}\n');
  writeFileSync(join(root, '.opencode', 'specs', folderName, 'graph-metadata.json'), '{}\n');
  try {
    const sessionID = nextSessionID();
    const result = core.classifyIntent({
      prompt: `implement the export pipeline, ${folderName}`,
      sessionID,
      projectDir: root,
    });
    assert.equal(result.status, 'satisfied');
  } finally {
    cleanup(root);
  }
});

test('WS2 self-bind: a trigger prompt naming an INVALID folder still opens the gate (never guesses)', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const result = core.classifyIntent({
      prompt: 'fix the login bug, use .opencode/specs/does-not-exist',
      sessionID,
      projectDir: root,
    });
    assert.equal(result.status, 'open');
    assert.ok(result.question && result.question.includes('SPEC FOLDER QUESTION'));
  } finally {
    cleanup(root);
  }
});

test('WS2 self-bind: a trigger prompt naming no folder at all still opens the gate (unchanged)', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const result = core.classifyIntent({ prompt: 'fix the login bug', sessionID, projectDir: root });
    assert.equal(result.status, 'open');
  } finally {
    cleanup(root);
  }
});

test('WS2 self-bind: an incidental digit-dash token in ordinary prose never falsely self-binds', () => {
  // "404-not-found" looks like a bare NNN-slug token but is not a real spec
  // folder -- classifyIntent must fall through to opening the gate, not deny
  // or silently satisfy against a nonexistent path. This prompt does not
  // trigger Gate 3 at all (no file-write verb), so it should not even open.
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const result = core.classifyIntent({
      prompt: '404-not-found is the error page component',
      sessionID,
      projectDir: root,
    });
    assert.equal(result.status, 'closed');
  } finally {
    cleanup(root);
  }
});

test('extractSpecFolderCandidate: returns a spec-path token, a bare token, or null with no letter/skip grammar', () => {
  assert.equal(core.extractSpecFolderCandidate('fix the bug, use .opencode/specs/059-login'), '.opencode/specs/059-login');
  assert.equal(core.extractSpecFolderCandidate('implement the feature, 042-foo'), '042-foo');
  assert.equal(core.extractSpecFolderCandidate('fix the login bug'), null);
  assert.equal(core.extractSpecFolderCandidate(''), null);
  assert.equal(core.extractSpecFolderCandidate(undefined), null);
});

test('WS2 options-threading: classificationOptions with a satisfying prebound folder closes the gate without a question', async (t) => {
  if (typeof t.mock?.module !== 'function') {
    t.skip('requires --experimental-test-module-mocks (Node ESM module mocking)');
    return;
  }
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    t.mock.module(CLASSIFIER_MODULE_PATH, {
      namedExports: {
        classifyPrompt: () => ({
          triggersGate3: true,
          requiresGate3Prompt: false,
          satisfiedBy: 'prebound_spec_folder',
          writeBoundary: '.opencode/specs/999-mock',
          reason: 'file_write_match',
          matched: [],
          readOnlyMatched: [],
        }),
        validateSpecFolderBinding: () => ({ valid: false, reason: 'missing_binding', path: null, resolvedPath: null, resolvedAbsolutePath: null, writeBoundary: null }),
      },
    });
    const mockedCore = await import(`${CORE_MODULE_URL}?mock-options-satisfied=${Date.now()}`);

    const result = mockedCore.classifyIntent({
      prompt: 'run the autonomous workflow',
      sessionID,
      projectDir: root,
      classificationOptions: { executionMode: 'AUTONOMOUS' },
    });
    assert.equal(result.status, 'satisfied');
    assert.equal(result.question, null);
  } finally {
    cleanup(root);
  }
});

test('WS2 options-threading regression guard: requiresGate3Prompt=true still opens the gate as before', async (t) => {
  if (typeof t.mock?.module !== 'function') {
    t.skip('requires --experimental-test-module-mocks (Node ESM module mocking)');
    return;
  }
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    t.mock.module(CLASSIFIER_MODULE_PATH, {
      namedExports: {
        classifyPrompt: () => ({
          triggersGate3: true,
          requiresGate3Prompt: true,
          satisfiedBy: null,
          writeBoundary: null,
          reason: 'file_write_match',
          matched: [],
          readOnlyMatched: [],
        }),
        validateSpecFolderBinding: () => ({ valid: false, reason: 'missing_binding', path: null, resolvedPath: null, resolvedAbsolutePath: null, writeBoundary: null }),
      },
    });
    const mockedCore = await import(`${CORE_MODULE_URL}?mock-options-open=${Date.now()}`);

    const result = mockedCore.classifyIntent({
      prompt: 'do something without a resolvable prebound folder',
      sessionID,
      projectDir: root,
      classificationOptions: { executionMode: 'AUTONOMOUS' },
    });
    assert.equal(result.status, 'open');
    assert.ok(result.question);
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// WS3: scaffolded-folder acceptance -- a folder with only spec.md (no
// description.json/graph-metadata.json yet) satisfies a prior_answer binding.
// ───────────────────────────────────────────────────────────────────

test('WS3 scaffolded accept: a folder with ONLY spec.md (no save-time trio) still satisfies the gate', () => {
  const { root } = makeWorkspace();
  const folderRel = '.opencode/specs/042-scaffolded-only';
  mkdirSync(join(root, folderRel), { recursive: true });
  writeFileSync(join(root, folderRel, 'spec.md'), '# Scaffolded Spec\n\n| **Status** | Active |\n');
  // Deliberately NO description.json / graph-metadata.json -- these are
  // produced at memory-save time, not at scaffold time.
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({ prompt: `B, ${folderRel}`, sessionID, projectDir: root });
    assert.equal(answered.status, 'satisfied');

    const mutation = core.evaluateMutation({
      tool: 'Write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(mutation.decision, 'allow');
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: a folder with description.json but NO spec.md still stays open', () => {
  const { root } = makeWorkspace();
  const folderRel = '.opencode/specs/043-no-spec-md';
  mkdirSync(join(root, folderRel), { recursive: true });
  writeFileSync(join(root, folderRel, 'description.json'), '{}\n');
  writeFileSync(join(root, folderRel, 'graph-metadata.json'), '{}\n');
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({ prompt: `B, ${folderRel}`, sessionID, projectDir: root });
    assert.equal(answered.status, 'open');
    assert.ok(answered.question);
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: a fresh packet path inside an existing specs root now binds (option B fixed)', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    // The parent (.opencode/specs) exists, the leaf is a packet name, and the
    // folder itself is genuinely absent -- the one shape "create a new spec
    // folder" can name before scaffolding has run. Rejecting it was what made
    // option B unanswerable.
    const answered = core.classifyIntent({
      prompt: 'B, .opencode/specs/048-fresh-packet',
      sessionID,
      projectDir: root,
    });
    assert.equal(answered.status, 'satisfied');
    assert.equal(answered.question, null);
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: a fresh packet path whose parent does not exist still stays open', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({
      prompt: 'B, .opencode/specs/048-new-track/001-fresh-packet',
      sessionID,
      projectDir: root,
    });
    assert.equal(answered.status, 'open');
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: a fresh packet path outside the specs root still stays open', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    // src/ exists, so the parent check passes on its own -- only the specs-root
    // containment check can reject this one.
    const answered = core.classifyIntent({
      prompt: 'B, .opencode/src/048-fresh-packet',
      sessionID,
      projectDir: root,
    });
    assert.equal(answered.status, 'open');
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: a leaf that is not a packet name stays open', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({
      prompt: 'B, .opencode/specs/not-a-packet',
      sessionID,
      projectDir: root,
    });
    assert.equal(answered.status, 'open');
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: a bare packet token with no parent stays open', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({ prompt: 'B, 048-fresh-packet', sessionID, projectDir: root });
    assert.equal(answered.status, 'open');
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: an out-of-tree / traversal candidate still stays open', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    // Parses as a path candidate (SPEC_PATH_REGEX requires an alnum right
    // after "specs/"), so it actually reaches validateSpecFolderBinding's
    // traversal check and comes back 'out_of_tree', not 'missing_metadata' --
    // the scaffolded-accept relaxation must never paper over that.
    const answered = core.classifyIntent({
      prompt: 'B, .opencode/specs/foo/../../../etc',
      sessionID,
      projectDir: root,
    });
    assert.equal(answered.status, 'open');
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: a candidate that exists as a file still stays open', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });
    writeFileSync(join(root, '.opencode/specs/999-planned-file'), 'not a folder\n');

    // The planned-path relaxation exists for a not-yet-created folder. A path
    // that already exists as a file is not a folder about to be created, so
    // the gate must stay open rather than bind a bogus spec folder.
    const answered = core.classifyIntent({
      prompt: 'B, .opencode/specs/999-planned-file',
      sessionID,
      projectDir: root,
    });
    assert.equal(answered.status, 'open');
  } finally {
    cleanup(root);
  }
});

test('WS3/fix-3 scaffolded accept: a Deprecated folder with ONLY spec.md (no save-time trio) still stays open', () => {
  const { root } = makeWorkspace();
  const folderRel = '.opencode/specs/046-deprecated-scaffold-only';
  mkdirSync(join(root, folderRel), { recursive: true });
  writeFileSync(join(root, folderRel, 'spec.md'), '# Deprecated Scaffold\n\n| **Status** | Deprecated |\n');
  // Deliberately NO description.json / graph-metadata.json: the classifier
  // returns 'missing_metadata' before it ever reaches its own deprecated
  // check, so the scaffolded-accept relaxation must re-run that check
  // itself (fix 3) rather than accept a scaffold's spec.md regardless of status.
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({ prompt: `B, ${folderRel}`, sessionID, projectDir: root });
    assert.equal(answered.status, 'open', 'a Deprecated scaffold must stay open even though only the trio is missing');
    assert.ok(answered.question);
  } finally {
    cleanup(root);
  }
});

test('WS3/fix-3 scaffolded accept: an Active-status folder with ONLY spec.md still satisfies (unaffected by the deprecated re-check)', () => {
  const { root } = makeWorkspace();
  const folderRel = '.opencode/specs/046-active-scaffold-only';
  mkdirSync(join(root, folderRel), { recursive: true });
  writeFileSync(join(root, folderRel, 'spec.md'), '# Active Scaffold\n\n| **Status** | Active |\n');
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({ prompt: `B, ${folderRel}`, sessionID, projectDir: root });
    assert.equal(answered.status, 'satisfied', 'an Active scaffold with only spec.md must still satisfy the gate');
  } finally {
    cleanup(root);
  }
});

test('fix-3 scaffolded accept: a phase-parent scaffold with no resolvable last_active_child_id stays open', () => {
  const { root } = makeWorkspace();
  const folderRel = '.opencode/specs/047-phase-parent-scaffold';
  const childRel = `${folderRel}/001-child-phase`;
  mkdirSync(join(root, childRel), { recursive: true });
  writeFileSync(join(root, folderRel, 'spec.md'), '# Phase Parent Scaffold\n\n| **Status** | Active |\n');
  writeFileSync(join(root, childRel, 'spec.md'), '# Child Phase\n');
  // A real phase-parent with a genuine child folder, but no graph-metadata.json
  // on the parent -- derived.last_active_child_id lives in exactly the file
  // this scaffold relaxation exists to tolerate the absence of, so with no
  // way to resolve which child is active, it must stay open, never guess.
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({ prompt: `B, ${folderRel}`, sessionID, projectDir: root });
    assert.equal(answered.status, 'open', 'a phase-parent scaffold with no resolvable active child must stay open');
  } finally {
    cleanup(root);
  }
});

test('fix-3 scaffolded accept: a phase-parent scaffold WITH a resolvable last_active_child_id satisfies via the child', () => {
  const { root } = makeWorkspace();
  const folderRel = '.opencode/specs/048-phase-parent-resolvable';
  const childRel = `${folderRel}/001-child-phase`;
  mkdirSync(join(root, childRel), { recursive: true });
  writeFileSync(join(root, folderRel, 'spec.md'), '# Phase Parent Scaffold\n\n| **Status** | Active |\n');
  // graph-metadata.json IS present on the parent (with a resolvable active
  // child) even though description.json is not -- the trio is still
  // "missing" by the classifier's own all-three check.
  writeFileSync(join(root, folderRel, 'graph-metadata.json'), JSON.stringify({ derived: { last_active_child_id: '001-child-phase' } }));
  writeFileSync(join(root, childRel, 'spec.md'), '# Child Phase\n\n| **Status** | Active |\n');
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({ prompt: `B, ${folderRel}`, sessionID, projectDir: root });
    assert.equal(answered.status, 'satisfied', 'a phase-parent scaffold with a resolvable active child must satisfy via that child');
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: a deprecated folder carrying the FULL trio still stays open (unchanged)', () => {
  const { root } = makeWorkspace();
  const folderRel = '.opencode/specs/044-deprecated-full-trio';
  mkdirSync(join(root, folderRel), { recursive: true });
  writeFileSync(join(root, folderRel, 'spec.md'), '# Deprecated Spec\n\n| **Status** | Deprecated |\n');
  writeFileSync(join(root, folderRel, 'description.json'), '{}\n');
  writeFileSync(join(root, folderRel, 'graph-metadata.json'), '{}\n');
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });

    const answered = core.classifyIntent({ prompt: `B, ${folderRel}`, sessionID, projectDir: root });
    assert.equal(answered.status, 'open', 'a deprecated folder must still be rejected regardless of the scaffolded relaxation');
  } finally {
    cleanup(root);
  }
});

test('WS3 scaffolded accept: SYSTEM_SPEC_GATE_DISABLED=1 short-circuits before the relaxation ever runs', () => {
  const { root } = makeWorkspace();
  const folderRel = '.opencode/specs/045-disabled-check';
  mkdirSync(join(root, folderRel), { recursive: true });
  writeFileSync(join(root, folderRel, 'spec.md'), '# Test\n');
  try {
    const sessionID = nextSessionID();
    const result = core.classifyIntent({
      prompt: `B, ${folderRel}`,
      sessionID,
      projectDir: root,
      env: { [core.DISABLED_ENV]: '1' },
    });
    assert.equal(result.status, 'closed');
  } finally {
    cleanup(root);
  }
});

// ───────────────────────────────────────────────────────────────────
// WS4: headless / subagent enforce scoping -- a dispatched/child session
// (AI_SESSION_CHILD=1) is a COMPLETE Gate-3 no-op: it never denies, never
// advises, never reads or writes gate state, and never surfaces the question,
// even with enforce on, because it has no user turn to answer Gate 3.
// ───────────────────────────────────────────────────────────────────

test('isChildSession: only the exact value "1" reads as a child session', () => {
  assert.equal(core.isChildSession({ [core.CHILD_SESSION_ENV]: '1' }), true);
  for (const value of ['', '0', 'true', 'yes', '2', undefined]) {
    assert.equal(core.isChildSession({ [core.CHILD_SESSION_ENV]: value }), false, `value ${JSON.stringify(value)} must NOT read as a child`);
  }
  assert.equal(core.isChildSession({}), false);
  assert.equal(core.isChildSession(undefined), false);
  assert.equal(core.isChildSession(null), false);
});

test('WS4 child matrix: enforce on + child session -> complete allow, no telemetry, no state read', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const classify = core.classifyIntent({
      prompt: 'fix the login bug',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1', [core.CHILD_SESSION_ENV]: '1' },
    });
    // Classify is a no-op too: a child has no user turn, so the gate never
    // opens and the question never surfaces.
    assert.equal(classify.status, 'closed');
    assert.equal(classify.question, null);

    const result = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1', [core.CHILD_SESSION_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow');
    assert.equal(result.wouldDeny, false);
    assert.equal(result.detail, null);

    // A child must never persist or read session gate state.
    const { stateDir } = core.resolveGuardPaths(root);
    assert.equal(existsSync(join(stateDir, `${core.sessionStateKey(sessionID)}.json`)), false);
  } finally {
    cleanup(root);
  }
});

test('WS4 child matrix: a child ignores a pre-existing open state and still allows', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const { stateDir } = core.resolveGuardPaths(root);
    // Seed open state as if an earlier interactive turn left it behind; a child
    // must not consult it.
    assert.equal(core.writeGateStateAtomic(stateDir, sessionID, { status: 'open', askedAtMs: 1 }), true);

    const result = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1', [core.CHILD_SESSION_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow');
    assert.equal(result.wouldDeny, false);
  } finally {
    cleanup(root);
  }
});

test('WS4 child matrix: enforce on + NO child signal -> still denies (unchanged interactive behavior)', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'fix the login bug', sessionID, projectDir: root });

    const result = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'deny');
  } finally {
    cleanup(root);
  }
});

test('WS4 child matrix: child + disabled -> allow (kill-switch still outranks everything)', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const result = core.evaluateMutation({
      tool: 'write',
      filePath: 'src/login.ts',
      sessionID,
      projectDir: root,
      env: { [core.DISABLED_ENV]: '1', [core.ENFORCE_ENV]: '1', [core.CHILD_SESSION_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow');
    assert.equal(result.wouldDeny, false);
  } finally {
    cleanup(root);
  }
});

test('WS4 child matrix: AI_SESSION_CHILD value variants -- only exact "1" becomes a no-op', () => {
  const { root } = makeWorkspace();
  try {
    for (const value of ['', '0', 'true', 'yes', '2']) {
      const sessionID = nextSessionID();
      core.classifyIntent({ prompt: 'fix the login bug', sessionID, projectDir: root });
      const result = core.evaluateMutation({
        tool: 'write',
        filePath: 'src/login.ts',
        sessionID,
        projectDir: root,
        env: { [core.ENFORCE_ENV]: '1', [core.CHILD_SESSION_ENV]: value },
      });
      assert.equal(result.decision, 'deny', `AI_SESSION_CHILD=${JSON.stringify(value)} must NOT suppress deny (only exact '1' does)`);
    }
  } finally {
    cleanup(root);
  }
});

test('WS4 child matrix: bash is a complete allow no-op for a child session too', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    const result = core.evaluateMutation({
      tool: 'bash',
      sessionID,
      projectDir: root,
      env: { [core.ENFORCE_ENV]: '1', [core.CHILD_SESSION_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow');
    assert.equal(result.wouldDeny, false);
    assert.equal(result.detail, null);
  } finally {
    cleanup(root);
  }
});

test('runClassifyGate returns no question and a no-op observer for a non-mutating prompt', () => {
  const { root } = makeWorkspace();
  const out = core.runClassifyGate({ prompt: 'what does this file do', sessionID: 'orchestration-1', projectDir: root, env: {}, runtimeLabel: 'Test' });
  assert.equal(out.question, null);
  assert.equal(typeof out.observe, 'function');
  assert.doesNotThrow(() => out.observe());
});

test('runClassifyGate surfaces the Gate-3 question with an observer for a mutating prompt', () => {
  const { root } = makeWorkspace();
  const out = core.runClassifyGate({ prompt: 'edit the config file and save it', sessionID: 'orchestration-2', projectDir: root, env: {}, runtimeLabel: 'Test' });
  assert.equal(typeof out.question, 'string');
  assert.ok(out.question.length > 0);
  assert.doesNotThrow(() => out.observe());
});

test('runEnforceGate returns the verdict shape and never throws on a bare request', () => {
  const { root } = makeWorkspace();
  const result = core.runEnforceGate({ tool: 'bash', filePath: null, sessionID: 'orchestration-3', projectDir: root, env: {}, runtimeKey: 'test' });
  assert.ok(['allow', 'advise', 'deny'].includes(result.decision));
  assert.doesNotThrow(() => core.runEnforceGate({}));
});

// ───────────────────────────────────────────────────────────────────
// Mutation-time delivery: one ask per open stretch, at the first mutation
// ───────────────────────────────────────────────────────────────────

function openGateOn(root, sessionID) {
  const opened = core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });
  assert.equal(opened.status, 'open');
  return opened;
}

function writeMutation(root, sessionID, env = {}) {
  return core.runEnforceGate({
    tool: 'write',
    filePath: 'src/login.ts',
    sessionID,
    projectDir: root,
    env,
    runtimeKey: 'test',
  });
}

test('delivery: the first non-exempt mutation advises once, the next is silent', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);

    const first = writeMutation(root, sessionID);
    assert.equal(first.decision, 'advise');
    assert.equal(first.detail, core.GATE_3_MUTATION_NOTICE);
    assert.equal(first.gateOpenUndelivered, true);
    first.observe();

    const second = writeMutation(root, sessionID);
    assert.equal(second.decision, 'allow');
    assert.equal(second.detail, null);
    // wouldDeny stays the independent measurement of open-gate mutations; the
    // marker changes how often the question is put, never the measurement.
    assert.equal(second.wouldDeny, true);
    assert.equal(second.gateOpenUndelivered, false);
  } finally {
    cleanup(root);
  }
});

test('delivery: the marker never weakens enforcement -- enforce-on still denies after the ask', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    writeMutation(root, sessionID).observe();

    const denied = writeMutation(root, sessionID, { [core.ENFORCE_ENV]: '1' });
    assert.equal(denied.decision, 'deny');
    assert.equal(denied.detail, core.GATE_3_DENY_DETAIL);
  } finally {
    cleanup(root);
  }
});

test('delivery: a resume trigger re-arms the marker so the next mutation asks again', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    writeMutation(root, sessionID).observe();
    assert.equal(writeMutation(root, sessionID).decision, 'allow');

    const resumed = core.classifyIntent({ prompt: '/speckit:resume', sessionID, projectDir: root });
    assert.equal(resumed.status, 'open');

    const afterResume = writeMutation(root, sessionID);
    assert.equal(afterResume.decision, 'advise');
    assert.equal(afterResume.gateOpenUndelivered, true);
  } finally {
    cleanup(root);
  }
});

test('delivery: an unbound answer attempt re-arms the marker', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    writeMutation(root, sessionID).observe();
    assert.equal(writeMutation(root, sessionID).decision, 'allow');

    // A letter with no folder is an answer attempt that failed to bind: the
    // operator tried, so the question may be put once more.
    const attempt = core.classifyIntent({ prompt: 'option C', sessionID, projectDir: root });
    assert.equal(attempt.status, 'open');

    assert.equal(writeMutation(root, sessionID).decision, 'advise');
  } finally {
    cleanup(root);
  }
});

test('delivery: a satisfied or skipped gate is terminal and stays silent', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    writeMutation(root, sessionID).observe();

    const skipped = core.classifyIntent({ prompt: 'D, no spec folder needed', sessionID, projectDir: root });
    assert.equal(skipped.status, 'skipped');

    // Neither a fresh write trigger nor a later mutation re-opens or re-asks.
    const retrigger = core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir: root });
    assert.equal(retrigger.status, 'skipped');
    assert.equal(retrigger.question, null);

    const mutation = writeMutation(root, sessionID);
    assert.equal(mutation.decision, 'allow');
    assert.equal(mutation.gateOpenUndelivered, false);
  } finally {
    cleanup(root);
  }
});

test('delivery: SYSTEM_SPEC_GATE_3_DELIVERY_SUPPRESSION=0 forces every mutation to advise', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    const env = { [core.GATE_3_DELIVERY_SUPPRESSION_ENV]: '0' };

    const first = writeMutation(root, sessionID, env);
    assert.equal(first.decision, 'advise');
    first.observe();

    const second = writeMutation(root, sessionID, env);
    assert.equal(second.decision, 'advise');
    assert.equal(second.gateOpenUndelivered, true);
  } finally {
    cleanup(root);
  }
});

test('delivery: gateOpenUndelivered is false wherever there is nothing worth asking', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);

    const bash = core.runEnforceGate({
      tool: 'bash', filePath: null, sessionID, projectDir: root, env: {}, runtimeKey: 'test',
    });
    assert.equal(bash.decision, 'advise');
    assert.equal(bash.gateOpenUndelivered, false, 'bash may mutate but is never worth a dialog');

    const exempt = core.runEnforceGate({
      tool: 'write', filePath: '.opencode/specs/999-test-folder/spec.md', sessionID, projectDir: root, env: {}, runtimeKey: 'test',
    });
    assert.equal(exempt.decision, 'allow');
    assert.equal(exempt.gateOpenUndelivered, false);

    const child = core.runEnforceGate({
      tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: root, env: { [core.CHILD_SESSION_ENV]: '1' }, runtimeKey: 'test',
    });
    assert.equal(child.gateOpenUndelivered, false);
  } finally {
    cleanup(root);
  }
});

test('delivery: the deferral flag allows one relay per open stretch, never on a closed gate', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    assert.equal(core.shouldDeliverGate3Deferral({ sessionID, projectDir: root, env: {} }).deliver, false);

    openGateOn(root, sessionID);
    assert.equal(core.shouldDeliverGate3Deferral({ sessionID, projectDir: root, env: {} }).deliver, true);
    assert.equal(core.recordGate3NoticeDelivered({ sessionID, projectDir: root, env: {}, channel: 'test' }), true);
    assert.equal(core.shouldDeliverGate3Deferral({ sessionID, projectDir: root, env: {} }).deliver, false);

    assert.equal(core.shouldDeliverGate3Deferral({
      sessionID, projectDir: root, env: { [core.CHILD_SESSION_ENV]: '1' },
    }).deliver, false, 'a child session is never told anything');

    core.classifyIntent({ prompt: 'D, no spec folder needed', sessionID, projectDir: root });
    assert.equal(core.shouldDeliverGate3Deferral({ sessionID, projectDir: root, env: {} }).deliver, false);
  } finally {
    cleanup(root);
  }
});

test('delivery: rearmGate3NoticeDelivery clears an open marker and ignores a closed gate', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    assert.equal(core.rearmGate3NoticeDelivery({ sessionID, projectDir: root, env: {} }), false, 'nothing to clear yet');

    writeMutation(root, sessionID).observe();
    assert.equal(writeMutation(root, sessionID).decision, 'allow');
    assert.equal(core.rearmGate3NoticeDelivery({ sessionID, projectDir: root, env: {} }), true);
    assert.equal(writeMutation(root, sessionID).decision, 'advise');

    core.classifyIntent({ prompt: 'D, no spec folder needed', sessionID, projectDir: root });
    assert.equal(core.rearmGate3NoticeDelivery({ sessionID, projectDir: root, env: {} }), false);
  } finally {
    cleanup(root);
  }
});

test('bindGate3Answer: skip closes the gate, an existing folder satisfies it', () => {
  const { root, folderRel } = makeWorkspace();
  try {
    const skipSession = nextSessionID();
    openGateOn(root, skipSession);
    const skipped = core.bindGate3Answer({ answer: { type: 'skip' }, sessionID: skipSession, projectDir: root, env: {} });
    assert.deepEqual(skipped, { accepted: true, status: 'skipped', resolvedPath: null, reason: null });

    const bindSession = nextSessionID();
    openGateOn(root, bindSession);
    const bound = core.bindGate3Answer({ answer: { type: 'binding', path: folderRel }, sessionID: bindSession, projectDir: root, env: {} });
    assert.equal(bound.accepted, true);
    assert.equal(bound.status, 'satisfied');
    assert.ok(bound.resolvedPath);

    const stateDir = core.resolveGuardPaths(root).stateDir;
    assert.equal(core.readGateState(stateDir, bindSession).status, 'satisfied');
  } finally {
    cleanup(root);
  }
});

test('bindGate3Answer: a fresh packet path binds, and every rejection leaves the gate open', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);

    const missing = core.bindGate3Answer({ answer: { type: 'binding', path: '.opencode/specs/048-new-track/001-x' }, sessionID, projectDir: root, env: {} });
    assert.equal(missing.accepted, false);
    assert.equal(missing.reason, 'binding_rejected');
    assert.equal(core.readGateState(core.resolveGuardPaths(root).stateDir, sessionID).status, 'open');

    writeFileSync(join(root, '.opencode/specs/999-existing-file'), 'not a folder\n');
    const fileTarget = core.bindGate3Answer({ answer: { type: 'binding', path: '.opencode/specs/999-existing-file' }, sessionID, projectDir: root, env: {} });
    assert.equal(fileTarget.accepted, false, 'an existing file where a folder is expected must not satisfy the gate');
    assert.equal(fileTarget.reason, 'binding_rejected');
    assert.equal(core.readGateState(core.resolveGuardPaths(root).stateDir, sessionID).status, 'open');

    const empty = core.bindGate3Answer({ answer: { type: 'binding', path: '   ' }, sessionID, projectDir: root, env: {} });
    assert.equal(empty.reason, 'missing_path');

    const noAnswer = core.bindGate3Answer({ sessionID, projectDir: root, env: {} });
    assert.equal(noAnswer.reason, 'no_answer');

    const planned = core.bindGate3Answer({ answer: { type: 'binding', path: '.opencode/specs/048-fresh-packet' }, sessionID, projectDir: root, env: {} });
    assert.equal(planned.accepted, true, 'the dialog create-new answer must bind before the folder exists');
    assert.equal(planned.status, 'satisfied');
  } finally {
    cleanup(root);
  }
});

test('bindGate3Answer: refuses on a closed gate, a disabled hook, or a child session', () => {
  const { root } = makeWorkspace();
  try {
    const never = nextSessionID();
    assert.equal(core.bindGate3Answer({ answer: { type: 'skip' }, sessionID: never, projectDir: root, env: {} }).reason, 'gate_not_open');

    const disabled = nextSessionID();
    openGateOn(root, disabled);
    assert.equal(core.bindGate3Answer({
      answer: { type: 'skip' }, sessionID: disabled, projectDir: root, env: { [core.DISABLED_ENV]: '1' },
    }).reason, 'disabled');

    const child = nextSessionID();
    openGateOn(root, child);
    assert.equal(core.bindGate3Answer({
      answer: { type: 'skip' }, sessionID: child, projectDir: root, env: { [core.CHILD_SESSION_ENV]: '1' },
    }).reason, 'child_session');
  } finally {
    cleanup(root);
  }
});

test('isLinkedWorktree fails open when Git metadata is unavailable', () => {
  const { root } = makeWorkspace();
  try {
    assert.equal(core.isLinkedWorktree(root), false);
    assert.equal(core.isLinkedWorktree(join(root, 'missing')), false);
  } finally {
    cleanup(root);
  }
});

test('Git command argument lists disable repository fsmonitor', () => {
  assert.deepEqual(core.gitCommandArgs(['rev-parse', '--git-dir']), [
    '-c', 'core.fsmonitor=false', 'rev-parse', '--git-dir',
  ]);
  assert.deepEqual(core.gitCommandArgs(['for-each-ref', '--format=%(refname:short)']), [
    '-c', 'core.fsmonitor=false', 'for-each-ref', '--format=%(refname:short)',
  ]);
  const gitCalls = readFileSync(CORE_SOURCE_PATH, 'utf8').match(/execFileSync\('git', gitCommandArgs\(/g) || [];
  assert.equal(gitCalls.length, 3);
});

test('linked worktree binding satisfies later sessions and survives state sweeps', (t) => {
  const { worktreeRoot, firstSpecFolderRel } = makeGitWorktreeFixture(t);
  assert.equal(core.isLinkedWorktree(worktreeRoot), true);

  const sessionA = nextSessionID();
  const opened = core.classifyIntent({
    prompt: 'implement the first worktree change', sessionID: sessionA, projectDir: worktreeRoot,
  });
  assert.equal(opened.status, 'open');
  const answered = core.classifyIntent({
    prompt: `B, ${firstSpecFolderRel}`, sessionID: sessionA, projectDir: worktreeRoot,
  });
  assert.deepEqual(answered, { status: 'satisfied', question: null });

  const stateDir = core.resolveGuardPaths(worktreeRoot).stateDir;
  const bindingPath = join(stateDir, 'worktree-binding.json');
  const binding = JSON.parse(readFileSync(bindingPath, 'utf8'));
  assert.deepEqual(Object.keys(binding), ['path', 'validatedResolvedPath', 'boundAtMs', 'source']);
  assert.equal(binding.path, firstSpecFolderRel);
  assert.equal(binding.validatedResolvedPath, realpathSync(join(worktreeRoot, firstSpecFolderRel)));
  assert.equal(typeof binding.boundAtMs, 'number');
  assert.equal(binding.source, 'prior_answer');

  const sessionB = nextSessionID();
  const classified = core.classifyIntent({
    prompt: 'implement a later worktree change', sessionID: sessionB, projectDir: worktreeRoot,
  });
  assert.deepEqual(classified, { status: 'satisfied', question: null });
  assert.deepEqual(core.readGateState(stateDir, sessionB).boundSpecFolder, {
    path: firstSpecFolderRel,
    source: 'worktree_binding',
  });
  const firstWrite = core.evaluateMutation({
    tool: 'write',
    filePath: 'src/login.ts',
    sessionID: sessionB,
    projectDir: worktreeRoot,
    env: { [core.ENFORCE_ENV]: '1' },
  });
  assert.equal(firstWrite.decision, 'advise');
  assert.equal(firstWrite.detail, core.boundNotice(firstSpecFolderRel, "this worktree's earlier answer"));
  assert.equal(firstWrite.autoBound, true);
  assert.equal(core.readGateState(stateDir, sessionB).announcePending, false);

  const secondWrite = core.evaluateMutation({
    tool: 'write',
    filePath: 'src/login.ts',
    sessionID: sessionB,
    projectDir: worktreeRoot,
    env: { [core.ENFORCE_ENV]: '1' },
  });
  assert.equal(secondWrite.decision, 'allow');
  assert.equal(secondWrite.detail, null);

  const absentStateSession = nextSessionID();
  const absentStateWrite = core.evaluateMutation({
    tool: 'write',
    filePath: 'src/login.ts',
    sessionID: absentStateSession,
    projectDir: worktreeRoot,
    env: { [core.ENFORCE_ENV]: '1' },
  });
  assert.equal(absentStateWrite.decision, 'advise');
  assert.equal(absentStateWrite.detail, core.boundNotice(firstSpecFolderRel, "this worktree's earlier answer"));
  assert.equal(absentStateWrite.autoBound, true);
  assert.equal(core.readGateState(stateDir, absentStateSession).status, 'satisfied');
  assert.equal(core.readGateState(stateDir, absentStateSession).announcePending, false);

  const openStateSession = nextSessionID();
  assert.equal(core.writeGateStateAtomic(stateDir, openStateSession, { status: 'open' }), true);
  const openStateWrite = core.evaluateMutation({
    tool: 'write',
    filePath: 'src/login.ts',
    sessionID: openStateSession,
    projectDir: worktreeRoot,
    env: { [core.ENFORCE_ENV]: '1' },
  });
  assert.equal(openStateWrite.decision, 'advise');
  assert.equal(openStateWrite.detail, core.boundNotice(firstSpecFolderRel, "this worktree's earlier answer"));
  assert.equal(openStateWrite.autoBound, true);
  assert.equal(core.readGateState(stateDir, openStateSession).status, 'satisfied');
  assert.equal(core.readGateState(stateDir, openStateSession).announcePending, false);

  const oldTime = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  utimesSync(bindingPath, oldTime, oldTime);
  core.sweepStaleGateStates(stateDir, { lastGateSweepAtMs: 0 });
  assert.equal(existsSync(bindingPath), true);
});

test('primary checkout keeps the existing question and never writes a worktree binding', (t) => {
  const { repoRoot, worktreeRoot, firstSpecFolderRel } = makeGitWorktreeFixture(t);
  assert.equal(core.isLinkedWorktree(repoRoot), false);

  const sessionA = nextSessionID();
  core.classifyIntent({ prompt: 'implement the first change', sessionID: sessionA, projectDir: repoRoot });
  const answered = core.classifyIntent({
    prompt: `B, ${firstSpecFolderRel}`, sessionID: sessionA, projectDir: repoRoot,
  });
  assert.equal(answered.status, 'satisfied');
  const primaryBindingPath = join(core.resolveGuardPaths(repoRoot).stateDir, 'worktree-binding.json');
  assert.equal(existsSync(primaryBindingPath), false);

  const sessionB = nextSessionID();
  const classified = core.classifyIntent({
    prompt: 'implement a later change', sessionID: sessionB, projectDir: repoRoot,
  });
  assert.equal(classified.status, 'open');
  assert.equal(classified.question, core.GATE_3_QUESTION);
  const advised = core.evaluateMutation({
    tool: 'write',
    filePath: 'src/login.ts',
    sessionID: sessionB,
    projectDir: repoRoot,
    env: {},
  });
  assert.equal(advised.decision, 'advise');
  assert.equal(advised.detail, core.GATE_3_MUTATION_NOTICE);
  assert.equal(existsSync(primaryBindingPath), false);
  assert.equal(existsSync(join(core.resolveGuardPaths(worktreeRoot).stateDir, 'worktree-binding.json')), false);
});

test('deleted and out-of-spec worktree bindings are ignored', (t) => {
  const { worktreeRoot, firstSpecFolderRel } = makeGitWorktreeFixture(t);
  const stateDir = core.resolveGuardPaths(worktreeRoot).stateDir;
  const bindingPath = join(stateDir, 'worktree-binding.json');

  const sessionA = nextSessionID();
  core.classifyIntent({ prompt: 'implement the first change', sessionID: sessionA, projectDir: worktreeRoot });
  core.classifyIntent({
    prompt: `B, ${firstSpecFolderRel}`, sessionID: sessionA, projectDir: worktreeRoot,
  });
  rmSync(join(worktreeRoot, firstSpecFolderRel), { recursive: true, force: true });

  const deletedSession = nextSessionID();
  const deletedClassify = core.classifyIntent({
    prompt: 'implement after packet deletion', sessionID: deletedSession, projectDir: worktreeRoot,
  });
  assert.equal(deletedClassify.status, 'open');
  assert.equal(deletedClassify.question, core.GATE_3_QUESTION);
  const deletedWrite = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID: deletedSession, projectDir: worktreeRoot, env: {},
  });
  assert.equal(deletedWrite.decision, 'advise');
  assert.equal(deletedWrite.detail, core.GATE_3_MUTATION_NOTICE);

  writeFileSync(bindingPath, `${JSON.stringify({
    path: 'src/001-outside-packet',
    validatedResolvedPath: join(worktreeRoot, 'src', '001-outside-packet'),
    boundAtMs: Date.now(),
    source: 'prior_answer',
  }, null, 2)}\n`);
  const outsideSession = nextSessionID();
  const outsideClassify = core.classifyIntent({
    prompt: 'implement after invalid binding', sessionID: outsideSession, projectDir: worktreeRoot,
  });
  assert.equal(outsideClassify.status, 'open');
  assert.equal(outsideClassify.question, core.GATE_3_QUESTION);
  const outsideWrite = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID: outsideSession, projectDir: worktreeRoot, env: {},
  });
  assert.equal(outsideWrite.decision, 'advise');
  assert.equal(outsideWrite.detail, core.GATE_3_MUTATION_NOTICE);
});

test('a worktree binding whose spec marker links outside the spec roots is ignored', (t) => {
  const { worktreeRoot, firstSpecFolderRel } = makeGitWorktreeFixture(t);
  const sessionA = nextSessionID();
  core.classifyIntent({ prompt: 'implement the first change', sessionID: sessionA, projectDir: worktreeRoot });
  core.classifyIntent({
    prompt: `B, ${firstSpecFolderRel}`, sessionID: sessionA, projectDir: worktreeRoot,
  });
  mkdirSync(join(worktreeRoot, 'src'), { recursive: true });
  writeFileSync(join(worktreeRoot, 'src', 'feature.md'), '# Not a spec\n');
  const markerPath = join(worktreeRoot, firstSpecFolderRel, 'spec.md');
  rmSync(markerPath, { force: true });
  symlinkSync(join(worktreeRoot, 'src', 'feature.md'), markerPath);

  const sessionB = nextSessionID();
  const classify = core.classifyIntent({
    prompt: 'implement with a relinked marker', sessionID: sessionB, projectDir: worktreeRoot,
  });
  assert.equal(classify.status, 'open');
  assert.equal(classify.question, core.GATE_3_QUESTION);
  const write = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID: sessionB, projectDir: worktreeRoot, env: {},
  });
  assert.equal(write.decision, 'advise');
  assert.equal(write.detail, core.GATE_3_MUTATION_NOTICE);
});

test('a worktree binding through a symlinked specs root keeps today\'s notice', (t) => {
  const { worktreeRoot, firstSpecFolderRel } = makeGitWorktreeFixture(t);
  const sessionA = nextSessionID();
  core.classifyIntent({ prompt: 'implement the first change', sessionID: sessionA, projectDir: worktreeRoot });
  const answered = core.classifyIntent({
    prompt: `B, ${firstSpecFolderRel}`, sessionID: sessionA, projectDir: worktreeRoot,
  });
  assert.deepEqual(answered, { status: 'satisfied', question: null });

  const externalRoot = mkdtempSync(join(tmpdir(), 'spec-gate-external-'));
  t.after(() => cleanup(externalRoot));
  const externalSpecsRoot = join(externalRoot, 'specs');
  const externalPacket = join(externalSpecsRoot, firstSpecFolderRel.slice('specs/'.length));
  mkdirSync(externalPacket, { recursive: true });
  writeFileSync(join(externalPacket, 'spec.md'), '# External Spec\n\n| **Status** | Active |\n');
  writeFileSync(join(externalPacket, 'description.json'), '{}\n');
  writeFileSync(join(externalPacket, 'graph-metadata.json'), '{}\n');
  rmSync(join(worktreeRoot, 'specs'), { recursive: true, force: true });
  symlinkSync(externalSpecsRoot, join(worktreeRoot, 'specs'), 'dir');

  const sessionB = nextSessionID();
  const classified = core.classifyIntent({
    prompt: 'implement a later worktree change', sessionID: sessionB, projectDir: worktreeRoot,
  });
  assert.equal(classified.status, 'open');
  assert.equal(classified.question, core.GATE_3_QUESTION);
  const mutation = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID: sessionB, projectDir: worktreeRoot, env: {},
  });
  assert.equal(mutation.decision, 'advise');
  assert.equal(mutation.detail, core.GATE_3_MUTATION_NOTICE);
  assert.equal(mutation.autoBound, undefined);
});

test('new work rebinds a typed or skipped session only on a full spec path', (t) => {
  const { worktreeRoot, firstSpecFolderRel, secondSpecFolderRel } = makeGitWorktreeFixture(t);
  const stateDir = core.resolveGuardPaths(worktreeRoot).stateDir;
  const bindingPath = join(stateDir, 'worktree-binding.json');
  const bound = (sessionID) => core.readGateState(stateDir, sessionID).boundSpecFolder;

  const typed = nextSessionID();
  core.classifyIntent({ prompt: 'implement the first change', sessionID: typed, projectDir: worktreeRoot });
  core.classifyIntent({ prompt: `A, ${firstSpecFolderRel}`, sessionID: typed, projectDir: worktreeRoot });
  assert.deepEqual(bound(typed), { path: firstSpecFolderRel, source: 'prior_answer' });

  const moved = core.classifyIntent({
    prompt: `new task, put it in ${secondSpecFolderRel}`, sessionID: typed, projectDir: worktreeRoot,
  });
  assert.deepEqual(moved, { status: 'satisfied', question: null });
  assert.deepEqual(bound(typed), { path: secondSpecFolderRel, source: 'prior_answer' });
  assert.equal(JSON.parse(readFileSync(bindingPath, 'utf8')).path, secondSpecFolderRel);

  const firstToken = firstSpecFolderRel.split('/').pop();
  core.classifyIntent({ prompt: `A ${firstToken}`, sessionID: typed, projectDir: worktreeRoot });
  core.classifyIntent({ prompt: 'skip the slow tests and fix the login bug', sessionID: typed, projectDir: worktreeRoot });
  assert.equal(core.readGateState(stateDir, typed).status, 'satisfied');
  assert.deepEqual(bound(typed), { path: secondSpecFolderRel, source: 'prior_answer' });

  const skipped = nextSessionID();
  core.classifyIntent({ prompt: 'implement a small change', sessionID: skipped, projectDir: worktreeRoot });
  core.classifyIntent({ prompt: 'D', sessionID: skipped, projectDir: worktreeRoot });
  assert.equal(core.readGateState(stateDir, skipped).status, 'skipped');
  core.classifyIntent({ prompt: 'use option D', sessionID: skipped, projectDir: worktreeRoot });
  const fromSkip = core.classifyIntent({
    prompt: `this one needs docs: ${firstSpecFolderRel}`, sessionID: skipped, projectDir: worktreeRoot,
  });
  assert.deepEqual(fromSkip, { status: 'satisfied', question: null });
  assert.deepEqual(bound(skipped), { path: firstSpecFolderRel, source: 'prior_answer' });
});

test('worktree path answers rebind while skip leaves the shared binding unchanged', (t) => {
  const { worktreeRoot, firstSpecFolderRel, secondSpecFolderRel } = makeGitWorktreeFixture(t);
  const stateDir = core.resolveGuardPaths(worktreeRoot).stateDir;
  const bindingPath = join(stateDir, 'worktree-binding.json');

  const sessionA = nextSessionID();
  core.classifyIntent({ prompt: 'implement the first change', sessionID: sessionA, projectDir: worktreeRoot });
  core.classifyIntent({
    prompt: `B, ${firstSpecFolderRel}`, sessionID: sessionA, projectDir: worktreeRoot,
  });

  const selfBindingSession = nextSessionID();
  const selfBound = core.classifyIntent({
    prompt: `implement work in ${firstSpecFolderRel}`,
    sessionID: selfBindingSession,
    projectDir: worktreeRoot,
  });
  assert.deepEqual(selfBound, { status: 'satisfied', question: null });
  assert.equal(JSON.parse(readFileSync(bindingPath, 'utf8')).path, firstSpecFolderRel);

  const dialogSession = nextSessionID();
  assert.equal(core.writeGateStateAtomic(stateDir, dialogSession, { status: 'open' }), true);
  const dialogBinding = core.bindGate3Answer({
    answer: { type: 'binding', path: secondSpecFolderRel },
    sessionID: dialogSession,
    projectDir: worktreeRoot,
    env: {},
  });
  assert.equal(dialogBinding.accepted, true);
  assert.equal(JSON.parse(readFileSync(bindingPath, 'utf8')).path, secondSpecFolderRel);

  const rebindSession = nextSessionID();
  const inherited = core.classifyIntent({
    prompt: 'implement another change', sessionID: rebindSession, projectDir: worktreeRoot,
  });
  assert.deepEqual(inherited, { status: 'satisfied', question: null });
  assert.equal(core.readGateState(stateDir, rebindSession).boundSpecFolder.source, 'worktree_binding');
  const rebound = core.classifyIntent({
    prompt: `A, ${firstSpecFolderRel}`, sessionID: rebindSession, projectDir: worktreeRoot,
  });
  assert.deepEqual(rebound, { status: 'satisfied', question: null });
  assert.deepEqual(core.readGateState(stateDir, rebindSession).boundSpecFolder, {
    path: firstSpecFolderRel,
    source: 'prior_answer',
  });
  assert.equal(JSON.parse(readFileSync(bindingPath, 'utf8')).path, firstSpecFolderRel);

  const skipSession = nextSessionID();
  const skipInherited = core.classifyIntent({
    prompt: 'implement after rebind', sessionID: skipSession, projectDir: worktreeRoot,
  });
  assert.deepEqual(skipInherited, { status: 'satisfied', question: null });
  const bindingBeforeSkip = readFileSync(bindingPath, 'utf8');
  const skipped = core.classifyIntent({ prompt: 'skip', sessionID: skipSession, projectDir: worktreeRoot });
  assert.equal(skipped.status, 'skipped');
  assert.equal(core.readGateState(stateDir, skipSession).status, 'skipped');
  assert.equal(readFileSync(bindingPath, 'utf8'), bindingBeforeSkip);

  const programmaticSkipSession = nextSessionID();
  assert.equal(core.writeGateStateAtomic(stateDir, programmaticSkipSession, { status: 'open' }), true);
  const programmaticSkip = core.bindGate3Answer({
    answer: { type: 'skip' },
    sessionID: programmaticSkipSession,
    projectDir: worktreeRoot,
    env: {},
  });
  assert.equal(programmaticSkip.status, 'skipped');
  assert.equal(readFileSync(bindingPath, 'utf8'), bindingBeforeSkip);

  const detectedSession = nextSessionID();
  assert.equal(core.writeGateStateAtomic(stateDir, detectedSession, {
    status: 'satisfied',
    boundSpecFolder: { path: secondSpecFolderRel, source: 'detected' },
  }), true);
  const detectedRebind = core.classifyIntent({
    prompt: `C, ${firstSpecFolderRel}`, sessionID: detectedSession, projectDir: worktreeRoot,
  });
  assert.deepEqual(detectedRebind, { status: 'satisfied', question: null });
  assert.deepEqual(core.readGateState(stateDir, detectedSession).boundSpecFolder, {
    path: firstSpecFolderRel,
    source: 'prior_answer',
  });
  assert.equal(JSON.parse(readFileSync(bindingPath, 'utf8')).path, firstSpecFolderRel);
});

test('a primary checkout keeps the question with one changed packet', (t) => {
  const { repoRoot, candidateSpecFolderRel } = makeGitWorktreeFixture(t);
  assert.equal(core.isLinkedWorktree(repoRoot), false);
  const changedPath = `${candidateSpecFolderRel}/uncommitted-change`;
  addUncommittedFile(repoRoot, changedPath);
  stageUncommittedFile(repoRoot, changedPath);
  const sessionID = nextSessionID();
  const opened = core.classifyIntent({ prompt: 'implement the changed packet', sessionID, projectDir: repoRoot });
  assert.equal(opened.status, 'open');

  const result = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: repoRoot, env: {},
  });
  assert.equal(result.decision, 'advise');
  assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
  assert.equal(result.autoBound, undefined);
  assert.equal(core.readGateState(core.resolveGuardPaths(repoRoot).stateDir, sessionID).status, 'open');
});

test('a linked worktree binds one changed packet whose spec marker predates the question', (t) => {
  const { worktreeRoot, candidateSpecFolderRel } = makeGitWorktreeFixture(t);
  assert.equal(core.isLinkedWorktree(worktreeRoot), true);
  const changedPath = `${candidateSpecFolderRel}/uncommitted-change`;
  addUncommittedFile(worktreeRoot, changedPath);
  stageUncommittedFile(worktreeRoot, changedPath);
  const specMarkerPath = join(worktreeRoot, candidateSpecFolderRel, 'spec.md');
  const olderTime = new Date(1000);
  utimesSync(specMarkerPath, olderTime, olderTime);
  const sessionID = nextSessionID();
  const opened = core.classifyIntent({
    prompt: 'implement the changed packet', sessionID, projectDir: worktreeRoot,
  });
  assert.equal(opened.status, 'open');
  const stateDir = core.resolveGuardPaths(worktreeRoot).stateDir;
  const openState = core.readGateState(stateDir, sessionID);
  assert.ok(statSync(specMarkerPath).mtimeMs < openState.askedAtMs);

  const firstWrite = core.runEnforceGate({
    tool: 'write',
    filePath: 'src/login.ts',
    sessionID,
    projectDir: worktreeRoot,
    env: {},
    runtimeKey: 'test-runtime',
  });
  assert.equal(firstWrite.decision, 'advise');
  assert.equal(firstWrite.detail, core.boundNotice(
    candidateSpecFolderRel,
    'the only spec folder changed on this branch',
  ));
  assert.ok(firstWrite.detail.startsWith(core.GATE_3_BOUND_NOTICE_PREFIX));
  assert.equal(firstWrite.autoBound, true);
  assert.equal(firstWrite.wouldDeny, false);

  const state = core.readGateState(stateDir, sessionID);
  assert.equal(state.status, 'satisfied');
  assert.deepEqual(state.boundSpecFolder, { path: candidateSpecFolderRel, source: 'detected' });
  assert.equal(state.validatedResolvedPath, realpathSync(join(worktreeRoot, candidateSpecFolderRel)));
  assert.match(readFileSync(join(stateDir, 'spec-gate-warnings.log'), 'utf8'), / \| auto-bound$/m);

  firstWrite.observe();
  const secondWrite = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: worktreeRoot, env: {},
  });
  assert.equal(secondWrite.decision, 'allow');
  assert.equal(secondWrite.detail, null);
});

test('a linked worktree keeps the question when a packet marker changes after it opens', (t) => {
  const { worktreeRoot, candidateSpecFolderRel } = makeGitWorktreeFixture(t);
  assert.equal(core.isLinkedWorktree(worktreeRoot), true);
  const changedPath = `${candidateSpecFolderRel}/uncommitted-change`;
  addUncommittedFile(worktreeRoot, changedPath);
  stageUncommittedFile(worktreeRoot, changedPath);
  const sessionID = nextSessionID();
  const opened = core.classifyIntent({
    prompt: 'implement the changed packet', sessionID, projectDir: worktreeRoot,
  });
  assert.equal(opened.status, 'open');

  const stateDir = core.resolveGuardPaths(worktreeRoot).stateDir;
  const openState = core.readGateState(stateDir, sessionID);
  const specMarkerPath = join(worktreeRoot, candidateSpecFolderRel, 'spec.md');
  const laterTime = new Date(openState.askedAtMs + 1000);
  utimesSync(specMarkerPath, laterTime, laterTime);
  assert.ok(statSync(specMarkerPath).mtimeMs >= openState.askedAtMs);

  const result = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: worktreeRoot, env: {},
  });
  assert.equal(result.decision, 'advise');
  assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
  assert.equal(result.autoBound, undefined);
  assert.equal(core.readGateState(stateDir, sessionID).status, 'open');
});

test('a packet changed in the branch diff is detected without working-tree changes', (t) => {
  const { worktreeRoot, candidateSpecFolderRel, runGit } = makeGitWorktreeFixture(t);
  const changedPath = `${candidateSpecFolderRel}/branch-change`;
  runGit(['checkout', '-b', 'feature-changes'], worktreeRoot);
  addUncommittedFile(worktreeRoot, changedPath);
  runGit(['add', '-f', '--', changedPath], worktreeRoot);
  runGit([
    '-c', 'user.name=Spec Gate Tests',
    '-c', 'user.email=spec-gate-tests@example.invalid',
    '-c', 'commit.gpgsign=false',
    'commit', '-m', 'Change one packet on the branch',
  ], worktreeRoot);

  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement the branch change', sessionID, projectDir: worktreeRoot });
  const result = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: worktreeRoot, env: {},
  });
  assert.equal(result.decision, 'advise');
  assert.equal(result.autoBound, true);
  assert.equal(result.detail, core.boundNotice(
    candidateSpecFolderRel,
    'the only spec folder changed on this branch',
  ));
});

test('two changed packets keep the spec-folder question', (t) => {
  const { worktreeRoot, candidateSpecFolderRel, firstSpecFolderRel } = makeGitWorktreeFixture(t);
  const candidateChange = `${candidateSpecFolderRel}/uncommitted-change`;
  const firstPacketChange = `${firstSpecFolderRel}/uncommitted-change`;
  addUncommittedFile(worktreeRoot, candidateChange);
  addUncommittedFile(worktreeRoot, firstPacketChange);
  stageUncommittedFile(worktreeRoot, candidateChange);
  stageUncommittedFile(worktreeRoot, firstPacketChange);
  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement the changed packets', sessionID, projectDir: worktreeRoot });

  const result = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: worktreeRoot, env: {},
  });
  assert.equal(result.decision, 'advise');
  assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
  assert.equal(result.autoBound, undefined);
  assert.equal(core.readGateState(core.resolveGuardPaths(worktreeRoot).stateDir, sessionID).status, 'open');
});

test('detection skips a packet whose spec marker is a symlink outside the repository', (t) => {
  const { worktreeRoot, candidateSpecFolderRel, firstSpecFolderRel } = makeGitWorktreeFixture(t);
  const externalRoot = mkdtempSync(join(tmpdir(), 'spec-gate-marker-'));
  t.after(() => cleanup(externalRoot));
  const externalSpec = join(externalRoot, 'spec.md');
  writeFileSync(externalSpec, '# External Spec\n\n| **Status** | Active |\n');
  rmSync(join(worktreeRoot, candidateSpecFolderRel, 'spec.md'));
  symlinkSync(externalSpec, join(worktreeRoot, candidateSpecFolderRel, 'spec.md'), 'file');

  const symlinkPacketChange = `${candidateSpecFolderRel}/uncommitted-change`;
  const validPacketChange = `${firstSpecFolderRel}/uncommitted-change`;
  addUncommittedFile(worktreeRoot, symlinkPacketChange);
  addUncommittedFile(worktreeRoot, validPacketChange);
  stageUncommittedFile(worktreeRoot, symlinkPacketChange);
  stageUncommittedFile(worktreeRoot, validPacketChange);
  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement the changed packet', sessionID, projectDir: worktreeRoot });

  const result = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: worktreeRoot, env: {},
  });
  assert.equal(result.autoBound, true);
  assert.equal(result.detail, core.boundNotice(
    firstSpecFolderRel,
    'the only spec folder changed on this branch',
  ));
});

test('zero changed packets keep the spec-folder question', (t) => {
  const { worktreeRoot } = makeGitWorktreeFixture(t);
  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement a change without packet edits', sessionID, projectDir: worktreeRoot });

  const result = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: worktreeRoot, env: {},
  });
  assert.equal(result.decision, 'advise');
  assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
  assert.equal(result.autoBound, undefined);
});

test('archived packet changes are ignored during candidate detection', (t) => {
  const { worktreeRoot, archivedSpecFolderRel } = makeGitWorktreeFixture(t);
  const changedPath = `${archivedSpecFolderRel}/uncommitted-change`;
  addUncommittedFile(worktreeRoot, changedPath);
  stageUncommittedFile(worktreeRoot, changedPath);
  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement the archive maintenance', sessionID, projectDir: worktreeRoot });

  const result = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: worktreeRoot, env: {},
  });
  assert.equal(result.decision, 'advise');
  assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
  assert.equal(result.autoBound, undefined);
});

test('a detected candidate is advised instead of denied when enforce is on', (t) => {
  const { worktreeRoot, candidateSpecFolderRel } = makeGitWorktreeFixture(t);
  const changedPath = `${candidateSpecFolderRel}/uncommitted-change`;
  addUncommittedFile(worktreeRoot, changedPath);
  stageUncommittedFile(worktreeRoot, changedPath);
  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement the changed packet', sessionID, projectDir: worktreeRoot });

  const result = core.evaluateMutation({
    tool: 'write',
    filePath: 'src/login.ts',
    sessionID,
    projectDir: worktreeRoot,
    env: { [core.ENFORCE_ENV]: '1' },
  });
  assert.equal(result.decision, 'advise');
  assert.equal(result.detail, core.boundNotice(
    candidateSpecFolderRel,
    'the only spec folder changed on this branch',
  ));
  assert.equal(result.autoBound, true);
  assert.equal(result.wouldDeny, false);
});

test('a non-Git project keeps the spec-folder question', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    core.classifyIntent({ prompt: 'implement the login change', sessionID, projectDir: root });

    const result = core.evaluateMutation({
      tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: root, env: {},
    });
    assert.equal(result.decision, 'advise');
    assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
    assert.equal(result.autoBound, undefined);
  } finally {
    cleanup(root);
  }
});

test('a detected binding can be rebound to a different valid spec folder', (t) => {
  const { worktreeRoot, candidateSpecFolderRel, secondSpecFolderRel } = makeGitWorktreeFixture(t);
  const changedPath = `${candidateSpecFolderRel}/uncommitted-change`;
  addUncommittedFile(worktreeRoot, changedPath);
  stageUncommittedFile(worktreeRoot, changedPath);
  const sessionID = nextSessionID();
  core.classifyIntent({ prompt: 'implement the changed packet', sessionID, projectDir: worktreeRoot });
  const firstWrite = core.evaluateMutation({
    tool: 'write', filePath: 'src/login.ts', sessionID, projectDir: worktreeRoot, env: {},
  });
  assert.equal(firstWrite.autoBound, true);

  const rebound = core.classifyIntent({
    prompt: `C, ${secondSpecFolderRel}`, sessionID, projectDir: worktreeRoot,
  });
  assert.deepEqual(rebound, { status: 'satisfied', question: null });
  assert.deepEqual(core.readGateState(core.resolveGuardPaths(worktreeRoot).stateDir, sessionID).boundSpecFolder, {
    path: secondSpecFolderRel,
    source: 'prior_answer',
  });
});

test('measureEditLines covers string pairs, edit arrays and patch forms', () => {
  assert.deepEqual(core.measureEditLines({ old_string: 'one\ntwo', new_string: 'replacement' }), {
    lines: 3, files: 1, newFile: false,
  });
  assert.deepEqual(core.measureEditLines({ oldString: 'one', newString: 'replacement\nsecond' }), {
    lines: 3, files: 1, newFile: false,
  });
  assert.deepEqual(core.measureEditLines({ edits: [
    { old_string: 'one', new_string: 'replacement\nsecond' },
    { oldString: 'first\nsecond', newString: 'replacement' },
  ] }), { lines: 6, files: 1, newFile: false });
  assert.deepEqual(core.measureEditLines({
    old_string: 'before\nold\nafter one\nafter two',
    new_string: 'before\nnew\nafter one\nafter two',
  }), { lines: 2, files: 1, newFile: false });
  assert.deepEqual(core.measureEditLines({
    old_string: 'old one\nold two\nold three\nold four\nold five\nold six',
    new_string: 'new one\nnew two\nnew three\nnew four\nnew five\nnew six',
  }), { lines: 12, files: 1, newFile: false });
  assert.deepEqual(core.measureEditLines({ old_string: 'same\ncontext', new_string: 'same\ncontext' }), {
    lines: 0, files: 1, newFile: false,
  });

  assert.deepEqual(core.measureEditLines({ patch: [
    '*** Begin Patch',
    '*** Update File: src/one.js',
    '@@',
    '-old',
    '+new',
    '---',
    '+++',
    '*** End Patch',
  ].join('\n') }), { lines: 4, files: 1, newFile: false });
  assert.deepEqual(core.measureEditLines({ input: '*** Begin Patch\n*** Update File: src/one.js\n+one\n*** End Patch' }), {
    lines: 1, files: 1, newFile: false,
  });
  assert.deepEqual(core.measureEditLines({ command: [
    'diff --git a/src/one.js b/src/one.js',
    '--- a/src/one.js',
    '+++ b/src/one.js',
    '@@',
    '-old',
    '+new',
  ].join('\n') }), { lines: 2, files: 1, newFile: false });

  assert.deepEqual(core.measureEditLines({ patch: [
    'diff --git a/src/one.js b/src/one.js',
    '-old one',
    '+new one',
    'diff --git a/src/two.js b/src/two.js',
    '-old two',
    '+new two',
  ].join('\n') }), { lines: 4, files: 2, newFile: false });
  assert.deepEqual(core.measureEditLines({ patch: '*** Begin Patch\n*** Add File: src/new.js\n+new file\n*** End Patch' }), {
    lines: 1, files: 1, newFile: true,
  });
  assert.deepEqual(core.measureEditLines({ patch: 'diff --git a/src/new.js b/src/new.js\n--- /dev/null\n+++ b/src/new.js\n+new file' }), {
    lines: 1, files: 1, newFile: true,
  });
  assert.equal(core.measureEditLines({ patch: '*** Begin Patch\n*** Delete File: src/old.js\n*** End Patch' }).newFile, true);
  assert.equal(core.measureEditLines({ command: [
    'diff --git a/src/old.js b/src/new.js',
    'similarity index 100%',
    'rename from src/old.js',
    'rename to src/new.js',
  ].join('\n') }).newFile, true);
  assert.equal(core.measureEditLines({ content: 'whole file contents' }), null);
  assert.equal(core.measureEditLines({}), null);
});

test('replace-all string pairs are unsized and keep the open-gate notice', () => {
  const edits = [
    { file_path: 'src/one.js', old_string: 'foo', new_string: 'bar', replace_all: true },
    { file_path: 'src/one.js', old_string: 'foo', new_string: 'bar', replaceAll: true },
    { edits: [{ file_path: 'src/one.js', old_string: 'foo', new_string: 'bar', replace_all: true }] },
  ];
  for (const edit of edits) assert.equal(core.measureEditLines(edit), null);

  const { root } = makeWorkspace();
  try {
    for (const edit of edits) {
      const sessionID = nextSessionID();
      openGateOn(root, sessionID);
      const result = runMeasuredMutation(root, sessionID, edit);
      assert.equal(result.decision, 'advise');
      assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
      assert.equal(result.trivialSkip, undefined);
    }
  } finally {
    cleanup(root);
  }
});

test('apply_patch counts diff-like changed lines', () => {
  assert.deepEqual(core.measureEditLines({ patch: [
    '*** Begin Patch',
    '*** Update File: src/one.js',
    '@@',
    '--- old comment',
    '-x',
    '+y',
    '*** End Patch',
  ].join('\n') }), { lines: 3, files: 1, newFile: false });
});

test('git diff skips only its adjacent file header lines', () => {
  assert.deepEqual(core.measureEditLines({ command: [
    'diff --git a/a.sql b/a.sql',
    '--- a/a.sql',
    '+++ b/a.sql',
    '@@ -1 +1 @@',
    '--- removed comment',
    '+-- added comment',
  ].join('\n') }), { lines: 2, files: 1, newFile: false });
});

test('a counted hunk counts changed lines that look like file headers', () => {
  assert.deepEqual(core.measureEditLines({ command: [
    'diff --git a/a.sql b/a.sql',
    '--- a/a.sql',
    '+++ b/a.sql',
    '@@ -1,2 +1,2 @@',
    ' keep',
    '--- removed comment',
    '+++ added comment',
    'diff --git a/b.sql b/b.sql',
    '--- a/b.sql',
    '+++ b/b.sql',
    '@@ -3 +3 @@',
    '-old',
    '+new',
  ].join('\n') }), { lines: 4, files: 2, newFile: false });
});

function runMeasuredMutation(root, sessionID, toolInput, overrides = {}) {
  return core.runEnforceGate({
    tool: 'edit',
    filePath: 'src/login.ts',
    toolInput,
    sessionID,
    projectDir: root,
    env: {},
    runtimeKey: 'test',
    ...overrides,
  });
}

test('trivial skip allows one small edit, logs it and leaves delivery untouched', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);

    const result = runMeasuredMutation(root, sessionID, { old_string: 'old', new_string: 'new' });
    assert.equal(result.decision, 'allow');
    assert.equal(result.trivialSkip, true);
    assert.equal(result.wouldDeny, false);
    assert.equal(result.gateOpenUndelivered, false);

    const { stateDir } = core.resolveGuardPaths(root);
    const state = core.readGateState(stateDir, sessionID);
    assert.equal(state.status, 'open');
    assert.equal(state.trivialFile, realpathSync(join(root, 'src', 'login.ts')));
    assert.equal(state.trivialLines, 2);
    assert.equal(state.questionDeliveredAtMs, undefined);
    assert.equal(state.questionDeliveredChannel, undefined);
    assert.equal(state.questionDeliveredCount, undefined);
    assert.match(readFileSync(join(stateDir, 'spec-gate-warnings.log'), 'utf8'), / \| trivial-skip$/m);
  } finally {
    cleanup(root);
  }
});

test('six replaced lines count as twelve and exceed the default trivial limit', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    const result = runMeasuredMutation(root, sessionID, {
      old_string: 'old one\nold two\nold three\nold four\nold five\nold six',
      new_string: 'new one\nnew two\nnew three\nnew four\nnew five\nnew six',
    });
    assert.equal(result.decision, 'advise');
    assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
    assert.equal(result.trivialSkip, undefined);
  } finally {
    cleanup(root);
  }
});

test('reordered lines count as changed and exceed the default trivial limit', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    const original = 'ABCDEFGHIJKL'.split('');
    const reordered = ['X', ...original.slice(1).reverse()];
    const result = runMeasuredMutation(root, sessionID, {
      old_string: original.join('\n'),
      new_string: reordered.join('\n'),
    });
    assert.equal(result.decision, 'advise');
    assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
    assert.equal(result.trivialSkip, undefined);
  } finally {
    cleanup(root);
  }
});

test('delete and rename patches are never trivial', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    const patches = [
      { patch: '*** Begin Patch\n*** Delete File: src/login.ts\n*** End Patch' },
      { patch: '*** Begin Patch\n*** Update File: src/login.ts\n*** Move to: src/login-renamed.ts\n*** End Patch' },
      { patch: [
        'diff --git a/src/login.ts b/src/login.ts',
        'deleted file mode 100644',
        '--- a/src/login.ts',
        '+++ /dev/null',
      ].join('\n') },
      { command: [
        'diff --git a/src/login.ts b/src/login-renamed.ts',
        'similarity index 100%',
        'rename from src/login.ts',
        'rename to src/login-renamed.ts',
      ].join('\n') },
    ];
    for (const patch of patches) {
      const measured = core.measureEditLines(patch);
      assert.equal(measured.lines, 0);
      assert.equal(measured.newFile, true);
      const result = runMeasuredMutation(root, sessionID, patch);
      assert.equal(result.decision, 'advise');
      assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
      assert.equal(result.trivialSkip, undefined);
    }
  } finally {
    cleanup(root);
  }
});

test('zero changed lines never qualify for a trivial skip', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    const result = runMeasuredMutation(root, sessionID, {
      old_string: 'same\ncontext',
      new_string: 'same\ncontext',
    });
    assert.equal(result.decision, 'advise');
    assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
    assert.equal(result.trivialSkip, undefined);
  } finally {
    cleanup(root);
  }
});

test('trivial skip total over the limit returns the existing notice', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    assert.equal(runMeasuredMutation(root, sessionID, { old_string: 'old', new_string: 'new' }).trivialSkip, true);

    const result = runMeasuredMutation(root, sessionID, {
      old_string: 'one',
      new_string: Array.from({ length: 10 }, (_, index) => `line ${index + 1}`).join('\n'),
    });
    assert.equal(result.decision, 'advise');
    assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
    assert.equal(result.trivialSkip, undefined);
    assert.equal(core.readGateState(core.resolveGuardPaths(root).stateDir, sessionID).trivialLines, 2);
  } finally {
    cleanup(root);
  }
});

test('trivial skip is limited to one resolved target file', () => {
  const { root } = makeWorkspace();
  writeFileSync(join(root, 'src', 'second.ts'), '// second file\n');
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);
    assert.equal(runMeasuredMutation(root, sessionID, { old_string: 'old', new_string: 'new' }).trivialSkip, true);

    const result = runMeasuredMutation(root, sessionID, { old_string: 'old', new_string: 'new' }, {
      filePath: 'src/second.ts',
    });
    assert.equal(result.decision, 'advise');
    assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
  } finally {
    cleanup(root);
  }
});

test('trivial skip requires the target file to exist', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);

    const result = runMeasuredMutation(root, sessionID, { old_string: 'old', new_string: 'new' }, {
      filePath: 'src/missing.ts',
    });
    assert.equal(result.decision, 'advise');
    assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
  } finally {
    cleanup(root);
  }
});

test('trivial line limit zero disables the skip and non-integers use the default', () => {
  const { root } = makeWorkspace();
  try {
    const disabledSession = nextSessionID();
    openGateOn(root, disabledSession);
    const disabled = runMeasuredMutation(root, disabledSession, { old_string: 'old', new_string: 'new' }, {
      env: { SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES: '0' },
    });
    assert.equal(disabled.decision, 'advise');
    assert.equal(disabled.detail, core.GATE_3_MUTATION_NOTICE);

    const defaultSession = nextSessionID();
    openGateOn(root, defaultSession);
    const defaultLimit = runMeasuredMutation(root, defaultSession, { old_string: 'old', new_string: 'new' }, {
      env: { SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES: 'invalid' },
    });
    assert.equal(defaultLimit.decision, 'allow');
    assert.equal(defaultLimit.trivialSkip, true);
  } finally {
    cleanup(root);
  }
});

test('trivial skip stays allowed when enforcement is enabled', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);

    const result = runMeasuredMutation(root, sessionID, { old_string: 'old', new_string: 'new' }, {
      env: { [core.ENFORCE_ENV]: '1' },
    });
    assert.equal(result.decision, 'allow');
    assert.equal(result.trivialSkip, true);
    assert.notEqual(result.decision, 'deny');
  } finally {
    cleanup(root);
  }
});

test('missing tool input keeps the existing notice', () => {
  const { root } = makeWorkspace();
  try {
    const sessionID = nextSessionID();
    openGateOn(root, sessionID);

    const result = runMeasuredMutation(root, sessionID, undefined);
    assert.equal(result.decision, 'advise');
    assert.equal(result.detail, core.GATE_3_MUTATION_NOTICE);
  } finally {
    cleanup(root);
  }
});
