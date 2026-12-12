// ───────────────────────────────────────────────────────────────────
// MODULE: Loop contract checker
// ───────────────────────────────────────────────────────────────────
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const childProcess = require('node:child_process');
const { LOOP_EXIT_PATTERN, findLoopCap } = require('./loop-patterns.cjs');

const EXPECTED_COLUMNS = ['id', 'after', 'executor', 'mutates', 'evidence bar', 'verify'];
const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UsageError';
  }
}

function addError(errors, message) {
  if (!errors.includes(message)) {
    errors.push(message);
  }
}

function splitMarkdownRow(line) {
  let text = line.trim();
  if (text.startsWith('|')) {
    text = text.slice(1);
  }
  if (text.endsWith('|') && !text.endsWith('\\|')) {
    text = text.slice(0, -1);
  }

  const cells = [];
  let cell = '';
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '\\' && text[index + 1] === '|') {
      cell += '|';
      index += 1;
    } else if (character === '|') {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += character;
    }
  }
  cells.push(cell.trim());
  return cells;
}

function maskQuotedText(text) {
  return String(text).replace(/`[^`]*`/g, ' ').replace(/"[^"]*"/g, ' ');
}

function findDecisionLoopRows(goalText) {
  const lines = goalText.split(/\r?\n/);
  const headingIndex = lines.findIndex((line) => /^#{1,6}\s+(?:\d+\.\s*)?Decisions\s*$/i.test(line.trim()));
  if (headingIndex < 0) {
    return [];
  }

  const headingLevel = lines[headingIndex].trim().match(/^#+/)[0].length;
  let endIndex = lines.length;
  for (let index = headingIndex + 1; index < lines.length; index += 1) {
    const nextHeading = lines[index].trim().match(/^(#+)\s+/);
    if (nextHeading && nextHeading[1].length <= headingLevel) {
      endIndex = index;
      break;
    }
  }

  const rows = [];
  const section = lines.slice(headingIndex + 1, endIndex).join('\n');
  for (const block of collectPipeBlocks(section)) {
    const tableRows = block.map(splitMarkdownRow);
    const separatorIndex = tableRows.findIndex((cells, index) => index > 0 && cells.length > 1 && cells.every(isSeparatorCell));
    if (separatorIndex < 1) {
      continue;
    }
    for (const cells of tableRows.slice(separatorIndex + 1)) {
      const text = cells.join(' | ');
      if (/\bLoop\s*:\s*(?:list|rotation|graph)\b/i.test(maskQuotedText(text))) {
        rows.push({ cells, text });
      }
    }
  }
  return rows;
}

function parseGoal(goalText) {
  const errors = [];
  const loopRows = findDecisionLoopRows(goalText);
  if (loopRows.length === 0) {
    addError(errors, 'goal.md Decisions table has no Loop row declaring list, rotation or graph');
    return { shape: null, cap: null, errors };
  }
  if (loopRows.length > 1) {
    addError(errors, 'goal.md Decisions table must contain only one Loop row');
  }

  const row = maskQuotedText(loopRows[0].text);
  const shapeMatch = /\bLoop\s*:\s*(list|rotation|graph)\b/i.exec(row);
  if (!shapeMatch) {
    addError(errors, 'goal.md Loop row must declare list, rotation or graph');
    return { shape: null, cap: null, errors };
  }

  const shape = shapeMatch[1].toLowerCase();
  const cap = findLoopCap(row);
  if (cap === null) {
    addError(errors, 'goal.md Loop row must include a cap before rounds, rotations, cycles, passes, generations, re-runs or re-reviews');
  }

  if (!LOOP_EXIT_PATTERN.test(row)) {
    addError(errors, 'goal.md Loop row must name a no-progress exit');
  }

  return { shape, cap, errors };
}

function collectPipeBlocks(text) {
  const blocks = [];
  let current = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.includes('|')) {
      current.push(line);
    } else if (current.length > 0) {
      blocks.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    blocks.push(current);
  }
  return blocks;
}

function normalizeHeaderCell(cell) {
  return cell.trim();
}

function isSeparatorCell(cell) {
  return /^:?-{3,}:?$/.test(cell.trim());
}

function parseRepeatLine(line, errors) {
  const match = /^\s*repeat:\s*(.*?)\s+over(?:\s+(.*?))?\s*$/i.exec(line);
  if (!match) {
    addError(errors, 'loop.md repeat line must use the form repeat: <id>, <id> over <area>, <area>');
    return null;
  }

  const items = match[1].split(',').map((item) => item.trim());
  const areas = (match[2] || '').split(',').map((area) => area.trim()).filter((area) => area.length > 0);
  if (items.some((item) => item.length === 0)) {
    addError(errors, 'loop.md repeat line must name at least one non-empty item id');
  }
  if (areas.length === 0) {
    addError(errors, 'loop.md repeat line must name a non-empty area list');
  }
  const seenItems = new Set();
  for (const item of items) {
    if (item.length === 0) {
      continue;
    }
    if (seenItems.has(item)) {
      addError(errors, 'loop.md repeat line names item id "' + item + '" more than once');
    }
    seenItems.add(item);
  }
  const seenAreas = new Set();
  for (const area of areas) {
    if (seenAreas.has(area)) {
      addError(errors, 'loop.md repeat line names area "' + area + '" more than once');
    }
    seenAreas.add(area);
  }
  return { items, areas };
}

function detectCycle(items) {
  const firstItemById = new Map();
  for (const item of items) {
    if (!firstItemById.has(item.id)) {
      firstItemById.set(item.id, item);
    }
  }

  const state = new Map();
  let hasCycle = false;
  function visit(id) {
    state.set(id, 1);
    const item = firstItemById.get(id);
    for (const dependency of item.after) {
      if (!firstItemById.has(dependency)) {
        continue;
      }
      if (state.get(dependency) === 1) {
        hasCycle = true;
      } else if (state.get(dependency) !== 2) {
        visit(dependency);
      }
    }
    state.set(id, 2);
  }

  for (const id of firstItemById.keys()) {
    if (state.get(id) === undefined) {
      visit(id);
    }
  }
  return hasCycle;
}

function parseLoop(loopText) {
  const errors = [];
  const tableBlocks = collectPipeBlocks(loopText);
  if (tableBlocks.length === 0) {
    addError(errors, 'loop.md must contain one six-column markdown table');
    return { items: [], repeat: null, hasRepeatLine: false, errors };
  }
  if (tableBlocks.length > 1) {
    addError(errors, 'loop.md must contain exactly one markdown table');
  }

  const rows = tableBlocks[0].map(splitMarkdownRow);
  const header = rows[0] || [];
  const normalizedHeader = header.map(normalizeHeaderCell);
  const hasExpectedColumns = normalizedHeader.length === EXPECTED_COLUMNS.length
    && EXPECTED_COLUMNS.every((column, index) => normalizedHeader[index] === column);
  if (!hasExpectedColumns) {
    addError(errors, 'loop.md table columns must be exactly id, after, executor, mutates, evidence bar, verify in that order');
  }

  const separator = rows[1] || [];
  const hasSeparator = separator.length === EXPECTED_COLUMNS.length && separator.every(isSeparatorCell);
  if (!hasSeparator) {
    addError(errors, 'loop.md table must have a six-column markdown separator row');
  }

  const items = [];
  const dataRows = rows.slice(hasSeparator ? 2 : 1);
  for (const cells of dataRows) {
    if (cells.length !== EXPECTED_COLUMNS.length) {
      addError(errors, 'each loop.md table row must contain six columns');
      continue;
    }

    const [id, afterCell, executor, mutatesCell, evidenceBar, verify] = cells;
    if (!ID_PATTERN.test(id)) {
      addError(errors, 'loop.md item id "' + id + '" must match ^[a-z0-9][a-z0-9-]*$');
    }
    if (executor.trim().length === 0) {
      addError(errors, 'loop.md item "' + id + '" has an empty executor');
    }
    if (mutatesCell !== 'yes' && mutatesCell !== 'no') {
      addError(errors, 'loop.md item "' + id + '" mutates value must be yes or no');
    }
    if (evidenceBar.trim().length === 0) {
      addError(errors, 'loop.md item "' + id + '" has an empty evidence bar');
    }
    if (verify.trim().length === 0) {
      addError(errors, 'loop.md item "' + id + '" has an empty verify value');
    }

    let after = [];
    if (afterCell.trim().length > 0) {
      after = afterCell.split(',').map((dependency) => dependency.trim());
      if (after.some((dependency) => dependency.length === 0)) {
        addError(errors, 'loop.md item "' + id + '" has an empty after id');
        after = after.filter((dependency) => dependency.length > 0);
      }
    }

    items.push({
      id,
      after,
      executor: executor.trim(),
      mutates: mutatesCell === 'yes',
      evidenceBar: evidenceBar.trim(),
      verify: verify.trim(),
    });
  }

  const ids = new Set();
  for (const item of items) {
    if (ids.has(item.id)) {
      addError(errors, 'loop.md item id "' + item.id + '" is duplicated');
    }
    ids.add(item.id);
  }
  for (const item of items) {
    for (const dependency of item.after) {
      if (!ids.has(dependency)) {
        addError(errors, 'loop.md item "' + item.id + '" has unknown after id "' + dependency + '"');
      }
    }
  }
  if (detectCycle(items)) {
    addError(errors, 'loop.md after edges must not form a cycle');
  }

  const repeatLines = loopText.split(/\r?\n/).filter((line) => /^\s*repeat\b/i.test(line));
  const hasRepeatLine = repeatLines.length > 0;
  let repeat = null;
  if (repeatLines.length > 1) {
    addError(errors, 'loop.md may contain only one repeat line');
  }
  if (repeatLines.length > 0) {
    repeat = parseRepeatLine(repeatLines[0], errors);
    if (repeat) {
      for (const id of repeat.items) {
        if (!ids.has(id)) {
          addError(errors, 'loop.md repeat line names unknown item id "' + id + '"');
        }
      }
    }
  }

  return { items, repeat, hasRepeatLine, errors };
}

function checkPacket(packetDir) {
  if (typeof packetDir !== 'string' || packetDir.trim().length === 0) {
    throw new UsageError('missing --packet directory');
  }

  const resolvedDir = path.resolve(packetDir);
  let directoryStat;
  try {
    directoryStat = fs.statSync(resolvedDir);
  } catch (error) {
    throw new UsageError('packet directory not found');
  }
  if (!directoryStat.isDirectory()) {
    throw new UsageError('packet path is not a directory');
  }

  const contents = {};
  for (const filename of ['goal.md', 'loop.md']) {
    const filePath = path.join(resolvedDir, filename);
    try {
      const fileStat = fs.statSync(filePath);
      if (!fileStat.isFile()) {
        throw new UsageError('packet is missing ' + filename);
      }
      contents[filename] = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      if (error instanceof UsageError) {
        throw error;
      }
      throw new UsageError('packet is missing or cannot read ' + filename);
    }
  }

  const goal = parseGoal(contents['goal.md']);
  const loop = parseLoop(contents['loop.md']);
  const errors = [...goal.errors, ...loop.errors];

  if (goal.shape === 'rotation' && !loop.hasRepeatLine) {
    addError(errors, 'rotation shape requires a repeat line');
  } else if (goal.shape !== null && goal.shape !== 'rotation' && loop.hasRepeatLine) {
    addError(errors, goal.shape + ' shape does not allow a repeat line. Declare Loop: rotation or remove the repeat line');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    shape: goal.shape,
    cap: goal.cap,
    items: loop.items,
    repeat: loop.repeat,
  };
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function contractDigests(packetDir) {
  const resolvedDir = path.resolve(packetDir);
  return {
    goal_sha256: sha256File(path.join(resolvedDir, 'goal.md')),
    loop_sha256: sha256File(path.join(resolvedDir, 'loop.md')),
  };
}

function printResult(result) {
  process.stdout.write(JSON.stringify(result) + '\n');
}

class RefusalError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RefusalError';
  }
}

function parseRunnerArgs(command, argv) {
  const allowed = new Set(['--packet']);
  const required = ['packet'];
  if (command === 'record') {
    for (const flag of ['--item', '--status', '--run', '--area', '--verify-cmd', '--exit', '--p0', '--p1', '--fixed', '--old-cmd', '--reason', '--new-cmd', '--note']) {
      allowed.add(flag);
    }
    required.push('item');
  }

  const values = {};
  const switches = new Set();
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const repeated = flag === '--run' ? switches.has(flag) : Object.prototype.hasOwnProperty.call(values, flag);
    if (!allowed.has(flag) || repeated) {
      throw new UsageError('usage: ' + command + ' --packet <dir>' + (command === 'record' ? ' --item <id> (--run | --status <failed|repaired>) [options]' : ''));
    }
    if (flag === '--run') {
      switches.add(flag);
      continue;
    }
    if (index + 1 >= argv.length || argv[index + 1].startsWith('--')) {
      throw new UsageError('missing value for ' + flag);
    }
    values[flag] = argv[index + 1];
    index += 1;
  }

  const options = {
    packet: values['--packet'] || null,
    item: values['--item'] || null,
    run: switches.has('--run'),
    status: values['--status'] || null,
    area: values['--area'],
    verifyCmd: values['--verify-cmd'],
    exit: undefined,
    p0: undefined,
    p1: undefined,
    fixed: undefined,
    oldCmd: values['--old-cmd'],
    reason: values['--reason'],
    newCmd: values['--new-cmd'],
    note: values['--note'] === undefined ? null : values['--note'],
  };

  for (const name of required) {
    if (options[name] === null) {
      throw new UsageError('missing --' + name + (name === 'packet' ? ' directory' : ' value'));
    }
  }
  if (command === 'record') {
    if (options.status === null && !options.run) {
      throw new UsageError('missing --status: pass --run to run the item verify, or --status failed or repaired');
    }
    if (options.status !== null && !['verified', 'failed', 'repaired'].includes(options.status)) {
      throw new UsageError('--status must be verified, failed or repaired');
    }
    if (options.run && options.status !== null && options.status !== 'verified') {
      throw new UsageError('--run records verified or failed from the observed exit, so it takes no --status ' + options.status);
    }
    if (options.run && (options.oldCmd !== undefined || options.reason !== undefined || options.newCmd !== undefined)) {
      throw new UsageError('--run executes the item verify, so it takes no repair flags; record a repair with --status repaired');
    }
    options.status = options.run ? null : options.status;
  }

  for (const [flag, key] of [['--exit', 'exit'], ['--p0', 'p0'], ['--p1', 'p1'], ['--fixed', 'fixed']]) {
    if (values[flag] !== undefined) {
      if (!/^-?\d+$/.test(values[flag])) {
        throw new UsageError(flag + ' must be an integer');
      }
      const number = Number(values[flag]);
      if (!Number.isSafeInteger(number) || (key !== 'exit' && number < 0)) {
        throw new UsageError(flag + ' is outside the supported range');
      }
      options[key] = number;
    }
  }

  return options;
}

function resolveBinding(packetDir) {
  const resolvedDir = path.resolve(packetDir);
  try {
    const repositoryRoot = path.resolve(childProcess.execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: resolvedDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim());
    const relativeDir = path.relative(repositoryRoot, fs.realpathSync(resolvedDir)).split(path.sep).join('/');
    return {
      packet_path: relativeDir || '.',
      worktree: repositoryRoot,
      project_root: repositoryRoot,
    };
  } catch (error) {
    // When Git lookup fails, both binding values use the real packet directory so a
    // symlinked directory binds the same as its target.
    const realDir = fs.realpathSync(resolvedDir);
    return {
      packet_path: realDir,
      worktree: realDir,
      project_root: path.resolve(process.cwd()),
    };
  }
}

// A symlinked state file can redirect reads and writes outside the packet, and a
// dangling link would be created as its target on append, so only a regular file
// is accepted. A directory, FIFO, socket or device at that path would block or
// crash the read, so those are refused too.
function assertRegularStateFile(statePath) {
  let stat;
  try {
    stat = fs.lstatSync(statePath);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw new RefusalError('unable to read loop-state.jsonl');
  }
  if (stat.isSymbolicLink()) {
    throw new RefusalError('loop-state.jsonl must be a regular file, not a symlink');
  }
  if (!stat.isFile()) {
    throw new RefusalError('loop-state.jsonl must be a regular file');
  }
}

function readState(packetDir, binding, options = {}) {
  const statePath = path.join(path.resolve(packetDir), 'loop-state.jsonl');
  assertRegularStateFile(statePath);
  let contents = '';
  try {
    if (fs.existsSync(statePath)) {
      contents = fs.readFileSync(statePath, 'utf8');
    }
  } catch (error) {
    throw new RefusalError('unable to read loop-state.jsonl');
  }

  const rows = [];
  const lines = contents.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index].trim().length === 0) continue;
    let row;
    try {
      row = JSON.parse(lines[index]);
    } catch (error) {
      throw new RefusalError('loop-state.jsonl contains invalid JSON on line ' + (index + 1));
    }
    if (!row || typeof row !== 'object') {
      throw new RefusalError('loop-state.jsonl is bound to a different packet or worktree');
    }
    rows.push(row);
  }

  if (options.anyBinding) {
    return { rows, statePath };
  }

  let latestRebind = -1;
  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index].kind === 'rebind') {
      latestRebind = index;
    }
  }

  // Rows written before the latest rebind may carry an older binding.
  for (let index = Math.max(latestRebind, 0); index < rows.length; index += 1) {
    const row = rows[index];
    if (row.packet_path !== binding.packet_path || row.worktree !== binding.worktree) {
      throw new RefusalError('loop-state.jsonl is bound to a different packet or worktree');
    }
  }
  return { rows, statePath };
}

// A hand-edited or copied state file can end without a newline; appending then
// merges two JSON objects into one invalid line.
function ensureTrailingNewline(statePath) {
  if (!fs.existsSync(statePath)) return;
  const existing = fs.readFileSync(statePath, 'utf8');
  if (existing.length > 0 && !existing.endsWith('\n')) {
    fs.appendFileSync(statePath, '\n', 'utf8');
  }
}

function latestRowsByItem(rows) {
  const latest = new Map();
  for (const row of rows) {
    if (row.kind === 'rebind') continue;
    latest.set(row.item, row);
  }
  return latest;
}

function latestUnitRow(rows, itemId, area, round) {
  let latest = null;
  for (const row of rows) {
    if (row.kind === 'rebind') continue;
    if (row.item === itemId && row.area === area && (round === undefined || row.round === round)) {
      latest = row;
    }
  }
  return latest;
}

function repeatItemSet(contract) {
  return new Set(contract.repeat ? contract.repeat.items : []);
}

function isRepeatUnitDone(rows, itemId, area, round) {
  const row = latestUnitRow(rows, itemId, area, round);
  return Boolean(row && row.status === 'verified');
}

function isRoundComplete(contract, rows, round) {
  return contract.repeat.items.every((itemId) => contract.repeat.areas.every((area) => isRepeatUnitDone(rows, itemId, area, round)));
}

function completedRounds(contract, rows) {
  if (contract.shape !== 'rotation' || !contract.repeat) return 0;
  let maximumRound = 0;
  for (const row of rows) {
    if (row.kind === 'rebind') continue;
    if (Number.isInteger(row.round) && row.round > maximumRound) maximumRound = row.round;
  }
  let completed = 0;
  while (completed < maximumRound && isRoundComplete(contract, rows, completed + 1)) {
    completed += 1;
  }
  return completed;
}

function countValue(value) {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function roundFindings(contract, rows, round) {
  let p0 = 0;
  let p1 = 0;
  let fixed = 0;
  const repeatSet = repeatItemSet(contract);
  const latestNonRepeatRows = latestRowsByItem(rows.filter((row) => row.kind !== 'rebind' && row.round === round));
  const rowsToCount = [];
  for (const itemId of contract.repeat.items) {
    for (const area of contract.repeat.areas) {
      rowsToCount.push(latestUnitRow(rows, itemId, area, round));
    }
  }
  for (const item of contract.items) {
    if (!repeatSet.has(item.id)) {
      rowsToCount.push(latestNonRepeatRows.get(item.id));
    }
  }
  for (const row of rowsToCount) {
    const findings = row && row.findings;
    p0 += countValue(findings && findings.p0);
    p1 += countValue(findings && findings.p1);
    fixed += countValue(findings && findings.fixed);
  }
  return { p0, p1, fixed };
}

function roundIsClean(contract, rows, round) {
  const findings = roundFindings(contract, rows, round);
  return findings.p0 + findings.p1 === 0;
}

// A graph or list loop has no rounds to compare, so status reports the counts
// its latest row per item carries. Only the latest row of an item counts, so a
// corrected or repeated record replaces the earlier one instead of adding to it.
function sumFindings(contract, rows) {
  const latestByItem = latestRowsByItem(rows);
  let p0 = 0;
  let p1 = 0;
  let fixed = 0;
  for (const item of contract.items) {
    const row = latestByItem.get(item.id);
    const findings = row && row.findings;
    p0 += countValue(findings && findings.p0);
    p1 += countValue(findings && findings.p1);
    fixed += countValue(findings && findings.fixed);
  }
  return { p0, p1, fixed };
}

function isNonRepeatDone(latestByItem, itemId) {
  const row = latestByItem.get(itemId);
  return Boolean(row && row.status === 'verified');
}

function getStatus(contract, rows) {
  const latestByItem = latestRowsByItem(rows);
  const repeatSet = repeatItemSet(contract);
  const failedItem = contract.items.find((item) => {
    if (repeatSet.has(item.id)) {
      return contract.repeat.areas.some((area) => {
        const row = latestUnitRow(rows, item.id, area);
        return row && row.status === 'failed';
      });
    }
    const row = latestByItem.get(item.id);
    return row && row.status === 'failed';
  });
  const completed = completedRounds(contract, rows);
  const round = contract.shape === 'rotation' ? completed + 1 : 1;
  const completedFindings = contract.shape === 'rotation' && completed > 0 ? roundFindings(contract, rows, completed) : null;
  const reportedFindings = contract.shape === 'rotation' ? completedFindings : sumFindings(contract, rows);
  const cleanCompletedRound = completedFindings !== null && completedFindings.p0 + completedFindings.p1 === 0;
  let stop = 'continue';
  let reason = 'work remains';

  if (failedItem) {
    stop = 'blocked';
    reason = 'latest row for ' + failedItem.id + ' is failed';
  } else if (contract.shape === 'rotation') {
    const nonRepeatDone = contract.items.every((item) => repeatSet.has(item.id) || isNonRepeatDone(latestByItem, item.id));
    if (cleanCompletedRound && nonRepeatDone) {
      stop = 'done';
      reason = 'the last completed round has no open findings';
    } else if (!cleanCompletedRound && completedFindings && completedFindings.fixed === 0 && completedFindings.p0 + completedFindings.p1 > 0) {
      stop = 'no_progress';
      reason = 'the last completed round left findings and fixed none';
    } else if (!cleanCompletedRound && completed >= contract.cap) {
      stop = 'capped';
      reason = 'the completed round count reached the cap';
    }
  } else if (contract.shape !== 'rotation' && contract.items.every((item) => isNonRepeatDone(latestByItem, item.id))) {
    stop = 'done';
    reason = 'every item is verified';
  }

  const totalUnits = contract.shape === 'rotation'
    ? contract.items.filter((item) => !repeatSet.has(item.id)).length + contract.repeat.items.length * contract.repeat.areas.length
    : contract.items.length;
  const progressRound = contract.shape === 'rotation' && completed > 0 && (
    (stop !== 'continue' && stop !== 'blocked') || (stop === 'continue' && cleanCompletedRound)
  )
    ? completed
    : round;
  let doneUnits = 0;
  const openItems = [];
  for (const item of contract.items) {
    if (repeatSet.has(item.id)) {
      for (const area of contract.repeat.areas) {
        if (isRepeatUnitDone(rows, item.id, area, progressRound)) {
          doneUnits += 1;
        } else {
          openItems.push({ id: item.id, area });
        }
      }
    } else if (isNonRepeatDone(latestByItem, item.id)) {
      doneUnits += 1;
    } else {
      openItems.push({ id: item.id, area: null });
    }
  }

  return {
    shape: contract.shape,
    cap: contract.cap,
    round,
    items_done: doneUnits,
    items_total: totalUnits,
    open_items: openItems,
    findings: reportedFindings,
    stop,
    reason,
    completedRounds: completed,
  };
}

function dependencyIsDone(contract, rows, dependencyId, round, area) {
  if (!repeatItemSet(contract).has(dependencyId)) {
    return isNonRepeatDone(latestRowsByItem(rows), dependencyId);
  }
  // Repeat units complete per area, so the dependency is read in the active area.
  return isRepeatUnitDone(rows, dependencyId, area, round);
}

// The ready set before the single-writer narrowing, so a record guard can tell a
// read-only unit apart from a writer that has to wait its turn.
function collectReadyItems(contract, rows, status) {
  if (status.stop !== 'continue') return [];
  const latestByItem = latestRowsByItem(rows);
  const repeatSet = repeatItemSet(contract);
  const completed = status.completedRounds;
  const offerNonRepeatOnly = completed > 0 && roundIsClean(contract, rows, completed)
    && contract.items.some((item) => !repeatSet.has(item.id) && !isNonRepeatDone(latestByItem, item.id));
  const currentArea = contract.repeat
    ? contract.repeat.areas.find((area) => contract.repeat.items.some((itemId) => !isRepeatUnitDone(rows, itemId, area, status.round)))
    : null;
  const ready = [];

  for (const item of contract.items) {
    let area = null;
    if (repeatSet.has(item.id)) {
      if (offerNonRepeatOnly) continue;
      area = currentArea;
      if (area === null || isRepeatUnitDone(rows, item.id, area, status.round)) continue;
    } else if (isNonRepeatDone(latestByItem, item.id)) {
      continue;
    }

    const dependencyRound = offerNonRepeatOnly ? completed : status.round;
    const dependencyArea = area === null && !offerNonRepeatOnly ? currentArea : area;
    const dependenciesDone = item.after.every((dependencyId) => (
      offerNonRepeatOnly && repeatSet.has(dependencyId)
        ? contract.repeat.areas.every((candidateArea) => isRepeatUnitDone(rows, dependencyId, candidateArea, completed))
        : dependencyIsDone(contract, rows, dependencyId, dependencyRound, dependencyArea)
    ));
    if (!dependenciesDone) continue;
    ready.push({
      id: item.id,
      area,
      mutates: item.mutates,
      executor: item.executor,
      evidence_bar: item.evidenceBar,
      verify: item.verify,
    });
  }

  return ready;
}

function getReadyItems(contract, rows, status) {
  const ready = collectReadyItems(contract, rows, status);
  const firstWriter = ready.find((item) => item.mutates);
  return firstWriter ? [firstWriter] : ready;
}

const DEFAULT_VERIFY_TIMEOUT_MS = 120000;
const OUTPUT_TAIL_LIMIT = 2000;

// The ceiling is fixed so a verify cannot hang a loop. The environment can only
// lower it, which keeps the suite able to prove the timeout path quickly.
function verifyTimeoutMs() {
  const override = Number(process.env.LOOP_VERIFY_TIMEOUT_MS);
  return Number.isSafeInteger(override) && override > 0 && override < DEFAULT_VERIFY_TIMEOUT_MS
    ? override
    : DEFAULT_VERIFY_TIMEOUT_MS;
}

function outputTail(text) {
  const trimmed = String(text || '').replace(/\s+$/, '');
  return trimmed.length > OUTPUT_TAIL_LIMIT ? trimmed.slice(trimmed.length - OUTPUT_TAIL_LIMIT) : trimmed;
}

// The verify runs in the project root rather than the packet, because loop
// commands address the work the project owns. A killed or timed out command has
// no exit code, so the row stores null and marks the timeout.
function runVerify(command, projectRoot) {
  const result = childProcess.spawnSync(command, {
    cwd: projectRoot,
    shell: true,
    encoding: 'utf8',
    timeout: verifyTimeoutMs(),
    killSignal: 'SIGTERM',
    maxBuffer: 8 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const timedOut = Boolean(result.error && (result.error.code === 'ETIMEDOUT' || result.signal));
  return {
    exit: timedOut || !Number.isInteger(result.status) ? null : result.status,
    timed_out: timedOut,
    output_tail: outputTail([result.stdout, result.stderr].filter(Boolean).join('')),
  };
}

function unitArea(row) {
  return row.area === undefined ? null : row.area;
}

function latestUnitRowFor(rows, itemId, area) {
  let latest = null;
  for (const row of rows) {
    if (row.kind === 'rebind') continue;
    if (row.item !== itemId || unitArea(row) !== area) continue;
    latest = row;
  }
  return latest;
}

function unitLabel(itemId, area) {
  return area === null ? itemId : itemId + ' in ' + area;
}

// A failed or repaired latest row keeps its unit recoverable, which is the only
// way out of blocked. Nothing else may be recorded while the loop is stopped.
function isRecoverable(row) {
  return Boolean(row && (row.status === 'failed' || row.status === 'repaired'));
}

function effectiveVerifyCommand(item, rows, area) {
  let command = item.verify.trim();
  for (const row of rows) {
    if (row.item !== item.id || row.status !== 'repaired' || !row.repair) continue;
    if (unitArea(row) !== area) continue;
    if (typeof row.repair.new_cmd === 'string' && row.repair.new_cmd.trim() !== '') {
      command = row.repair.new_cmd.trim();
    }
  }
  return command;
}

// A record is accepted only for work the runner offers now, or for the unit whose
// latest row is failed or repaired. A ready item that has not been recorded is
// the state model's form of a dispatched writer, so a mutating item is refused
// while an earlier ready writer is still open.
function assertRecordAllowed(contract, rows, status, item, area) {
  if (['done', 'capped', 'no_progress'].includes(status.stop)) {
    throw new RefusalError('record is refused while the loop stop is ' + status.stop + ' (' + status.reason + ')');
  }

  const ready = collectReadyItems(contract, rows, status);
  const offered = ready.some((unit) => unit.id === item.id && unit.area === area);
  if (offered) {
    const firstWriter = ready.find((unit) => unit.mutates);
    if (item.mutates && firstWriter && (firstWriter.id !== item.id || firstWriter.area !== area)) {
      throw new RefusalError(
        'record is refused for mutating item ' + unitLabel(item.id, area)
        + ' while ' + unitLabel(firstWriter.id, firstWriter.area) + ' is the open writer',
      );
    }
    return;
  }
  if (isRecoverable(latestUnitRowFor(rows, item.id, area))) return;

  const offeredNow = ready.length > 0
    ? 'ready now: ' + ready.map((unit) => unitLabel(unit.id, unit.area)).join(', ')
    : 'nothing is ready now';
  throw new RefusalError('record requires a ready item; ' + unitLabel(item.id, area) + ' is not ready, ' + offeredNow);
}

function validateRecordOptions(contract, rows, options) {
  const item = contract.items.find((candidate) => candidate.id === options.item);
  if (!item) {
    throw new RefusalError('unknown loop item: ' + options.item);
  }

  const isRepeat = Boolean(contract.repeat && contract.repeat.items.includes(item.id));
  if (isRepeat) {
    if (options.area === undefined) {
      throw new RefusalError('repeat item requires --area');
    }
    if (!contract.repeat.areas.includes(options.area)) {
      throw new RefusalError('area is not listed for repeat item ' + item.id);
    }
  } else if (options.area !== undefined) {
    throw new RefusalError('non-repeat item does not accept --area');
  }

  // A caller-supplied exit code cannot establish that the item is verified.
  if (options.status === 'verified') {
    throw new RefusalError('verified is recorded only by --run, which executes the item verify itself; rerun with record --packet <dir> --item ' + item.id + ' --run');
  }
  if (options.status === 'repaired' && (!options.oldCmd || !options.reason || !options.newCmd)) {
    throw new RefusalError('repaired status requires --old-cmd, --reason and --new-cmd');
  }
  if (options.run && options.verifyCmd !== undefined && options.verifyCmd.trim() !== effectiveVerifyCommand(item, rows, options.area === undefined ? null : options.area)) {
    throw new RefusalError('record --run verifies the item\'s declared verify or its repaired verify; drop --verify-cmd');
  }
  return { item, isRepeat };
}

function runRunner(command, argv) {
  let options;
  try {
    options = parseRunnerArgs(command, argv);
    const contract = checkPacket(options.packet);
    if (!contract.ok) {
      printResult(contract);
      return 1;
    }

    const digests = contractDigests(options.packet);
    const binding = resolveBinding(options.packet);
    const { rows, statePath } = readState(options.packet, binding, { anyBinding: command === 'rebind' });

    if (command !== 'rebind') {
      let approved = null;
      for (const row of rows) {
        if (row.contract && typeof row.contract === 'object') {
          approved = row.contract;
        }
      }
      if (approved && (approved.goal_sha256 !== digests.goal_sha256 || approved.loop_sha256 !== digests.loop_sha256)) {
        throw new RefusalError('goal.md or loop.md changed since the loop was approved; run rebind to re-approve');
      }
    }

    if (command === 'status') {
      const { completedRounds: completed, ...status } = getStatus(contract, rows);
      printResult(status);
      return 0;
    }
    if (command === 'next') {
      const status = getStatus(contract, rows);
      printResult({ round: status.round, ready: getReadyItems(contract, rows, status), stop: status.stop });
      return 0;
    }
    if (command === 'rebind') {
      const row = {
        ts: new Date().toISOString(),
        packet_path: binding.packet_path,
        worktree: binding.worktree,
        kind: 'rebind',
        contract: digests,
      };
      assertRegularStateFile(statePath);
      ensureTrailingNewline(statePath);
      fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
      printResult(row);
      return 0;
    }

    const { item, isRepeat } = validateRecordOptions(contract, rows, options);
    const status = getStatus(contract, rows);
    const area = options.area === undefined ? null : options.area;
    assertRecordAllowed(contract, rows, status, item, area);

    let recordedStatus = options.status;
    let verify = {
      cmd: options.verifyCmd === undefined ? null : options.verifyCmd,
      exit: options.exit === undefined ? null : options.exit,
    };
    if (options.run) {
      const command = effectiveVerifyCommand(item, rows, area);
      const observed = runVerify(command, binding.project_root);
      recordedStatus = observed.exit === 0 && !observed.timed_out ? 'verified' : 'failed';
      verify = {
        cmd: command,
        exit: observed.exit,
        timed_out: observed.timed_out,
        output_tail: observed.output_tail,
      };
    }

    if (recordedStatus === 'verified' && contract.shape === 'rotation' && isRepeat && (
      options.p0 === undefined || options.p1 === undefined || options.fixed === undefined
    )) {
      throw new RefusalError('verified rotation record requires --p0, --p1 and --fixed');
    }

    const repairProvided = options.oldCmd !== undefined && options.reason !== undefined && options.newCmd !== undefined;
    const findingsProvided = options.p0 !== undefined || options.p1 !== undefined || options.fixed !== undefined;
    const row = {
      ts: new Date().toISOString(),
      packet_path: binding.packet_path,
      worktree: binding.worktree,
      round: status.round,
      item: item.id,
      area,
      status: recordedStatus,
      verify,
      findings: findingsProvided ? {
        p0: options.p0 === undefined ? 0 : options.p0,
        p1: options.p1 === undefined ? 0 : options.p1,
        fixed: options.fixed === undefined ? 0 : options.fixed,
      } : null,
      repair: repairProvided ? {
        old_cmd: options.oldCmd,
        reason: options.reason,
        new_cmd: options.newCmd,
      } : null,
      note: options.note,
      contract: digests,
    };

    assertRegularStateFile(statePath);
    ensureTrailingNewline(statePath);
    fs.appendFileSync(statePath, JSON.stringify(row) + '\n', 'utf8');
    printResult(row);
    return 0;
  } catch (error) {
    if (error instanceof UsageError) {
      printResult({ ok: false, errors: [error.message] });
      return 2;
    }
    if (error instanceof RefusalError) {
      printResult({ ok: false, errors: [error.message] });
      return 1;
    }
    printResult({ ok: false, errors: ['unable to run loop ' + command + ': ' + (error && error.message ? error.message : String(error))] });
    return 1;
  }
}

function main(args) {
  const argv = Array.isArray(args) ? args : process.argv.slice(2);
  if (['next', 'record', 'status', 'rebind'].includes(argv[0])) {
    return runRunner(argv[0], argv.slice(1));
  }
  if (argv[0] !== 'check') {
    printResult({ ok: false, errors: ['unknown subcommand. usage: next, record, status, rebind or check --packet <dir>'] });
    return 2;
  }

  try {
    const options = parseRunnerArgs('check', argv.slice(1));
    const result = checkPacket(options.packet);
    printResult(result);
    return result.ok ? 0 : 1;
  } catch (error) {
    if (error instanceof UsageError) {
      printResult({ ok: false, errors: [error.message] });
      return 2;
    }
    printResult({ ok: false, errors: ['unable to check packet: ' + (error && error.message ? error.message : String(error))] });
    return 1;
  }
}

module.exports = { parseGoal, parseLoop, checkPacket, main };

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}
