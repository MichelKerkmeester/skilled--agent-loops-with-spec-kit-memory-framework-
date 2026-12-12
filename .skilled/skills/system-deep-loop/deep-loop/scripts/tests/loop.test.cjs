// ───────────────────────────────────────────────────────────────────
// MODULE: Loop contract tests
// ───────────────────────────────────────────────────────────────────
'use strict';

const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const SCRIPT_PATH = path.join(__dirname, '..', 'loop.cjs');
const WORKFLOW_PATH = path.resolve(__dirname, '../../../../../commands/deep/assets/deep-loop.yaml');
const COLUMNS = ['id', 'after', 'executor', 'mutates', 'evidence bar', 'verify'];

function makeGoal(shape, cap, options = {}) {
  const includeExit = options.includeExit !== false;
  const decision = shape
    ? 'Loop: ' + shape + '. ' + (cap ? 'Cap: ' + cap + '. ' : '') + (includeExit ? (options.exitText || 'No-progress exit: stop and report if no fix is produced. ') : '')
    : 'This phase has no loop decision.';
  return [
    '### Decisions',
    '',
    '| ID | Decision |',
    '|---|---|',
    '| D1 | ' + decision + '|',
    '',
  ].join('\n');
}

function makeLoop(rows, options = {}) {
  const columns = options.columns || COLUMNS;
  const header = '| ' + columns.join(' | ') + ' |';
  const separator = '| ' + columns.map(() => '---').join(' | ') + ' |';
  const body = rows.map((row) => '| ' + row.join(' | ') + ' |');
  return [header, separator, ...body, '', ...(options.repeatLines || [])].join('\n');
}

function createPacket(t, goalText, loopText, options = {}) {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-contract-'));
  t.after(() => fs.rmSync(packetDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(packetDir, 'goal.md'), goalText, 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), loopText, 'utf8');
  if (options.git) {
    childProcess.execFileSync('git', ['init', '-q'], { cwd: packetDir, stdio: 'ignore' });
  }
  return packetDir;
}

function runCli(args, options = {}) {
  return childProcess.spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    encoding: 'utf8',
    ...options,
    env: { ...process.env, ...(options.env || {}) },
  });
}

function runnerRow(packetDir, values) {
  return {
    ts: '2026-01-01T00:00:00.000Z',
    packet_path: '.',
    worktree: fs.realpathSync(packetDir),
    round: 1,
    item: values.item,
    area: values.area === undefined ? null : values.area,
    status: values.status,
    verify: values.verify || { cmd: null, exit: null },
    findings: values.findings === undefined ? null : values.findings,
    repair: values.repair === undefined ? null : values.repair,
    note: null,
    ...values,
  };
}

function writeState(packetDir, rows) {
  fs.writeFileSync(path.join(packetDir, 'loop-state.jsonl'), rows.map((row) => JSON.stringify(row)).join('\n') + (rows.length ? '\n' : ''), 'utf8');
}

function readJsonResult(result) {
  assert.notEqual(result.stdout.trim(), '');
  return JSON.parse(result.stdout.trim());
}

function fileDigest(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function repeatPacket(t, cap = '3 rotations', options = {}) {
  return createPacket(t, makeGoal('rotation', cap), makeLoop(options.rows || [
    ['inspect', '', 'local agent', 'no', 'finding is recorded', 'true'],
  ], { repeatLines: options.repeatLines || ['repeat: inspect over source files, test files'] }), { git: true });
}

function listPacket(t, rows) {
  return createPacket(t, makeGoal('list', '3 rounds'), makeLoop(rows), { git: true });
}

function recordArgs(packetDir, item, status, extra = []) {
  return ['record', '--packet', packetDir, '--item', item, '--status', status, ...extra];
}

function runRecordArgs(packetDir, item, extra = []) {
  return ['record', '--packet', packetDir, '--item', item, '--run', ...extra];
}

function assertRecordRefusalUnchanged(packetDir, args, expectedError) {
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.readFileSync(statePath);
  const result = runCli(['record', '--packet', packetDir, ...args]);
  assert.equal(result.status, 1, result.stderr);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  if (expectedError !== undefined) assert.deepEqual(output.errors, [expectedError]);
  assert.deepEqual(fs.readFileSync(statePath), before);
}

function assertContractError(packetDir, expectedText) {
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes(expectedText)), result.errors.join('\n'));
}

test('accepts a list loop and converts a number word cap', (t) => {
  const packetDir = createPacket(t, makeGoal('list', 'three rounds'), makeLoop([
    ['inspect-input', '', 'local agent', 'no', 'input summary is present', 'test -s summary.md'],
    ['review-output', '', 'local agent', 'no', 'each claim has a source', 'node check-output.cjs'],
  ]));
  assert.deepEqual(require('../loop.cjs').checkPacket(packetDir), {
    ok: true,
    shape: 'list',
    cap: 3,
    items: [
      { id: 'inspect-input', after: [], executor: 'local agent', mutates: false, evidenceBar: 'input summary is present', verify: 'test -s summary.md' },
      { id: 'review-output', after: [], executor: 'local agent', mutates: false, evidenceBar: 'each claim has a source', verify: 'node check-output.cjs' },
    ],
    repeat: null,
  });
});

test('accepts a loop.md that opens with a frontmatter block', (t) => {
  const frontmatter = [
    '---',
    'title: "Loop: inspect the input"',
    'description: "Items and verify commands for this packet loop."',
    'trigger_phrases:',
    '  - "inspect input loop"',
    'importance_tier: "normal"',
    'contextType: "general"',
    '---',
    '',
  ].join('\n');
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), frontmatter + makeLoop([
    ['inspect-input', '', 'local agent', 'no', 'input summary is present', 'test -s summary.md'],
  ]));
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.deepEqual(result.items.map((item) => item.id), ['inspect-input']);
});

test('accepts a rotation loop with ordered items and areas', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '2 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'each file has a finding', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'each fix has a diff', 'git diff --check'],
  ], { repeatLines: ['repeat: inspect, repair over source files, test files'] }));
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, true);
  assert.equal(result.shape, 'rotation');
  assert.equal(result.cap, 2);
  assert.deepEqual(result.repeat, { items: ['inspect', 'repair'], areas: ['source files', 'test files'] });
});

test('accepts a trailing comma in the repeat area list', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '2 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'each file has a finding', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over source files,'] }));
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, true);
  assert.deepEqual(result.repeat, { items: ['inspect'], areas: ['source files'] });
});

test('accepts a graph loop with a digit cap and dependency edges', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '12 generations'), makeLoop([
    ['define-contract', '', 'local agent', 'no', 'contract fields are listed', 'node check-contract.cjs'],
    ['implement-check', 'define-contract', 'local agent', 'yes', 'checker emits a result', 'node --test'],
    ['review-result', 'define-contract, implement-check', 'local agent', 'no', 'result matches the contract', 'node review-result.cjs'],
  ]));
  const result = require('../loop.cjs').checkPacket(packetDir);
  assert.equal(result.ok, true);
  assert.equal(result.shape, 'graph');
  assert.equal(result.cap, 12);
  assert.equal(result.repeat, null);
});

test('accepts the goal lint exit wording when the row says stops and reports', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds', { exitText: 'If progress stops, it stops and reports the remaining findings. ' }), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]));
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 0);
  assert.equal(readJsonResult(result).ok, true);
});

test('ignores Decisions rows that mention Loop: without declaring a shape', (t) => {
  const goalText = [
    '### Decisions',
    '',
    '| ID | Decision |',
    '|---|---|',
    '| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report if no fix is produced. |',
    '| D2 | A loop\'s bounds live in a goal.md `Loop:` row and its items in loop.md. |',
    '| D3 | Never write `Loop: rotation` without a cap. |',
    '',
  ].join('\n');
  const packetDir = createPacket(t, goalText, makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]));
  assert.equal(require('../loop.cjs').checkPacket(packetDir).ok, true);
});

test('rejects duplicate ids', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
    ['inspect', '', 'local agent', 'yes', 'fix has a diff', 'git diff --check'],
  ]));
  assertContractError(packetDir, 'is duplicated');
});

test('rejects ids outside the kebab-case pattern', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['Bad_id', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'must match ^[a-z0-9][a-z0-9-]*$');
});

test('rejects an unknown after id', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 rounds'), makeLoop([
    ['inspect', 'missing-item', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'unknown after id');
});

test('rejects dependency cycles', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 rounds'), makeLoop([
    ['inspect', 'repair', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'fix has a diff', 'git diff --check'],
  ]));
  assertContractError(packetDir, 'must not form a cycle');
});

test('rejects mutates values other than yes or no', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'sometimes', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'mutates value must be yes or no');
});

test('rejects an empty executor', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', '', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'has an empty executor');
});

test('rejects an empty evidence bar', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', '', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'has an empty evidence bar');
});

test('rejects an empty verify value', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', ''],
  ]));
  assertContractError(packetDir, 'has an empty verify value');
});

test('rejects the wrong table columns', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'node inspect.cjs'],
  ], { columns: ['id', 'after', 'executor', 'mutates', 'verify'] }));
  assertContractError(packetDir, 'table columns must be exactly');
});

test('rejects a repeat line that names an unknown item id', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 cycles'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: missing over source files'] }));
  assertContractError(packetDir, 'repeat line names unknown item id');
});

test('rejects a repeat line with an empty area list', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 cycles'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over'] }));
  assertContractError(packetDir, 'must name a non-empty area list');
});

test('rejects a repeat line that names an item id more than once', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 cycles'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect, inspect over source files'] }));
  assertContractError(packetDir, 'repeat line names item id "inspect" more than once');
});

test('rejects a repeat line that names an area more than once', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 cycles'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over source files, source files'] }));
  assertContractError(packetDir, 'repeat line names area "source files" more than once');
});

test('requires a repeat line for rotation shape', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'rotation shape requires a repeat line');
});

test('accepts after edges for list shape', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'fix has a diff', 'git diff --check'],
  ]));
  assert.equal(require('../loop.cjs').checkPacket(packetDir).ok, true);
});

test('rejects a repeat line for list shape', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over source files'] }));
  assertContractError(packetDir, 'list shape does not allow a repeat line');
});

test('accepts a graph shape without after edges', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assert.equal(require('../loop.cjs').checkPacket(packetDir).ok, true);
});

test('rejects a repeat line for graph shape', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
    ['repair', 'inspect', 'local agent', 'yes', 'fix has a diff', 'git diff --check'],
  ], { repeatLines: ['repeat: inspect over source files'] }));
  assertContractError(packetDir, 'graph shape does not allow a repeat line');
});

test('rejects a missing Loop decision row', (t) => {
  const goalText = [
    '### Decisions',
    '',
    'Loop: list. Cap: 3 rounds. No-progress exit: stop and report if no fix is produced.',
    '',
    '| ID | Decision |',
    '|---|---|',
    '| D1 | This phase has no loop decision. |',
  ].join('\n');
  const packetDir = createPacket(t, goalText, makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'has no Loop row');
});

test('rejects a missing cap', (t) => {
  const packetDir = createPacket(t, makeGoal('list', null), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'must include a cap');
});

test('rejects a missing no-progress exit', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds', { includeExit: false }), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  assertContractError(packetDir, 'must name a no-progress exit');
});

test('reports the expected exit code for valid and broken contracts', (t) => {
  const validDir = createPacket(t, makeGoal('list', 'three rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));
  const brokenDir = createPacket(t, makeGoal('list', null), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]));

  const validResult = runCli(['check', '--packet', validDir]);
  assert.equal(validResult.status, 0);
  assert.equal(JSON.parse(validResult.stdout).ok, true);

  const brokenResult = runCli(['check', '--packet', brokenDir]);
  assert.equal(brokenResult.status, 1);
  assert.equal(JSON.parse(brokenResult.stdout).ok, false);
});

test('exits with code 2 for an unknown subcommand', () => {
  const result = runCli(['unknown']);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when --packet is missing', () => {
  const result = runCli(['check']);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when check gets an unknown flag', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const result = runCli(['check', '--packet', packetDir, '--unknown']);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when the --packet directory is missing', () => {
  const missingDir = path.join(os.tmpdir(), 'missing-loop-packet-' + process.pid);
  const result = runCli(['check', '--packet', missingDir]);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when goal.md is missing', (t) => {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-contract-'));
  t.after(() => fs.rmSync(packetDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding listed', 'node inspect.cjs'],
  ]), 'utf8');
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('exits with code 2 when loop.md is missing', (t) => {
  const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-contract-'));
  t.after(() => fs.rmSync(packetDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal('list', '3 rounds'), 'utf8');
  const result = runCli(['check', '--packet', packetDir]);
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).ok, false);
});

test('reports every stop value from status and leaves ready empty after a stop', (t) => {
  const blockedDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  writeState(blockedDir, [runnerRow(blockedDir, { item: 'inspect', status: 'failed' })]);
  const blocked = runCli(['status', '--packet', blockedDir]);
  assert.equal(blocked.status, 0);
  assert.equal(readJsonResult(blocked).stop, 'blocked');
  const blockedNext = readJsonResult(runCli(['next', '--packet', blockedDir]));
  assert.deepEqual(blockedNext.ready, []);

  const doneDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  writeState(doneDir, [runnerRow(doneDir, { item: 'inspect', status: 'verified' })]);
  assert.equal(readJsonResult(runCli(['status', '--packet', doneDir])).stop, 'done');

  const continueDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', continueDir])).stop, 'continue');

  const noProgressDir = repeatPacket(t);
  writeState(noProgressDir, [
    runnerRow(noProgressDir, { item: 'inspect', area: 'source files', status: 'verified', findings: { p0: 1, p1: 0, fixed: 0 } }),
    runnerRow(noProgressDir, { item: 'inspect', area: 'test files', status: 'verified', findings: { p0: 0, p1: 1, fixed: 0 } }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', noProgressDir])).stop, 'no_progress');

  const cappedDir = repeatPacket(t, '1 rotation');
  writeState(cappedDir, [
    runnerRow(cappedDir, { item: 'inspect', area: 'source files', status: 'verified', findings: { p0: 1, p1: 0, fixed: 1 } }),
    runnerRow(cappedDir, { item: 'inspect', area: 'test files', status: 'verified', findings: { p0: 0, p1: 1, fixed: 0 } }),
  ]);
  const capped = readJsonResult(runCli(['status', '--packet', cappedDir]));
  assert.equal(capped.stop, 'capped');
  assert.equal(capped.round, 2);

  const zeroCapDir = repeatPacket(t, '0 rotations');
  assert.equal(readJsonResult(runCli(['status', '--packet', zeroCapDir])).stop, 'capped');

  const rotationDoneDir = repeatPacket(t);
  writeState(rotationDoneDir, [
    runnerRow(rotationDoneDir, { item: 'inspect', area: 'source files', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } }),
    runnerRow(rotationDoneDir, { item: 'inspect', area: 'test files', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', rotationDoneDir])).stop, 'done');
});

test('status reports the last completed round findings and open items when capped', (t) => {
  const packetDir = repeatPacket(t, '1 rotation', { repeatLines: ['repeat: inspect over src'] });
  const record = runCli(runRecordArgs(packetDir, 'inspect', [
    '--area', 'src',
    '--p0', '0',
    '--p1', '2',
    '--fixed', '1',
  ]));
  assert.equal(record.status, 0, record.stderr);

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'capped');
  assert.deepEqual(status.findings, { p0: 0, p1: 2, fixed: 1 });
  assert.deepEqual(status.open_items, []);
});

test('status counts progress in a clean completed round when a non-repeat item remains', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'findings are recorded', 'true'],
    ['report', 'inspect', 'local agent', 'no', 'report is recorded', 'true'],
  ], { repeatLines: ['repeat: inspect over a, b'] }), { git: true });

  for (const area of ['a', 'b']) {
    const record = runCli(runRecordArgs(packetDir, 'inspect', [
      '--area', area,
      '--p0', '0',
      '--p1', '0',
      '--fixed', '0',
    ]));
    assert.equal(record.status, 0, record.stderr);
  }

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'continue');
  assert.equal(status.items_done, 2);
  assert.deepEqual(status.open_items, [{ id: 'report', area: null }]);
});

test('counts findings from non-repeat rows in the completed rotation', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['review', '', 'local agent', 'no', 'findings are recorded', 'node review.cjs'],
    ['audit', '', 'local agent', 'no', 'audit result is recorded', 'node audit.cjs'],
  ], { repeatLines: ['repeat: review over source files'] }), { git: true });
  writeState(packetDir, [
    runnerRow(packetDir, { item: 'audit', status: 'verified', findings: { p0: 1, p1: 0, fixed: 0 } }),
    runnerRow(packetDir, { item: 'review', area: 'source files', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } }),
  ]);

  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'no_progress');
});

test('tracks failed repeat items by area regardless of record order', (t) => {
  const recordOrders = [
    [
      { item: 'inspect', area: 'a', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'fix', area: 'a', status: 'failed' },
      { item: 'inspect', area: 'b', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'fix', area: 'b', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
    ],
    [
      { item: 'inspect', area: 'a', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'inspect', area: 'b', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'fix', area: 'b', status: 'verified', findings: { p0: 0, p1: 0, fixed: 0 } },
      { item: 'fix', area: 'a', status: 'failed' },
    ],
  ];

  for (const records of recordOrders) {
    const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
      ['inspect', '', 'local agent', 'no', 'findings are recorded', 'node inspect.cjs'],
      ['fix', 'inspect', 'local agent', 'yes', 'fix is verified', 'git diff --check'],
    ], { repeatLines: ['repeat: inspect, fix over a, b'] }), { git: true });
    writeState(packetDir, records.map((record) => runnerRow(packetDir, record)));

    assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');
    assert.deepEqual(readJsonResult(runCli(['next', '--packet', packetDir])).ready, []);
  }
});

test('next returns only the first ready writer in table order', (t) => {
  const packetDir = listPacket(t, [
    ['write-first', '', 'local agent', 'yes', 'first diff is present', 'git diff --check'],
    ['write-second', '', 'local agent', 'yes', 'second diff is present', 'git diff --check'],
  ]);
  const result = runCli(['next', '--packet', packetDir]);
  assert.equal(result.status, 0);
  assert.deepEqual(readJsonResult(result).ready.map((item) => item.id), ['write-first']);
});

test('next walks repeat areas in their declared order', (t) => {
  const packetDir = repeatPacket(t, '3 rotations', {
    rows: [
      ['inspect', '', 'local agent', 'no', 'finding is recorded', 'true'],
      ['repair', 'inspect', 'local agent', 'yes', 'fix is verified', 'true'],
    ],
    repeatLines: ['repeat: inspect, repair over z-area, a-area'],
  });
  const first = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(first.ready[0].area, 'z-area');
  assert.equal(first.ready[0].id, 'inspect');

  const firstRecord = runCli(runRecordArgs(packetDir, 'inspect', ['--area', 'z-area', '--p0', '0', '--p1', '0', '--fixed', '0']));
  assert.equal(firstRecord.status, 0);
  assert.equal(readJsonResult(firstRecord).area, 'z-area');
  const repair = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(repair.ready[0].id, 'repair');
  assert.equal(repair.ready[0].area, 'z-area');

  const repairRecord = runCli(runRecordArgs(packetDir, 'repair', ['--area', 'z-area', '--p0', '0', '--p1', '0', '--fixed', '0']));
  assert.equal(repairRecord.status, 0);
  const second = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(second.ready[0].id, 'inspect');
  assert.equal(second.ready[0].area, 'a-area');

  const secondRecord = runCli(runRecordArgs(packetDir, 'inspect', ['--area', 'a-area', '--p0', '0', '--p1', '0', '--fixed', '0']));
  assert.equal(secondRecord.status, 0);
  assert.equal(readJsonResult(secondRecord).round, 1);
});

test('repeat items wait for their non-repeat dependencies', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['setup', '', 'local agent', 'no', 'setup is complete', 'true'],
    ['inspect', 'setup', 'local agent', 'no', 'finding is recorded', 'true'],
  ], { repeatLines: ['repeat: inspect over source files, test files'] }), { git: true });

  const first = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(first.ready.map((item) => item.id), ['setup']);
  const setup = runCli(runRecordArgs(packetDir, 'setup'));
  assert.equal(setup.status, 0);
  const next = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.equal(next.ready[0].id, 'inspect');
  assert.equal(next.ready[0].area, 'source files');
});

test('a non-repeat item between repeat items does not deadlock the rotation', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'findings are recorded', 'true'],
    ['report', 'inspect', 'local agent', 'no', 'report is recorded', 'true'],
    ['repair', 'report, inspect', 'local agent', 'yes', 'fix is verified', 'true'],
  ], { repeatLines: ['repeat: inspect, repair over first area, second area'] }), { git: true });

  const inspect = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(inspect.ready.map((item) => [item.id, item.area]), [['inspect', 'first area']]);
  assert.equal(runCli(runRecordArgs(packetDir, 'inspect', ['--area', 'first area', '--p0', '0', '--p1', '0', '--fixed', '0'])).status, 0);

  const report = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(report.ready.map((item) => [item.id, item.area]), [['report', null]]);
  assert.equal(runCli(runRecordArgs(packetDir, 'report')).status, 0);

  const repair = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(repair.ready.map((item) => [item.id, item.area]), [['repair', 'first area']]);
  assert.equal(runCli(runRecordArgs(packetDir, 'repair', ['--area', 'first area', '--p0', '0', '--p1', '0', '--fixed', '0'])).status, 0);

  const secondArea = readJsonResult(runCli(['next', '--packet', packetDir]));
  assert.deepEqual(secondArea.ready.map((item) => [item.id, item.area]), [['inspect', 'second area']]);
});

test('a non-repeat item after the last repeat item runs before the rotation is done', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'findings are recorded', 'true'],
    ['report', 'inspect', 'local agent', 'no', 'report is recorded', 'true'],
  ], { repeatLines: ['repeat: inspect over a, b'] }), { git: true });

  for (const area of ['a', 'b']) {
    const record = runCli(runRecordArgs(packetDir, 'inspect', ['--area', area, '--p0', '0', '--p1', '0', '--fixed', '0']));
    assert.equal(record.status, 0, record.stderr);
  }

  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'continue');
  assert.deepEqual(readJsonResult(runCli(['next', '--packet', packetDir])).ready.map((item) => [item.id, item.area]), [['report', null]]);

  const report = runCli(runRecordArgs(packetDir, 'report'));
  assert.equal(report.status, 0, report.stderr);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('record appends one timestamped row and prints the row', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  const result = runCli(runRecordArgs(packetDir, 'inspect', ['--p0', '1', '--note', 'checked']));
  assert.equal(result.status, 0);
  const printed = readJsonResult(result);
  assert.equal(printed.packet_path, '.');
  assert.equal(printed.worktree, fs.realpathSync(packetDir));
  assert.equal(printed.round, 1);
  assert.equal(printed.area, null);
  assert.equal(printed.status, 'verified');
  assert.deepEqual(printed.verify, { cmd: 'true', exit: 0, timed_out: false, output_tail: '' });
  assert.deepEqual(printed.findings, { p0: 1, p1: 0, fixed: 0 });
  assert.equal(printed.note, 'checked');
  assert.equal(Number.isNaN(Date.parse(printed.ts)), false);
  const lines = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
  assert.deepEqual(JSON.parse(lines[0]), printed);
});

test('record appends a separate row when the state file lacks a final newline', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.writeFileSync(statePath, fs.readFileSync(statePath, 'utf8').replace(/\n$/, ''), 'utf8');

  const result = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(result.status, 0);
  assert.equal(readJsonResult(result).status, 'verified');
  const lines = fs.readFileSync(statePath, 'utf8').trim().split('\n');
  assert.equal(lines.length, 2);
  assert.equal(JSON.parse(lines[0]).status, 'failed');
  assert.equal(JSON.parse(lines[1]).status, 'verified');
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('status refuses a state file whose second line is invalid JSON', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.writeFileSync(statePath, JSON.stringify(runnerRow(packetDir, { item: 'inspect', status: 'failed' })) + '\nnot json\n', 'utf8');

  const result = runCli(['status', '--packet', packetDir]);
  assert.equal(result.status, 1);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes('invalid JSON on line 2')), output.errors.join('\n'));
});

test('a self-reported verified record is refused and the refusal names --run', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  assertRecordRefusalUnchanged(packetDir, [
    '--item', 'inspect',
    '--status', 'verified',
    '--verify-cmd', 'true',
    '--exit', '0',
  ], 'verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item inspect --run');
});

test('record --run refuses a verify command that differs from the declared or repaired verify', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node check.cjs'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  assertRecordRefusalUnchanged(packetDir, [
    '--item', 'inspect',
    '--run',
    '--verify-cmd', 'node other.cjs',
  ], 'record --run verifies the item\'s declared verify or its repaired verify; drop --verify-cmd');
});

test('record --run executes the repaired new command and stores it as verified', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node check.cjs'],
  ]);
  const repaired = runCli(recordArgs(packetDir, 'inspect', 'repaired', [
    '--old-cmd', 'node check.cjs',
    '--reason', 'the check needed a strict flag',
    '--new-cmd', 'node -e "process.exit(0)"',
  ]));
  assert.equal(repaired.status, 0, repaired.stderr);

  const verified = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(verified.status, 0, verified.stderr);
  assert.deepEqual(readJsonResult(verified).verify, {
    cmd: 'node -e "process.exit(0)"',
    exit: 0,
    timed_out: false,
    output_tail: '',
  });
});

test('verified repeat rotation records require every findings count without changing state', (t) => {
  const countFlags = [['--p0', '0'], ['--p1', '0'], ['--fixed', '0']];
  const expectedError = 'verified rotation record requires --p0, --p1 and --fixed';

  for (const [missingFlag] of countFlags) {
    const packetDir = repeatPacket(t, '3 rotations', { repeatLines: ['repeat: inspect over source files'] });
    writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', area: 'source files', status: 'failed' })]);
    const statePath = path.join(packetDir, 'loop-state.jsonl');
    fs.writeFileSync(statePath, fs.readFileSync(statePath, 'utf8').replace(/\n$/, ''), 'utf8');
    const suppliedFlags = countFlags.filter(([flag]) => flag !== missingFlag).flat();

    assertRecordRefusalUnchanged(packetDir, [
      '--item', 'inspect',
      '--run',
      '--area', 'source files',
      ...suppliedFlags,
    ], expectedError);
  }
});

test('verified repeat rotation record succeeds with all findings counts', (t) => {
  const packetDir = repeatPacket(t, '3 rotations', { repeatLines: ['repeat: inspect over source files'] });
  const result = runCli(runRecordArgs(packetDir, 'inspect', [
    '--area', 'source files',
    '--p0', '0',
    '--p1', '0',
    '--fixed', '0',
  ]));

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readJsonResult(result).findings, { p0: 0, p1: 0, fixed: 0 });
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('failed and repaired repeat rotation records can omit findings counts', (t) => {
  const packetDir = repeatPacket(t, '3 rotations', { repeatLines: ['repeat: inspect over source files'] });
  const failed = runCli(recordArgs(packetDir, 'inspect', 'failed', ['--area', 'source files']));
  assert.equal(failed.status, 0, failed.stderr);
  assert.equal(readJsonResult(failed).findings, null);

  const repaired = runCli(recordArgs(packetDir, 'inspect', 'repaired', [
    '--area', 'source files',
    '--old-cmd', 'old check',
    '--reason', 'why it failed',
    '--new-cmd', 'new check',
  ]));
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.equal(readJsonResult(repaired).findings, null);
});

test('verified graph records can omit findings counts', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '3 generations'), makeLoop([
    ['setup', '', 'local agent', 'no', 'setup is complete', 'true'],
    ['inspect', 'setup', 'local agent', 'no', 'finding is listed', 'true'],
  ]), { git: true });
  const result = runCli(runRecordArgs(packetDir, 'setup'));

  assert.equal(result.status, 0, result.stderr);
  assert.equal(readJsonResult(result).findings, null);
});

test('repaired requires old command, reason and new command', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  writeState(packetDir, [runnerRow(packetDir, { item: 'inspect', status: 'failed' })]);
  const fields = [
    ['--old-cmd', 'old check'],
    ['--reason', 'why it failed'],
    ['--new-cmd', 'new check'],
  ];
  for (const omitted of ['--old-cmd', '--reason', '--new-cmd']) {
    const args = fields.filter(([flag]) => flag !== omitted).flat();
    assertRecordRefusalUnchanged(packetDir, ['--item', 'inspect', '--status', 'repaired', ...args]);
  }

  const result = runCli(recordArgs(packetDir, 'inspect', 'repaired', ['--old-cmd', 'old check', '--reason', 'why it failed', '--new-cmd', 'new check']));
  assert.equal(result.status, 0);
  assert.deepEqual(readJsonResult(result).repair, { old_cmd: 'old check', reason: 'why it failed', new_cmd: 'new check' });
});

test('record rejects a non-integer --p0 as a usage error', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  const result = runCli(runRecordArgs(packetDir, 'inspect', ['--p0', 'abc']));
  assert.equal(result.status, 2);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes('--p0 must be an integer')), output.errors.join('\n'));
});

test('deep-loop workflow records findings and shell-quotes free-text arguments', () => {
  const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');

  assert.match(workflow, /record_command: "[^\n]*--p0 \{p0_count\} --p1 \{p1_count\} --fixed \{fixed_count\}/);
  assert.match(workflow, /--verify-cmd '\{item\.verify\}'/);
  assert.ok(workflow.includes('area_argument: "Add --area \'{item.area}\' only when item.area is not null."'));
  assert.ok(workflow.includes('repair_arguments: "When status is repaired, append --old-cmd \'{old_verify}\' --reason \'{repair_reason}\' --new-cmd \'{new_verify}\'. Do not append these for other statuses."'));
  assert.ok(workflow.includes("the four-character shell sequence '\\\\''"));
  assert.match(workflow, /quoting_rule: "[^\n]*Never wrap a free-text value in double quotes/);
});

test('deep-loop workflow stops on runner error exits instead of reporting an undefined stop', () => {
  const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');
  const getNext = workflow.slice(workflow.indexOf('step_get_next:'), workflow.indexOf('step_check_stop:'));
  const status = workflow.slice(workflow.indexOf('step_status:'), workflow.indexOf('step_report:'));
  const dispatch = workflow.slice(workflow.indexOf('step_dispatch_ready:'), workflow.indexOf('phase_close:'));

  for (const step of [getNext, status]) {
    assert.match(step, /on_exit_1: "[^\n]*errors array/);
    assert.match(step, /on_exit_1: "[^\n]*BLOCKED/);
    assert.match(step, /on_exit_2: "[^\n]*usage/);
  }
  assert.match(getNext, /on_exit_1: "[^\n]*do not treat the error line as a stop value/i);
  assert.match(dispatch, /on_fail: "[^\n]*BLOCKED[^\n]*record exits nonzero/);
});

test('record refuses every invalid item and area binding without changing state', (t) => {
  const packetDir = createPacket(t, makeGoal('rotation', '3 rotations'), makeLoop([
    ['setup', '', 'local agent', 'no', 'setup is complete', 'node setup.cjs'],
    ['inspect', 'setup', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ], { repeatLines: ['repeat: inspect over source files, test files'] }), { git: true });
  writeState(packetDir, [runnerRow(packetDir, { item: 'setup', status: 'verified' })]);

  assertRecordRefusalUnchanged(packetDir, ['--item', 'unknown', '--status', 'failed']);
  assertRecordRefusalUnchanged(packetDir, ['--item', 'inspect', '--status', 'failed']);
  assertRecordRefusalUnchanged(packetDir, ['--item', 'inspect', '--status', 'failed', '--area', 'unknown']);
  assertRecordRefusalUnchanged(packetDir, ['--item', 'setup', '--status', 'failed', '--area', 'source files']);
});

test('existing rows bound to another packet path or worktree are refused', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const valid = runnerRow(packetDir, { item: 'inspect', status: 'failed' });
  const mismatches = [
    { ...valid, packet_path: 'other-packet' },
    { ...valid, worktree: path.join(path.dirname(packetDir), 'other-worktree') },
  ];
  for (const row of mismatches) {
    writeState(packetDir, [row]);
    const before = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8');
    for (const args of [
      ['next', '--packet', packetDir],
      ['status', '--packet', packetDir],
      ...[recordArgs(packetDir, 'inspect', 'failed')],
    ]) {
      const result = runCli(args);
      assert.equal(result.status, 1);
      assert.equal(readJsonResult(result).ok, false);
      assert.equal(fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8'), before);
    }
  }
});

test('each runner subcommand checks the contract before reading or writing state', (t) => {
  const packetDir = createPacket(t, makeGoal('list', null), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]), { git: true });
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  for (const args of [
    ['next', '--packet', packetDir],
    ['status', '--packet', packetDir],
    recordArgs(packetDir, 'inspect', 'failed'),
  ]) {
    const result = runCli(args);
    assert.equal(result.status, 1);
    assert.ok(readJsonResult(result).errors.some((error) => error.includes('must include a cap')));
    assert.equal(fs.existsSync(statePath), false);
  }
});

test('an edited contract is refused until rebind re-approves it', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const recorded = runCli(recordArgs(packetDir, 'inspect', 'repaired', [
    '--old-cmd', 'node inspect.cjs',
    '--reason', 'the check needs a new file',
    '--new-cmd', 'node inspect.cjs',
  ]));
  assert.equal(recorded.status, 0, recorded.stderr);
  assert.deepEqual(readJsonResult(recorded).contract, {
    goal_sha256: fileDigest(path.join(packetDir, 'goal.md')),
    loop_sha256: fileDigest(path.join(packetDir, 'loop.md')),
  });

  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.readFileSync(statePath);
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect-v2.cjs'],
  ]), 'utf8');

  for (const args of [
    ['next', '--packet', packetDir],
    ['status', '--packet', packetDir],
    recordArgs(packetDir, 'inspect', 'failed'),
  ]) {
    const result = runCli(args);
    assert.equal(result.status, 1, result.stderr);
    assert.deepEqual(readJsonResult(result).errors, ['goal.md or loop.md changed since the loop was approved; run rebind to re-approve']);
    assert.deepEqual(fs.readFileSync(statePath), before);
  }

  const rebound = runCli(['rebind', '--packet', packetDir]);
  assert.equal(rebound.status, 0, rebound.stderr);
  const rebindRow = readJsonResult(rebound);
  assert.equal(rebindRow.kind, 'rebind');
  assert.equal(rebindRow.packet_path, '.');
  assert.equal(rebindRow.worktree, fs.realpathSync(packetDir));
  assert.deepEqual(rebindRow.contract, {
    goal_sha256: fileDigest(path.join(packetDir, 'goal.md')),
    loop_sha256: fileDigest(path.join(packetDir, 'loop.md')),
  });
  const lines = fs.readFileSync(statePath, 'utf8').trim().split('\n');
  assert.deepEqual(JSON.parse(lines[lines.length - 1]), rebindRow);

  const next = runCli(['next', '--packet', packetDir]);
  assert.equal(next.status, 0, next.stderr);
  const ready = readJsonResult(next).ready;
  assert.deepEqual(ready.map((item) => item.id), ['inspect']);
  assert.equal(ready[0].verify, 'node inspect-v2.cjs');
});

test('rebind repairs state rows bound to another worktree', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  writeState(packetDir, [{
    ...runnerRow(packetDir, { item: 'inspect', status: 'failed' }),
    worktree: path.join(path.dirname(packetDir), 'other-worktree'),
  }]);
  const before = fs.readFileSync(statePath);

  const refused = runCli(['status', '--packet', packetDir]);
  assert.equal(refused.status, 1, refused.stderr);
  assert.deepEqual(readJsonResult(refused).errors, ['loop-state.jsonl is bound to a different packet or worktree']);
  assert.deepEqual(fs.readFileSync(statePath), before);

  const rebound = runCli(['rebind', '--packet', packetDir]);
  assert.equal(rebound.status, 0, rebound.stderr);
  const rebindRow = readJsonResult(rebound);
  assert.equal(rebindRow.kind, 'rebind');
  assert.equal(rebindRow.worktree, fs.realpathSync(packetDir));
  const lines = fs.readFileSync(statePath, 'utf8').trim().split('\n');
  assert.equal(lines.length, 2);
  assert.deepEqual(JSON.parse(lines[1]), rebindRow);

  const status = runCli(['status', '--packet', packetDir]);
  assert.equal(status.status, 0, status.stderr);
  assert.equal(readJsonResult(status).stop, 'blocked');
});

test('a symlinked state file is refused and its target is unchanged', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-state-target-'));
  t.after(() => fs.rmSync(targetDir, { recursive: true, force: true }));
  const targetPath = path.join(targetDir, 'loop-state.jsonl');
  const targetContents = JSON.stringify(runnerRow(packetDir, { item: 'inspect', status: 'failed' })) + '\n';
  fs.writeFileSync(targetPath, targetContents, 'utf8');
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.symlinkSync(targetPath, statePath);

  for (const args of [
    ['status', '--packet', packetDir],
    recordArgs(packetDir, 'inspect', 'verified', ['--verify-cmd', 'node inspect.cjs', '--exit', '0']),
  ]) {
    const result = runCli(args);
    assert.equal(result.status, 1, result.stderr);
    assert.deepEqual(readJsonResult(result).errors, ['loop-state.jsonl must be a regular file, not a symlink']);
  }
  assert.equal(fs.readFileSync(targetPath, 'utf8'), targetContents);
  assert.equal(fs.lstatSync(statePath).isSymbolicLink(), true);
});

test('a dangling state symlink is refused and its target is not created', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-state-target-'));
  t.after(() => fs.rmSync(targetDir, { recursive: true, force: true }));
  const targetPath = path.join(targetDir, 'missing-state.jsonl');
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.symlinkSync(targetPath, statePath);

  const result = runCli(recordArgs(packetDir, 'inspect', 'verified', ['--verify-cmd', 'node inspect.cjs', '--exit', '0']));
  assert.equal(result.status, 1, result.stderr);
  assert.deepEqual(readJsonResult(result).errors, ['loop-state.jsonl must be a regular file, not a symlink']);
  assert.equal(fs.existsSync(targetPath), false);
  assert.equal(fs.lstatSync(statePath).isSymbolicLink(), true);
});

test('a directory named loop-state.jsonl is refused', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node inspect.cjs'],
  ]);
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  fs.mkdirSync(statePath);

  for (const args of [
    ['status', '--packet', packetDir],
    recordArgs(packetDir, 'inspect', 'verified', ['--verify-cmd', 'node inspect.cjs', '--exit', '0']),
  ]) {
    const result = runCli(args);
    assert.equal(result.status, 1, result.stderr);
    assert.deepEqual(readJsonResult(result).errors, ['loop-state.jsonl must be a regular file']);
  }
  assert.equal(fs.lstatSync(statePath).isDirectory(), true);
});

test('a non-git packet binds the same through a symlinked directory and its real path', (t) => {
  const packetDir = createPacket(t, makeGoal('list', '3 rounds'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]));
  const linkPath = packetDir + '-link';
  fs.symlinkSync(packetDir, linkPath, 'dir');
  t.after(() => fs.unlinkSync(linkPath));

  const recorded = runCli(runRecordArgs(linkPath, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);
  const realDir = fs.realpathSync(packetDir);
  const row = readJsonResult(recorded);
  assert.equal(row.packet_path, realDir);
  assert.equal(row.worktree, realDir);

  const status = runCli(['status', '--packet', realDir]);
  assert.equal(status.status, 0, status.stderr);
  assert.equal(readJsonResult(status).stop, 'done');
});

function nestedPacket(t, rows) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-project-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const packetDir = path.join(root, 'specs', 'probe');
  fs.mkdirSync(packetDir, { recursive: true });
  fs.writeFileSync(path.join(packetDir, 'goal.md'), makeGoal('list', '3 rounds'), 'utf8');
  fs.writeFileSync(path.join(packetDir, 'loop.md'), makeLoop(rows), 'utf8');
  childProcess.execFileSync('git', ['init', '-q'], { cwd: root, stdio: 'ignore' });
  return { root, packetDir };
}

function assertRecordRefusedWith(packetDir, args, expectedText) {
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const before = fs.existsSync(statePath) ? fs.readFileSync(statePath) : null;
  const result = runCli(['record', '--packet', packetDir, ...args]);
  assert.equal(result.status, 1, result.stderr);
  const output = readJsonResult(result);
  assert.equal(output.ok, false);
  assert.ok(output.errors.some((error) => error.includes(expectedText)), output.errors.join('\n'));
  assert.deepEqual(fs.existsSync(statePath) ? fs.readFileSync(statePath) : null, before);
}

function appendState(packetDir, row) {
  const statePath = path.join(packetDir, 'loop-state.jsonl');
  const existing = fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8') : '';
  fs.writeFileSync(statePath, existing + JSON.stringify(row) + '\n', 'utf8');
}

test('record --run executes the declared verify in the project root and keeps its output tail', (t) => {
  const { root, packetDir } = nestedPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'cat marker.txt'],
  ]);
  fs.writeFileSync(path.join(root, 'marker.txt'), 'reached the project root\n', 'utf8');
  const subdirectory = path.join(root, 'sub');
  fs.mkdirSync(subdirectory);

  const result = runCli(runRecordArgs(packetDir, 'inspect'), { cwd: subdirectory });
  assert.equal(result.status, 0, result.stderr);
  const row = readJsonResult(result);
  assert.equal(row.status, 'verified');
  assert.deepEqual(row.verify, {
    cmd: 'cat marker.txt',
    exit: 0,
    timed_out: false,
    output_tail: 'reached the project root',
  });
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('record --run uses the invocation directory outside a git project and fails when the verify cannot find its file', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'cat marker.txt'],
  ]);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-cwd-'));
  t.after(() => fs.rmSync(workDir, { recursive: true, force: true }));

  const missing = runCli(runRecordArgs(packetDir, 'inspect'), { cwd: workDir });
  assert.equal(missing.status, 0, missing.stderr);
  const failedRow = readJsonResult(missing);
  assert.equal(failedRow.status, 'failed');
  assert.equal(failedRow.verify.exit, 1);
  assert.ok(failedRow.verify.output_tail.includes('marker.txt'), failedRow.verify.output_tail);
});

test('record --run appends a failed row with the observed exit code and a bounded output tail', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "for (let i = 0; i < 400; i += 1) console.log(\'line \' + i); console.error(\'check failed\'); process.exit(3)"'],
  ]);

  const result = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(result.status, 0, result.stderr);
  const row = readJsonResult(result);
  assert.equal(row.status, 'failed');
  assert.equal(row.verify.exit, 3);
  assert.equal(row.verify.timed_out, false);
  assert.equal(row.verify.output_tail.length, 2000);
  assert.ok(row.verify.output_tail.endsWith('check failed'), row.verify.output_tail);

  const lines = fs.readFileSync(path.join(packetDir, 'loop-state.jsonl'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');
});

test('record --run marks a timed out verify as failed without an exit code', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "setTimeout(() => process.exit(0), 5000)"'],
  ]);

  const result = runCli(runRecordArgs(packetDir, 'inspect'), { env: { LOOP_VERIFY_TIMEOUT_MS: '300' } });
  assert.equal(result.status, 0, result.stderr);
  const row = readJsonResult(result);
  assert.equal(row.status, 'failed');
  assert.equal(row.verify.timed_out, true);
  assert.equal(row.verify.exit, null);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');
});

test('record --run refuses a second mutating item while another writer is open', (t) => {
  const packetDir = listPacket(t, [
    ['write-first', '', 'local agent', 'yes', 'first diff is present', 'true'],
    ['write-second', '', 'local agent', 'yes', 'second diff is present', 'true'],
  ]);

  assertRecordRefusedWith(packetDir, ['--item', 'write-second', '--run'], 'while write-first is the open writer');

  const first = runCli(runRecordArgs(packetDir, 'write-first'));
  assert.equal(first.status, 0, first.stderr);
  assert.equal(readJsonResult(first).status, 'verified');

  const second = runCli(runRecordArgs(packetDir, 'write-second'));
  assert.equal(second.status, 0, second.stderr);
  assert.equal(readJsonResult(second).status, 'verified');
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'done');
});

test('record --run refuses an item whose after items are not verified', (t) => {
  const packetDir = createPacket(t, makeGoal('graph', '2 generations'), makeLoop([
    ['base', '', 'local agent', 'no', 'base is complete', 'true'],
    ['child', 'base', 'local agent', 'no', 'child is complete', 'true'],
  ]), { git: true });

  assertRecordRefusedWith(packetDir, ['--item', 'child', '--run'], 'ready now: base');
  assertRecordRefusedWith(packetDir, ['--item', 'child', '--status', 'failed'], 'record requires a ready item');

  const base = runCli(runRecordArgs(packetDir, 'base'));
  assert.equal(base.status, 0, base.stderr);
  const child = runCli(runRecordArgs(packetDir, 'child'));
  assert.equal(child.status, 0, child.stderr);
  assert.equal(readJsonResult(child).status, 'verified');
});

test('record is refused at every terminal stop', (t) => {
  const doneDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  writeState(doneDir, [runnerRow(doneDir, { item: 'inspect', status: 'verified' })]);
  assertRecordRefusedWith(doneDir, ['--item', 'inspect', '--run'], 'while the loop stop is done');

  const cappedDir = repeatPacket(t, '1 rotation', { repeatLines: ['repeat: inspect over src'] });
  writeState(cappedDir, [
    runnerRow(cappedDir, { item: 'inspect', area: 'src', status: 'verified', findings: { p0: 1, p1: 0, fixed: 1 } }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', cappedDir])).stop, 'capped');
  assertRecordRefusedWith(cappedDir, ['--item', 'inspect', '--run', '--area', 'src', '--p0', '0', '--p1', '0', '--fixed', '0'], 'while the loop stop is capped');

  const noProgressDir = repeatPacket(t);
  writeState(noProgressDir, [
    runnerRow(noProgressDir, { item: 'inspect', area: 'source files', status: 'verified', findings: { p0: 1, p1: 0, fixed: 0 } }),
    runnerRow(noProgressDir, { item: 'inspect', area: 'test files', status: 'verified', findings: { p0: 0, p1: 1, fixed: 0 } }),
  ]);
  assert.equal(readJsonResult(runCli(['status', '--packet', noProgressDir])).stop, 'no_progress');
  assertRecordRefusedWith(noProgressDir, ['--item', 'inspect', '--run', '--area', 'source files', '--p0', '0', '--p1', '0', '--fixed', '1'], 'while the loop stop is no_progress');
});

test('a failed item stays recoverable through repaired until its verify passes', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "process.exit(1)"'],
    ['report', 'inspect', 'local agent', 'no', 'report is written', 'true'],
  ]);

  const failed = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(failed.status, 0, failed.stderr);
  assert.equal(readJsonResult(failed).status, 'failed');
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');

  assertRecordRefusedWith(packetDir, ['--item', 'report', '--run'], 'record requires a ready item');

  const repaired = runCli(recordArgs(packetDir, 'inspect', 'repaired', [
    '--old-cmd', 'node -e "process.exit(1)"',
    '--reason', 'the check must read the new file',
    '--new-cmd', 'true',
  ]));
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'continue');

  const verified = runCli(runRecordArgs(packetDir, 'inspect'));
  assert.equal(verified.status, 0, verified.stderr);
  const row = readJsonResult(verified);
  assert.equal(row.status, 'verified');
  assert.deepEqual(row.verify, { cmd: 'true', exit: 0, timed_out: false, output_tail: '' });

  const status = readJsonResult(runCli(['status', '--packet', packetDir]));
  assert.equal(status.stop, 'continue');
  assert.deepEqual(status.open_items, [{ id: 'report', area: null }]);
});

test('record writes are refused at done, capped and no_progress for failed and repaired rows too', (t) => {
  const doneDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  writeState(doneDir, [runnerRow(doneDir, { item: 'inspect', status: 'verified' })]);
  assertRecordRefusedWith(doneDir, ['--item', 'inspect', '--status', 'failed'], 'while the loop stop is done');
  assertRecordRefusedWith(doneDir, ['--item', 'inspect', '--status', 'repaired', '--old-cmd', 'a', '--reason', 'b', '--new-cmd', 'c'], 'while the loop stop is done');
});

test('status sums findings for list and graph loops and counts only the latest row per item', (t) => {
  const listDir = listPacket(t, [
    ['review', '', 'local agent', 'no', 'findings are listed', 'true'],
    ['audit', '', 'local agent', 'no', 'findings are listed', 'true'],
  ]);
  writeState(listDir, [
    runnerRow(listDir, { item: 'review', status: 'verified', findings: { p0: 1, p1: 2, fixed: 1 } }),
    runnerRow(listDir, { item: 'audit', status: 'verified', findings: { p0: 0, p1: 3, fixed: 2 } }),
  ]);
  assert.deepEqual(readJsonResult(runCli(['status', '--packet', listDir])).findings, { p0: 1, p1: 5, fixed: 3 });

  appendState(listDir, runnerRow(listDir, { item: 'review', status: 'verified', findings: { p0: 0, p1: 1, fixed: 3 } }));
  assert.deepEqual(readJsonResult(runCli(['status', '--packet', listDir])).findings, { p0: 0, p1: 4, fixed: 5 });

  const graphDir = createPacket(t, makeGoal('graph', '2 generations'), makeLoop([
    ['correctness', '', 'local agent', 'no', 'finding is listed', 'true'],
    ['security', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]), { git: true });
  writeState(graphDir, [
    runnerRow(graphDir, { item: 'correctness', status: 'verified', findings: { p0: 0, p1: 2, fixed: 0 } }),
    runnerRow(graphDir, { item: 'security', status: 'verified', findings: { p0: 1, p1: 0, fixed: 1 } }),
  ]);
  assert.deepEqual(readJsonResult(runCli(['status', '--packet', graphDir])).findings, { p0: 1, p1: 2, fixed: 1 });
});

test('rebind pins the approved contract so an edit before the first record is refused', (t) => {
  const pinnedDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  const pinned = runCli(['rebind', '--packet', pinnedDir]);
  assert.equal(pinned.status, 0, pinned.stderr);
  const recorded = runCli(runRecordArgs(pinnedDir, 'inspect'));
  assert.equal(recorded.status, 0, recorded.stderr);

  const editedDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);
  assert.equal(runCli(['rebind', '--packet', editedDir]).status, 0);
  fs.writeFileSync(path.join(editedDir, 'loop.md'), makeLoop([
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "process.exit(0)"'],
  ]), 'utf8');
  assertRecordRefusedWith(editedDir, ['--item', 'inspect', '--run'], 'changed since the loop was approved');
});

test('record --run takes no status, exit or repair flags', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'true'],
  ]);

  for (const args of [
    ['--item', 'inspect', '--run', '--status', 'failed'],
    ['--item', 'inspect', '--run', '--old-cmd', 'a', '--reason', 'b', '--new-cmd', 'c'],
  ]) {
    const result = runCli(['record', '--packet', packetDir, ...args]);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(readJsonResult(result).ok, false);
  }
  assert.equal(fs.existsSync(path.join(packetDir, 'loop-state.jsonl')), false);
});

test('a caller-supplied exit code cannot make a failed verify verified', (t) => {
  const packetDir = listPacket(t, [
    ['inspect', '', 'local agent', 'no', 'finding is listed', 'node -e "process.exit(3)"'],
  ]);

  const result = runCli(runRecordArgs(packetDir, 'inspect', [
    '--status', 'verified',
    '--verify-cmd', 'node -e "process.exit(3)"',
    '--exit', '0',
  ]));
  assert.equal(result.status, 0, result.stderr);
  const row = readJsonResult(result);
  assert.equal(row.status, 'failed');
  assert.equal(row.verify.exit, 3);
  assert.equal(row.verify.timed_out, false);
  assert.equal(readJsonResult(runCli(['status', '--packet', packetDir])).stop, 'blocked');
});
