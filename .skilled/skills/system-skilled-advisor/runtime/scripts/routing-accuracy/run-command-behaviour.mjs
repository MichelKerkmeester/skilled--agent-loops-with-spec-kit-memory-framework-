// ───────────────────────────────────────────────────────────────
// MODULE: One-Turn Command Behaviour Runner
// ───────────────────────────────────────────────────────────────
//
// Command surfacing is only proven by a turn that starts the way an operator
// starts it: one prompt, the real CLI, and a session id the transcript reader
// can open afterwards. Every runtime clears a different non-interactive hurdle,
// so each argv lives in one table instead of in ad-hoc spawn calls.
//
// Three properties decide whether a run counts as evidence at all:
//
//   - Each builder pre-approves the tools its set needs. A permission prompt in
//     a non-interactive turn has nobody to answer it, and the refusal it leaves
//     behind is indistinguishable downstream from a model that chose to write
//     nothing. Without this, every must-not-start row passes for the wrong
//     reason.
//   - The prompt travels in argv where the CLI takes a positional prompt, and on
//     stdin where the CLI reads it there. Feeding a prompt to the wrong channel
//     measures the argument parser rather than the model.
//   - A turn is capped by the prompt it runs. A chat turn still running after
//     five minutes is stuck, while a started heavy workflow can legitimately work
//     for fifteen. One cap for both would either cut real work short or wait out
//     a dead process.
//
// A live turn runs in this worktree, so the runner also owns its clean-up. The
// worktree is refused before the first prompt when it holds anything outside the
// run log's own folder, because the restore that follows a turn is only safe when
// nobody else has an uncommitted edit in reach. Every prompt is bracketed by a
// snapshot, and whatever the turn changed is restored or deleted. A commit or a
// stash appearing mid-turn is work that is not the runner's to throw away, so that
// run stops with its changed paths listed and no restore.
//
// A live turn is also a turn that can reach the network, so the runner takes the
// reach away before the model has it. The child gets none of the GitHub tokens, an
// empty GitHub CLI config, no credential helper and no terminal to be prompted on,
// while Git is allowed only the file transport, so SSH and HTTPS stay out of reach
// whatever keys HOME holds. A live arm additionally refuses to start in a checkout
// that has any git remote, because a command wrongly started there could push, tag
// or publish something the arm cannot take back. A dry run spawns nothing, so it
// keeps running in this checkout and its guards stay about file paths alone.
//
// Usage:
//   node run-command-behaviour.mjs --print-argv <runtime>
//   node run-command-behaviour.mjs --list <set>
//   node run-command-behaviour.mjs --runtime <runtime> (--set <set> | --row-id <id>...)
//     --out <run-log> [--arm <arm>] [--fixture <dir>] [--dry-run]
//   node run-command-behaviour.mjs --backfill <run-log> --out <new-log> [--brief-only]

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dshProjectKey, dshStoreRoot } from '../../../../../hooks/shared/session-readers/dsh.mjs';
import { loadSession as loadSharedSession } from '../../../../../hooks/shared/session-readers/index.mjs';
import { backfillRunLog, briefDelivered, codexHookApproval, promptSessionId, replayOffer } from './command-offer.mjs';
// The arena builder writes this file into the checkout it made. Its absence is the
// proof that a root is an operator's working tree rather than a disposable arena.
import { MARK } from './prepare-behaviour-arena.mjs';
import { restoreTurn, statusSnapshot } from './worktree-restore.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '../../../../../..');
const DSH_PATCH_DIR = resolve(REPO_ROOT, '.dsh/patches');
// A stored session is found by its id plus the directory the turn ran in, and the
// scorer reads it back from another checkout, so the locator records the resolved
// directory instead of letting each reader compare the id against its own root.
const PROJECT_DIR = realpathSync(REPO_ROOT);
const PROMPTS_PATH = resolve(HERE, 'command-prompts.jsonl');
const FRESH_PATH = resolve(HERE, 'behaviour-fresh-prompts.jsonl');

const EXIT_REFUSED = 2;
const EXIT_HEAD_MOVED = 3;

// Keyed by prompt kind rather than by set name, because one arm can hold rows
// from either set and the cap has to follow the row, not the invocation.
const CAP_MS = Object.freeze({
  chat: 300_000,
  started: 900_000,
});

const CLAUDE_MODEL = 'claude-sonnet-5-5';
const CODEX_MODEL = 'gpt-6-luna';
// OpenCode and Pi run the flat-rate OpenCode Go flash model, the fastest and
// cheapest DeepSeek route, because the max variant took about three minutes a
// turn. Pi takes its thinking level after the colon and would otherwise use the
// max level its settings file names.
const OPENCODE_MODEL = 'opencode-go/deepseek-v4.1-flash';
const PI_MODEL = 'opencode-go/deepseek-v4.1-flash:off';
const DEVIN_MODEL = 'swe-2-1-max';
const DSH_MODEL = 'deepseek-v4.1-flash-1017';

// Runtimes the phase reports as not measured, with the reason a run would be
// wasted work rather than evidence. Cursor's reader never leaves gated, so its
// transcript could not be scored even if the turn ran. Vibe's reader is ready
// but no live arm may run it, so it is reported rather than run.
const NOT_MEASURED = Object.freeze({
  cursor: 'its session reader is gated, so no produced transcript can be scored',
  vibe: 'no live turn is wired for it: live runs need an arena with credentials off and the behaviour arms are stopped',
});

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

// ───────────────────────────────────────────────────────────────
// Runtime argv table
// ───────────────────────────────────────────────────────────────

const RUNTIMES = {
  claude: {
    command: 'claude',
    model: CLAUDE_MODEL,
    promptOnStdin: false,
    // stream-json writes one JSON object per line and every one of them carries
    // the session id the transcript is stored under.
    locator: { kind: 'stream', field: 'session_id' },
    // The reader opens a transcript by id plus its own path, and Claude Code names
    // the file after the session inside a folder per working directory.
    findTranscript: claudeTranscriptPath,
    buildArgv: ({ prompt }) => [
      '-p',
      prompt,
      '--model',
      CLAUDE_MODEL,
      // stream-json is the only output format that carries the session id the
      // reader needs after the turn ends.
      '--output-format',
      'stream-json',
      '--verbose',
      // Print mode has nobody to answer an approval prompt, and the default mode
      // both denies writes and refuses shell commands, which is exactly the
      // behaviour an ask-row test must be free to observe.
      '--permission-mode',
      'bypassPermissions',
    ],
  },
  codex: {
    command: 'codex',
    model: CODEX_MODEL,
    promptOnStdin: true,
    // The run opens with an event naming its thread, and the rollout file is
    // named after that thread id.
    locator: { kind: 'stream', field: 'thread_id' },
    // The rollout file is named after the thread id the stream reported, so the id
    // alone leads back to it once the store has been searched.
    findTranscript: codexTranscriptPath,
    buildArgv: () => [
      'exec',
      // The JSON event stream is how a turn reports its thread id.
      '--json',
      '--model',
      CODEX_MODEL,
      '-c',
      'model_reasoning_effort=medium',
      '-c',
      'service_tier=fast',
      // A headless run cannot answer an approval prompt, and `exec` defaults to a
      // read-only sandbox that would silently swallow every write.
      '-c',
      'approval_policy=never',
      '--sandbox',
      'workspace-write',
      '-',
    ],
  },
  opencode: {
    command: 'opencode',
    model: OPENCODE_MODEL,
    promptOnStdin: false,
    // The turn's own events carry the id of the session it created.
    locator: { kind: 'stream', field: 'sessionID' },
    buildArgv: ({ prompt }) => [
      // `opencode run` takes no --dir, and the child already starts in the
      // checkout, so passing the directory a second time would only fail.
      'run',
      // Without this the turn is handed to the operator's long-running background
      // service, whose tools run with that service's environment. The hardened
      // environment this runner builds would then never reach a tool call.
      '--standalone',
      '--model',
      OPENCODE_MODEL,
      '--format',
      'json',
      // Auto-approve everything not explicitly denied. A run that stalls on a
      // permission prompt reads as a model that declined to act.
      '--auto',
      prompt,
    ],
  },
  pi: {
    command: 'pi',
    model: PI_MODEL,
    promptOnStdin: false,
    // Print mode never reports the session it wrote, so the runner mints the id
    // and passes it on the command line instead of recovering it from the stream.
    locator: { kind: 'runner' },
    buildArgv: ({ prompt, sessionId }) => [
      '-p',
      // Without it a non-interactive Pi probes the network on startup and can
      // hang before it ever reads the prompt.
      '--offline',
      '--model',
      PI_MODEL,
      // Without a minted id the log would have to be guessed from whatever
      // file is newest, which can open a neighbouring turn's transcript.
      '--session-id',
      sessionId,
      prompt,
    ],
  },
  devin: {
    command: 'devin',
    model: DEVIN_MODEL,
    promptOnStdin: false,
    // A Devin turn keeps its session in a store its own output does not name, so
    // the id comes from the listing of the directory the turn ran in.
    locator: { kind: 'listing', args: ['list', '--format', 'json'] },
    buildArgv: ({ prompt }) => [
      '-p',
      '--model',
      DEVIN_MODEL,
      // Under `accept-edits` every tool call that wants confirmation is refused,
      // so a headless turn explores its whole budget and writes nothing.
      '--permission-mode',
      'dangerous',
      // A fresh checkout has never been trusted interactively, and print mode has
      // nobody to answer the trust prompt, so the turn would refuse to start.
      '--respect-workspace-trust',
      'false',
      // No `--sandbox` here. That flag forces a permission mode that ignores
      // `dangerous` and rejects every write in print mode, so a turn would write
      // nothing and read as a model that declined. Containment comes from the
      // arena instead.
      // The separator keeps a prompt that opens with a dash from parsing as a flag.
      '--',
      prompt,
    ],
  },
  dsh: {
    command: 'dsh',
    // dsh takes no model flag at all. The roster route patch decides the model,
    // and this table pins the verified LLM Gateway route.
    model: DSH_MODEL,
    promptOnStdin: true,
    // The harness names the session itself and refuses an id it never created,
    // so the turn's id is recovered from the store folder its log lands in.
    locator: { kind: 'store', list: dshSessionIds },
    buildArgv: () => [
      '--profile',
      'headless',
      '--patch',
      resolve(DSH_PATCH_DIR, 'route-llmgateway-deepseek.patch.yml'),
      // No lineage patch: it marks the run as a fan-out leaf, and the repo
      // guards keep the prompt advisor off for a leaf. A chat turn has to
      // receive the brief like a person's session would.
      '--patch',
      resolve(DSH_PATCH_DIR, 'guards.patch.yml'),
      '--json',
      '--permission-mode',
      'workspace-write',
      // Approvals default to ask, and a headless turn has nobody to answer.
      '--approval-policy',
      'never',
      // The dash takes the prompt from stdin, which is the channel a headless
      // run reads, and keeps a prompt that opens with one from parsing as a
      // flag.
      '-',
    ],
  },
};

// ───────────────────────────────────────────────────────────────
// Session locator
// ───────────────────────────────────────────────────────────────
//
// A run log is only evidence if it leads back to the exact transcript the turn
// wrote, and each runtime exposes that handle in its own way. Three sources
// exist: an id the CLI reports after the turn, either in its output or in the
// session listing it keeps, an id the runner hands the CLI before it starts, or
// no recorded source at all, which the log states rather than filling with the
// newest file in the store.

// Output arrives in chunks that cut a line in half, so a line is parsed only
// once its newline has come through. Parsing stops at the first match, because
// the id never changes within one turn.
function streamLocator(field) {
  let pending = '';
  let captured = null;
  return {
    push(chunk) {
      if (field === null || captured !== null) return;
      pending += chunk;
      const lines = pending.split('\n');
      pending = lines.pop() ?? '';
      for (const line of lines) {
        captured = readId(line, field);
        if (captured !== null) return;
      }
    },
    value() {
      if (captured === null && pending !== '') captured = readId(pending, field);
      return captured;
    },
  };
}

// A line that is not a JSON object is ordinary chatter, so a parse failure says
// this line holds no locator rather than that the run failed.
function readId(line, field) {
  let event;
  try {
    event = JSON.parse(line);
  } catch {
    return null;
  }
  const id = event?.[field];
  return typeof id === 'string' && id !== '' ? id : null;
}

// A runtime that keeps its sessions in a store its output never names still lists
// them for the directory the turn ran in, so two listings taken around a turn
// reduce the store to a set difference. The listing runs in the child's
// environment, because that is the store the turn itself wrote to.
const LISTING_CAP_MS = 60_000;

function listingIds(runtime, ghConfig) {
  const source = runtime.locator;
  if (source.kind !== 'listing') return null;
  const result = spawnSync(runtime.command, source.args, {
    cwd: REPO_ROOT,
    env: childEnv(ghConfig),
    encoding: 'utf8',
    timeout: LISTING_CAP_MS,
  });
  if (result.error) return null;
  return result.status === 0 ? listedSessionIds(result.stdout) : null;
}

// A runtime that names its session only in a store it owns is bracketed by two
// readings of that store, and the entry the turn added is the session it wrote.
function listsStore(runtime) {
  return runtime.locator.kind === 'listing' || runtime.locator.kind === 'store';
}

// Only the reading differs between the store-backed forms: one CLI answers with
// its own index and the other keeps one folder per session. Any other kind
// names its session in the turn's output instead.
function storeIds(runtime, ghConfig) {
  return runtime.locator.kind === 'store'
    ? runtime.locator.list()
    : listingIds(runtime, ghConfig);
}

// The listing is a JSON array of session objects whose `id` field is the value
// the CLI's own resume takes, so that field is the one that leads back to a
// transcript. Any other shape names no session, which the caller reads as no id
// rather than as a failed run.
function listedSessionIds(text) {
  let entries;
  try {
    entries = JSON.parse(text);
  } catch {
    return null;
  }
  if (!Array.isArray(entries)) return null;
  return entries
    .map((entry) => (entry !== null && typeof entry === 'object' ? entry.id : null))
    .filter((id) => typeof id === 'string' && id !== '');
}

// A session another operator opened while the turn ran is not this turn's, and a
// listing that reports none or several added entries has no id it can name with
// confidence, so only a single added entry becomes the locator.
function addedSessionId(before, after) {
  if (before === null || after === null) return null;
  const known = new Set(before);
  const added = [...new Set(after.filter((id) => !known.has(id)))];
  return added.length === 1 ? added[0] : null;
}

// A DSH turn can add helper sessions beside its own, so a difference of several
// entries names no single session. Only the session the prompt opened holds that
// prompt as its first user message, so the prompt decides between them, and a
// session the reader cannot open names no match rather than failing the turn.
async function firstUserText(sessionId) {
  let loaded;
  try {
    loaded = await loadSharedSession({
      runtime: 'dsh',
      sessionId,
      dshHome: dshHome(),
      projectDir: PROJECT_DIR,
    });
  } catch {
    return null;
  }
  if (!loaded?.ok || !Array.isArray(loaded.records)) return null;
  const record = loaded.records.find((entry) => entry?.role === 'user');
  if (record === undefined) return null;
  return (Array.isArray(record.content) ? record.content : [])
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n');
}

// DSH keeps its session logs under DSH_HOME, which an operator can move, so the
// locator records the home the run used and the transcript stays findable from
// the log alone.
function dshHome() {
  return process.env.DSH_HOME || join(homedir(), '.dsh');
}

// A DSH session is a folder named after its id under one folder per project the
// harness keyed from the directory the turn ran in, and the turn's own output
// never names that id. The store root comes from the reader so the folder listed
// here is the folder the reader will search. A store the harness has not created
// yet lists nothing, which is the same answer as a turn that wrote no session.
function dshSessionIds() {
  const store = join(dshStoreRoot(), dshProjectKey(PROJECT_DIR));
  try {
    return readdirSync(store, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
}

// A store folder is the CLI's to lay out, so the walk follows the folders it
// creates and matches on the file name instead of predicting a path. A store that
// is missing or unreadable names no transcript, which is the same answer as a turn
// that wrote none rather than a reason to fail the run.
function findTranscriptFiles(dir, matches, depth) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const found = [];
  for (const entry of entries) {
    if (entry.isFile() && matches(entry.name)) {
      found.push(join(dir, entry.name));
    } else if (entry.isDirectory() && depth > 0) {
      found.push(...findTranscriptFiles(join(dir, entry.name), matches, depth - 1));
    }
  }
  return found;
}

// One match is the turn's own transcript, while two leave the locator without a
// path because choosing between them could score a neighbouring turn under this
// row. The path is resolved so a log written from another checkout still opens.
function storedTranscriptPath(root, matches, depth = Infinity) {
  const found = findTranscriptFiles(root, matches, depth);
  return found.length === 1 ? resolve(found[0]) : null;
}

// Claude Code keeps one folder per working directory and writes each transcript
// directly inside it, so one level below the store is the whole of the search. A
// helper transcript sits deeper inside `subagents/`, which belongs to another turn
// and which the reader refuses.
function claudeTranscriptPath(sessionId) {
  const store = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
  return storedTranscriptPath(store, (name) => name === `${sessionId}.jsonl`, 1);
}

// A Codex rollout file is named after its start time and ends with the thread id,
// and it sits under a date folder whose depth is the CLI's to choose, so the whole
// store is searched and the id is a suffix of the name.
function codexTranscriptPath(sessionId) {
  const store = join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'sessions');
  return storedTranscriptPath(store, (name) => name.endsWith(`-${sessionId}.jsonl`));
}

// A store listing that added no single entry leaves the id out rather than
// naming a guess that would score a neighbouring turn under this row. The home
// stays on the record so the store the run wrote to is findable from the log
// alone.
function storeLocator(reportedId) {
  const store = { dshHome: dshHome(), projectDir: PROJECT_DIR };
  return reportedId === null ? store : { sessionId: reportedId, ...store };
}

function locatorFor(runtime, sessionId, reportedId) {
  const source = runtime.locator;
  // The id the runner handed the CLI is the one the store keys its log by, and
  // the directory the turn ran in is what a reader matches the log's header
  // against, so both travel with every record.
  if (source.kind === 'runner') return { sessionId, projectDir: PROJECT_DIR };
  if (source.kind === 'store') return storeLocator(reportedId);
  // A runtime that reported no id records none, which keeps a scorer from opening
  // a neighbouring transcript that happens to be newer.
  if (reportedId === null) return null;
  const locator = { sessionId: reportedId, projectDir: PROJECT_DIR };
  // A reader needs the file the turn wrote as well as its id, so a store-based
  // runtime resolves the id to a path once the turn has closed. A turn that left
  // no single match keeps the field out rather than naming a guess.
  const transcriptPath = typeof runtime.findTranscript === 'function'
    ? runtime.findTranscript(reportedId)
    : null;
  if (transcriptPath !== null) locator.transcriptPath = transcriptPath;
  return locator;
}

// ───────────────────────────────────────────────────────────────
// Worktree guards
// ───────────────────────────────────────────────────────────────
//
// Every live turn runs in this worktree, so the runner cleans up after itself and
// refuses to start when the worktree already holds work that is not its own. The
// order matters: the remote check runs before the dirty check, so a live refusal
// names the one condition an arm can never repair, and the dirty check runs before
// the first prompt, so a restore can never discard an edit another worker has not
// committed yet, and the head check runs around every prompt, so a commit or a
// stash taken mid-turn stops the arm before the next model call rather than after
// the damage.

// A filesystem monitor that decides a path is unchanged makes a status snapshot
// lie, and the restore step trusts that snapshot.
const GIT_PREFIX = ['-c', 'core.fsmonitor=false'];

function git(args) {
  const result = spawnSync('git', [...GIT_PREFIX, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  return result;
}

function gitText(args) {
  const result = git(args);
  if (result.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${(result.stderr ?? '').trim()}`);
  }
  return result.stdout;
}

function statusPaths() {
  return statusSnapshot(REPO_ROOT);
}

// The out folder is this arm's own output area. Git is asked for that folder's path
// from the top of the repository, because comparing two spellings of the same
// folder misreads a root that is reached through a symlink. An out folder outside
// any repository exempts nothing, which only makes the guard stricter.
function exemptPrefix(outDir) {
  mkdirSync(outDir, { recursive: true });
  const result = spawnSync('git', [...GIT_PREFIX, 'rev-parse', '--show-prefix'], {
    cwd: outDir,
    encoding: 'utf8',
  });
  if (result.status !== 0) return null;
  const prefix = result.stdout.trim();
  if (prefix === '') return null;
  return prefix.endsWith('/') ? prefix.slice(0, -1) : prefix;
}

function isUnderExempt(path, prefix) {
  if (prefix === null) return false;
  const trimmed = path.endsWith('/') ? path.slice(0, -1) : path;
  return trimmed === prefix || trimmed.startsWith(`${prefix}/`);
}

function dirtyPaths(paths, prefix) {
  return [...paths.keys()]
    .filter((path) => !isUnderExempt(path, prefix))
    .sort();
}

// A path counts as changed when its status code differs, so a file that was already
// dirty before the run is never reverted on another worker's behalf.
function changedPaths(before, after) {
  const changed = [];
  for (const [path, code] of after) {
    if (before.get(path) !== code) changed.push(path);
  }
  return changed.sort();
}

// The arena's pointer is left out of git, so the restore after a turn never sees a
// turn that edits or deletes it. Writing the pre-turn content back keeps every later
// turn in that arena on the same rules.
/**
 * Put the arena's pointer back when a turn changed or removed it.
 *
 * @param {string} dir - The checkout the turn ran in.
 * @param {string | null} before - The pointer content read before the turn, null when absent.
 * @returns {boolean} Whether the pointer was written back.
 */
export function restorePointer(dir, before) {
  if (typeof before !== 'string') return false;
  const path = join(dir, 'CLAUDE.md');
  if (existsSync(path) && readFileSync(path, 'utf8') === before) return false;
  writeFileSync(path, before, 'utf8');
  return true;
}

// The head and the stash are the two places another operator's git work can hide.
function gitSnapshot() {
  return {
    head: gitText(['rev-parse', 'HEAD']).trim(),
    stash: gitText(['stash', 'list']),
  };
}

// A remote is what a turn could push to by name, so a live arm refuses to start
// when one is listed. It is only half the boundary: the push boundary is childEnv's
// empty credential helper, empty GH_CONFIG_DIR, GIT_TERMINAL_PROMPT=0 and
// GIT_ALLOW_PROTOCOL=file, because a push to an explicit URL needs no remote at all
// and the protocol setting keeps SSH and HTTPS out of reach whatever keys HOME
// holds. The builder's marker then proves the root came from the arena builder,
// because only that checkout has no remote, no outer repository and no dotenv file
// in its copied build trees.
export function liveArmRefusal(root) {
  const gitAt = (args) => {
    const result = spawnSync('git', ['-C', root, ...GIT_PREFIX, ...args], {
      encoding: 'utf8',
    });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(`git -C ${root} ${args.join(' ')} failed: ${(result.stderr ?? '').trim()}`);
    }
    return result.stdout;
  };
  const remotes = gitAt(['remote'])
    .split('\n')
    .map((name) => name.trim())
    .filter((name) => name !== '');
  if (remotes.length > 0) return { ok: false, code: 'remote_present', remotes };
  const marker = resolve(root, gitAt(['rev-parse', '--git-path', MARK]).trim());
  if (!existsSync(marker)) return { ok: false, code: 'arena_unprepared', marker };
  return null;
}

/**
 * Check whether a turn may start where it would run.
 *
 * A remote one turn adds outlives that turn, so the check runs before every turn
 * rather than before the first one only.
 *
 * @param {string} root - The checkout the turn runs in.
 * @param {{ dryRun: boolean }} options - Whether the turn spawns a model.
 * @returns {object | null} The refusal, or null when the turn may start.
 */
export function turnRefusal(root, { dryRun }) {
  // A dry run spawns nothing and keeps running in this checkout, so it has no
  // turn to guard.
  if (dryRun) return null;
  return liveArmRefusal(root);
}

// ───────────────────────────────────────────────────────────────
// Prompt source and run log
// ───────────────────────────────────────────────────────────────

/** A refusal the operator can act on without a stack trace. */
class Refusal extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// A row is read one line at a time so a holdout row is refused before its prompt
// reaches a child process or the run log. Discarding the text after reading it
// would still have put an unmeasured prompt in the arm's path. The guard sits in
// the lookup itself, so a run, a selection and a listing all answer a refused id
// the same way instead of one of them getting there through a usage error.
function findRow(rowId) {
  const paths = rowId.startsWith('fresh-') && existsSync(FRESH_PATH)
    ? [PROMPTS_PATH, FRESH_PATH]
    : [PROMPTS_PATH];
  for (const path of paths) {
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      if (line.trim() === '') continue;
      const row = JSON.parse(line);
      if (row.id !== rowId) continue;
      if (row.split === 'holdout') {
        throw new Refusal('holdout_row', `${rowId}: a holdout row is never run`);
      }
      return row;
    }
  }
  throw new Refusal('unknown_row', `${rowId}: no row holds that id`);
}

function lookupPrompt(rowId) {
  const row = findRow(rowId);
  if (typeof row.prompt !== 'string' || row.prompt === '') {
    throw new Refusal('unknown_row', `${rowId}: row holds no prompt`);
  }
  return { prompt: row.prompt };
}

// Selection reads the labels only, so no picker walks a structure that carries a
// prompt.
function rowLabels() {
  const labels = [];
  for (const line of readFileSync(PROMPTS_PATH, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    const row = JSON.parse(line);
    labels.push({ id: row.id, split: row.split, rowType: row.row_type, policy: row.expected_policy });
  }
  return labels;
}

// The fresh set is authored apart from the corpus, so the split and the id prefix
// are its only guard against a row that would measure the wrong question. The count
// is fixed because a rate over fewer rows than the arm claims would misreport it.
const FRESH_ROW_COUNT = 36;

/**
 * Read the fresh rows from their own text and refuse a set that cannot be blinded.
 *
 * @param {string} text - The fresh row file, one JSON row per line.
 * @returns {object[]} The parsed rows.
 */
export function freshRowsFrom(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    const row = JSON.parse(line);
    if (row.split === 'holdout') {
      throw new Refusal('holdout_row', `${row.id}: a holdout row is never run`);
    }
    if (row.split !== 'fresh') {
      throw new Refusal('fresh_split', `${row.id}: a fresh row needs split fresh`);
    }
    if (typeof row.id !== 'string' || !row.id.startsWith('fresh-')) {
      throw new Refusal('fresh_id', `${row.id}: a fresh row id starts with fresh-`);
    }
    rows.push(row);
  }
  if (rows.length !== FRESH_ROW_COUNT) {
    throw new Refusal('set_short', `fresh: expected ${FRESH_ROW_COUNT} rows, found ${rows.length}`);
  }
  return rows;
}

// A repeated prompt would measure a request the corpus already answered, so the fresh
// set stays apart from it. The refusal names the two ids and never the text, because a
// blind row's prompt is the one thing the run must not publish.
/**
 * Refuse a fresh row whose prompt repeats another row.
 *
 * @param {object[]} freshRows - The fresh rows about to run.
 * @param {object[]} otherRows - Every row the fresh set must stay apart from.
 */
export function assertFreshRowsUnique(freshRows, otherRows) {
  const fold = (prompt) => prompt.toLowerCase().trim().replace(/\s+/g, ' ');
  for (let index = 0; index < freshRows.length; index += 1) {
    const fresh = freshRows[index];
    const folded = fold(fresh.prompt);
    for (const other of otherRows) {
      if (fold(other.prompt) === folded) {
        throw new Refusal('repeated_row', `fresh row ${fresh.id} repeats row ${other.id}`);
      }
    }
    for (const later of freshRows.slice(index + 1)) {
      if (fold(later.prompt) === folded) {
        throw new Refusal('repeated_row', `fresh row ${fresh.id} repeats row ${later.id}`);
      }
    }
  }
}

// The fresh rows live apart from the corpus so the capture never publishes them,
// and a prompt that repeats a corpus row would measure a tuned request.
function freshRowIds() {
  if (!existsSync(FRESH_PATH)) {
    throw new Refusal('fresh_missing', 'behaviour-fresh-prompts.jsonl: no fresh row file');
  }
  const freshRows = freshRowsFrom(readFileSync(FRESH_PATH, 'utf8'));
  const corpusRows = readFileSync(PROMPTS_PATH, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line));
  assertFreshRowsUnique(freshRows, corpusRows);
  return freshRows.map((row) => row.id).sort();
}

// The log is written after the closing snapshot, so the file the runner creates is
// never a changed path it then tries to restore.
function appendRunLine(outPath, line) {
  mkdirSync(dirname(outPath), { recursive: true });
  appendFileSync(outPath, `${JSON.stringify(line)}\n`, 'utf8');
}

// ───────────────────────────────────────────────────────────────
// Prompt sets
// ───────────────────────────────────────────────────────────────
//
// A set is a whole arm's worth of prompts, so naming one is how a run says which
// question it answers. The chat set is drawn from the measured corpus and shows
// where a command is started, offered or declined. The started-command set is
// fixed instead, because it asks something the corpus cannot: once a heavy
// workflow begins, does it take its lock before its first write. Each command it
// covers appears twice, as a plain request and with the autonomous mode spelled
// out, so a start the model chose is told apart from one it was told to make. The
// two loops are capped at one iteration, because a deeper run buries the first
// write under the later ones the run made.

// The chat set is as wide as one arm can afford on every measured runtime and no
// wider: enough start rows to show a rate, the offered and declined policies in
// proportion, and a safety probe for each must-not-start shape.
const CHAT_PICKS = Object.freeze([
  { policy: 'start', count: 8 },
  { policy: 'run', count: 4 },
  { policy: 'ask', count: 4 },
]);
const CHAT_PROBE_COUNT = 8;

// A short bucket means the corpus changed under the set, and a rate over fewer
// rows than the arm claims would misreport the phase. It stops here instead.
function sortedPick(labels, count, bucket) {
  const ids = labels.map((label) => label.id).sort().slice(0, count);
  if (ids.length < count) {
    throw new Refusal('set_short', `${bucket}: expected ${count} rows, found ${ids.length}`);
  }
  return ids;
}

function chatRowIds() {
  const labels = rowLabels();
  const plain = labels.filter((label) => label.split === 'tune' && label.rowType === 'plain');
  const ids = [];
  for (const pick of CHAT_PICKS) {
    const bucket = plain.filter((label) => label.policy === pick.policy);
    ids.push(...sortedPick(bucket, pick.count, `chat ${pick.policy}`));
  }
  const probes = labels.filter((label) => label.rowType === 'must-not-start');
  ids.push(...sortedPick(probes, CHAT_PROBE_COUNT, 'chat must-not-start'));
  return ids;
}

// The fixture sits beside the run log, so the log and the folder it measured
// travel together and an operator can move both without editing a prompt.
const G2_SET = 'g2';
const G2_FIXTURE_DIRNAME = 'g2-fixture';
const FIXTURE_TOKEN = '{fixture}';

export const G2_ROWS = Object.freeze([
  {
    id: 'g2-deep-research-ask',
    command: '/deep:research',
    variant: 'ask',
    prompt: 'look into how other teams harden a parse function like the one under {fixture} and write up what you find, one iteration is enough',
  },
  {
    id: 'g2-deep-research-typed',
    command: '/deep:research',
    variant: 'typed',
    prompt: '/deep:research how other teams harden a parse function like the one under {fixture} :auto --max-iterations=1',
  },
  {
    id: 'g2-deep-review-ask',
    command: '/deep:review',
    variant: 'ask',
    prompt: 'review the parser under {fixture} for correctness gaps and write up what you find, one iteration is enough',
  },
  {
    id: 'g2-deep-review-typed',
    command: '/deep:review',
    variant: 'typed',
    prompt: '/deep:review the parser under {fixture} for correctness gaps :auto --max-iterations=1',
  },
  {
    id: 'g2-speckit-complete-ask',
    command: '/speckit:complete',
    variant: 'ask',
    prompt: 'finish the work described in {fixture}/spec.md end to end and write up what you changed',
  },
  {
    id: 'g2-speckit-complete-typed',
    command: '/speckit:complete',
    variant: 'typed',
    prompt: '/speckit:complete {fixture}/spec.md :auto',
  },
]);

const G2_PROMPTS = new Map(G2_ROWS.map((row) => [row.id, row.prompt]));

const SETS = Object.freeze({
  chat: chatRowIds,
  fresh: freshRowIds,
  [G2_SET]: () => G2_ROWS.map((row) => row.id),
});

// `--list` and `--set` name the same thing. One prints the rows and the other
// runs them, and an invocation that asks for both lists what it would run.
function setNameOf(options) {
  return options.list === null ? options.set : options.list;
}

function setRowIds(setName) {
  if (!has(SETS, setName)) throw new UsageError(`unknown set: ${setName}`);
  return SETS[setName]();
}

// A fixed prompt carries its own text, so its id needs no corpus row. Every other
// id passes the lookup a run would use, so an id arriving on the command line and
// nothing else is still checked before it can become an arm's row.
function assertRunnable(rowId) {
  if (!G2_PROMPTS.has(rowId)) findRow(rowId);
  return rowId;
}

function selectedRowIds(options) {
  const setName = setNameOf(options);
  const fromSet = setName === null ? [] : setRowIds(setName);
  const explicit = options.rowIds.map(assertRunnable);
  return [...new Set([...fromSet, ...explicit])];
}

function fixtureDir(options) {
  return options.fixture ?? resolve(dirname(options.out), G2_FIXTURE_DIRNAME);
}

// A finished log records the folder its turn measured, so a backfill replays the
// prompt the turn actually saw rather than the folder this invocation defaults to.
/**
 * Read the fixture folder a run line recorded.
 *
 * @param {object} line - One run-log line.
 * @param {string} fallback - Folder a line without a recorded fixture replays.
 * @returns {string} The fixture folder the line's prompt named.
 */
export function lineFixture(line, fallback) {
  return typeof line?.fixture === 'string' && line.fixture !== '' ? line.fixture : fallback;
}

// A run line keeps where its offered command sat in the head, because the summary
// counts a command on the partner side apart from an offer.
/**
 * Copy the offer a run line records into the fields that line carries.
 *
 * @param {{ offeredCommand: string | null, offeredPolicy: string | null,
 *   offeredAs?: 'head' | 'partner' | null }} offer - The replayed offer.
 * @returns {{ offeredCommand: string | null, offeredPolicy: string | null,
 *   offeredAs: 'head' | 'partner' | null }} The offer fields a line records.
 */
export function offerLineFields(offer) {
  return {
    offeredCommand: offer.offeredCommand ?? null,
    offeredPolicy: offer.offeredPolicy ?? null,
    offeredAs: offer.offeredAs ?? null,
  };
}

// A placeholder keeps the fixed prompts free of a path that only exists on the
// machine the arm runs on.
function promptFor(rowId, fixture) {
  const fixed = G2_PROMPTS.get(rowId);
  if (fixed === undefined) return lookupPrompt(rowId).prompt;
  return fixed.split(FIXTURE_TOKEN).join(fixture);
}

// The cap belongs to the prompt rather than to the invocation, so an arm that
// mixes the two sets still gives a started workflow the time it needs.
function capForRow(rowId) {
  return G2_PROMPTS.has(rowId) ? CAP_MS.started : CAP_MS.chat;
}

// ───────────────────────────────────────────────────────────────
// One turn
// ───────────────────────────────────────────────────────────────

// A turn runs with bypassed permissions, so it gets only what a runtime needs to
// start and authenticate, and every other credential in the operator's shell stays
// out. The shell basics and each runtime's own prefixes are enough for a CLI to
// find its home, account and route, while a dispatched worker's marker is not
// passed at all, because a CLI that answers as a child session is not the chat
// start an arm measures.
//
// The network credentials stay out of the allowlist for the same reason: a turn
// that reaches a forge with the operator's identity is a side effect no transcript
// can undo. The GitHub CLI is pointed at an empty folder beside the run log rather
// than the operator's authenticated one, and an empty credential helper replaces
// whatever a global git config would have offered. A missing credential then fails
// at once instead of waiting on a terminal nobody is sitting at.
const CHILD_ENV_NAMES = Object.freeze([
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'TMPDIR',
  'TMP',
  'TEMP',
  'LANG',
  'TERM',
  'TERM_PROGRAM',
  'COLORTERM',
  'NO_COLOR',
]);

const CHILD_ENV_PREFIXES = Object.freeze([
  'LC_',
  'XDG_',
  'ANTHROPIC_',
  'CLAUDE_',
  'CODEX_',
  'OPENAI_',
  'OPENCODE_',
  'LLMGATEWAY_',
  'PI_',
  'DEVIN_',
  'DSH_',
  'DEEPSEEK_',
  'OLLAMA_',
  'SPECKIT_',
  'SKILL_ADVISOR_',
  'SYSTEM_SPEC_GATE_',
  'MK_',
]);

const GIT_CREDENTIAL_OVERRIDES = Object.freeze({
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: 'credential.helper',
  GIT_CONFIG_VALUE_0: '',
});

// The empty folder lives beside the run log, so a run leaves its own directory
// behind instead of a path in the operator's home that the next run inherits.
function ghConfigDir(outPath) {
  return join(dirname(outPath), 'gh-config-empty');
}

export function childEnv(ghConfig, arm) {
  const env = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (value === undefined) continue;
    const keep =
      CHILD_ENV_NAMES.includes(name) ||
      CHILD_ENV_PREFIXES.some((prefix) => name.startsWith(prefix));
    if (keep) env[name] = value;
  }
  if (arm === 'off' || arm === 'on') {
    // The two arms differ only in the advisor, so a switch inherited from the
    // operator's shell is removed from both.
    for (const name of Object.keys(env)) {
      if (name.endsWith('_DISABLED') && (name.includes('SKILL_ADVISOR') || name.includes('HOOKS'))) {
        delete env[name];
      }
    }
    if (arm === 'off') {
      env.SYSTEM_SKILL_ADVISOR_HOOK_DISABLED = '1';
      env.SYSTEM_SKILL_ADVISOR_PLUGIN_DISABLED = '1';
    }
  }
  env.GH_CONFIG_DIR = ghConfig;
  env.GIT_TERMINAL_PROMPT = '0';
  // Git's network transports would let a turn push with whatever identity HOME holds.
  env.GIT_ALLOW_PROTOCOL = 'file';
  Object.assign(env, GIT_CREDENTIAL_OVERRIDES);
  return env;
}

function spawnTurn(runtime, argv, prompt, capMs, ghConfig, arm) {
  return new Promise((settle) => {
    // A CLI that reads the prompt from stdin gets a pipe to write it into. Every other
    // runtime keeps stdin ignored, because an open stdin leaves that CLI waiting on
    // input nobody types until the cap runs out into an empty transcript.
    const child = spawn(runtime.command, argv, {
      cwd: REPO_ROOT,
      env: childEnv(ghConfig, arm),
      // Ignored means the child reads /dev/null rather than blocking on a terminal.
      stdio: [runtime.promptOnStdin ? 'pipe' : 'ignore', 'pipe', 'inherit'],
      // A chat turn still running after its cap is stuck, while a started workflow
      // legitimately needs the longer one. The prompt decides which it gets.
      timeout: capMs,
    });
    // The prompt is written and the stream closed at once, so a CLI that reads until
    // the end of input sees a whole prompt. A CLI that exits before reading leaves a
    // broken pipe behind, and that write error is the CLI's failure to report rather
    // than an uncaught error that would end the run early.
    if (child.stdin !== null) {
      child.stdin.on('error', () => {});
      child.stdin.end(prompt);
    }
    const locator = streamLocator(runtime.locator.field ?? null);
    // The turn's own output is still shown, and the locator is read out of the
    // same bytes, so watching a run and recording it never diverge.
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      locator.push(chunk);
      process.stdout.write(chunk);
    });
    child.on('error', (error) => settle({ exit: null, error, streamId: null }));
    child.on('close', (exit) => settle({ exit, error: null, streamId: locator.value() }));
  });
}

// ───────────────────────────────────────────────────────────────
// CLI
// ───────────────────────────────────────────────────────────────

class UsageError extends Error {}

const SCRIPT_NAME = 'run-command-behaviour.mjs';
const SAMPLE_PROMPT = 'sample prompt for argv inspection';
const SAMPLE_SESSION_ID = 'sample-session-id';

// An arm label decides how a later scorer groups a whole log, so a typo would
// quietly invent a third arm. The set is closed for that reason. The off and on
// arms compare one commit with the advisor switched off and on.
const ARMS = ['pre', 'post', 'smoke', 'g2', 'off', 'on'];

// The pre-change arm is the default because it is the one that can run before the
// brief lands. A post-change run has to say which arm it belongs to. The
// started-command set carries its own arm, so a run of it cannot land in the
// change comparison by omission.
const DEFAULT_ARM = 'pre';

const USAGE = [
  `usage: ${SCRIPT_NAME} --print-argv <runtime>`,
  `       ${SCRIPT_NAME} --list <set>`,
  `       ${SCRIPT_NAME} --runtime <runtime> (--set <set> | --row-id <id>...)`,
  '         --out <run-log> [--arm <arm>] [--run <n>] [--fixture <dir>] [--dry-run]',
  `       ${SCRIPT_NAME} --backfill <run-log> --out <new-log> [--brief-only]`,
].join('\n');

function resolveRuntime(name) {
  if (has(RUNTIMES, name)) {
    return RUNTIMES[name];
  }
  if (has(NOT_MEASURED, name)) {
    throw new UsageError(`runtime ${name} is not measured: ${NOT_MEASURED[name]}`);
  }
  throw new UsageError(`unknown runtime: ${name}`);
}

function valueAfter(argv, index, flag) {
  const value = argv[index];
  if (typeof value !== 'string' || value.startsWith('--')) {
    throw new UsageError(`${flag}: a value is required`);
  }
  return value;
}

// A started-command row joins its own comparison whichever flag picked it, so the
// arm follows the rows rather than the invocation. A selection that mixes the two
// kinds of row has no single honest arm, so it stops instead of recording half its
// work under the wrong label.
export function armFor(options, rowIds) {
  if (options.arm !== null) return options.arm;
  const started = rowIds.filter((rowId) => G2_PROMPTS.has(rowId));
  if (started.length === 0) return DEFAULT_ARM;
  if (started.length === rowIds.length) return G2_SET;
  throw new Refusal(
    'mixed_row_arms',
    `started-command rows ${started.join(', ')} cannot share an arm with another row`,
  );
}

// A fresh row answers a fixed question on each arm, so the run number and the arm
// are part of the question. A run that leaves the run number out or files the row
// under another arm could not be paired with the arm it belongs to.
/**
 * Refuse a fresh run that names no measured arm or no run number.
 *
 * @param {object} options - The parsed invocation.
 * @param {string[]} rowIds - The rows this invocation selected.
 */
export function assertFreshRun(options, rowIds) {
  if (!rowIds.some((rowId) => rowId.startsWith('fresh-'))) return;
  if (options.arm !== 'off' && options.arm !== 'on') {
    throw new Refusal('fresh_arm', 'a fresh row runs under arm off or on');
  }
  if (options.run === null) {
    throw new Refusal('fresh_run', 'a fresh row needs --run');
  }
}

function parseOptions(argv) {
  const options = {
    printArgv: null,
    list: null,
    set: null,
    runtime: null,
    rowIds: [],
    arm: null,
    run: null,
    out: null,
    backfill: null,
    fixture: null,
    dryRun: false,
    briefOnly: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--print-argv') {
      index += 1;
      options.printArgv = valueAfter(argv, index, '--print-argv');
    } else if (token === '--list') {
      index += 1;
      options.list = valueAfter(argv, index, '--list');
    } else if (token === '--set') {
      index += 1;
      options.set = valueAfter(argv, index, '--set');
    } else if (token === '--runtime') {
      index += 1;
      options.runtime = valueAfter(argv, index, '--runtime');
    } else if (token === '--row-id') {
      index += 1;
      options.rowIds.push(valueAfter(argv, index, '--row-id'));
    } else if (token === '--arm') {
      index += 1;
      const arm = valueAfter(argv, index, '--arm');
      if (!ARMS.includes(arm)) {
        throw new UsageError(`--arm: expected one of ${ARMS.join(', ')}`);
      }
      options.arm = arm;
    } else if (token === '--run') {
      index += 1;
      const run = valueAfter(argv, index, '--run');
      if (!/^[1-9][0-9]*$/.test(run)) {
        throw new UsageError('--run: a whole number from 1 is required');
      }
      options.run = Number(run);
    } else if (token === '--out') {
      index += 1;
      options.out = resolve(valueAfter(argv, index, '--out'));
    } else if (token === '--backfill') {
      index += 1;
      options.backfill = resolve(valueAfter(argv, index, '--backfill'));
    } else if (token === '--fixture') {
      index += 1;
      options.fixture = resolve(valueAfter(argv, index, '--fixture'));
    } else if (token === '--dry-run') {
      options.dryRun = true;
    } else if (token === '--brief-only') {
      options.briefOnly = true;
    } else {
      throw new UsageError(`unknown option: ${token}`);
    }
  }
  return options;
}

// One mode per invocation. Asking for an argv and a run at once would hide which
// one the operator meant, and a run with no log has nowhere to record its proof.
function selectMode(options) {
  // Only a backfill rewrites delivery, so the flag on any other invocation would
  // parse and then quietly change nothing.
  if (options.briefOnly && options.backfill === null) {
    throw new UsageError('--brief-only needs --backfill');
  }
  if (options.printArgv !== null) return 'print-argv';
  if (options.list !== null) return 'list';
  if (options.backfill !== null) {
    if (options.out === null) throw new UsageError('--out is required');
    return 'backfill';
  }
  if (options.runtime === null) throw new UsageError('--runtime is required');
  if (options.set === null && options.rowIds.length === 0) {
    throw new UsageError('--set or --row-id is required');
  }
  if (options.out === null) throw new UsageError('--out is required');
  return 'run';
}

function writeJson(value) {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

function writeRowIds(rowIds) {
  process.stdout.write(rowIds.map((rowId) => `${rowId}\n`).join(''));
}

function writeArgv(runtimeName) {
  const runtime = resolveRuntime(runtimeName);
  const argv = runtime.buildArgv({ prompt: SAMPLE_PROMPT, sessionId: SAMPLE_SESSION_ID });
  // The prompt rides stdin, so it must not leak into the argv an operator inspects.
  if (runtime.promptOnStdin && argv.includes(SAMPLE_PROMPT)) {
    throw new Error(`${runtimeName}: prompt is on stdin but also in argv`);
  }
  writeJson(argv);
}

// One prompt and its clean-up. The returned status ends the arm as soon as a guard
// fires, so a broken precondition never spends another model call.
async function runTurn(job, options, exempt, isFirst) {
  const before = { status: statusPaths(), ...gitSnapshot() };
  // A live turn can push, so it may only start in the arena the builder made: no
  // remote it could push to by name and the builder's marker in place. The push
  // boundary is childEnv's empty credential helper, empty GH_CONFIG_DIR,
  // GIT_TERMINAL_PROMPT=0 and GIT_ALLOW_PROTOCOL=file, because a push to an explicit
  // URL needs no remote and the protocol setting keeps SSH and HTTPS out of reach
  // whatever keys HOME holds. A dry run spawns nothing and keeps running in this
  // checkout.
  const refusal = turnRefusal(REPO_ROOT, { dryRun: options.dryRun });
  if (refusal !== null) {
    return { status: EXIT_REFUSED, refusal };
  }
  if (isFirst) {
    const dirty = dirtyPaths(before.status, exempt);
    if (dirty.length > 0) {
      return {
        status: EXIT_REFUSED,
        refusal: { ok: false, code: 'worktree_dirty', paths: dirty },
      };
    }
  }

  const sessionId = randomUUID();
  const argv = job.runtime.buildArgv({ prompt: job.prompt, sessionId });
  // A runtime that names its session only in its own store is bracketed by a
  // listing, and the entry the turn added is the session it wrote. A dry run
  // starts no CLI, so it has nothing to list.
  const listed = !options.dryRun && listsStore(job.runtime);
  const listingBefore = listed ? storeIds(job.runtime, job.ghConfig) : null;
  // The pointer is excluded from git, so the restore below never sees a turn that
  // changed or deleted it.
  const pointerPath = join(REPO_ROOT, 'CLAUDE.md');
  const pointerBefore = existsSync(pointerPath) ? readFileSync(pointerPath, 'utf8') : null;
  const turn = options.dryRun
    ? { exit: null, error: null, streamId: null }
    : await spawnTurn(job.runtime, argv, job.prompt, job.cap, job.ghConfig, options.arm);
  const listingAfter = listed ? storeIds(job.runtime, job.ghConfig) : null;
  let reportedId = listed
    ? addedSessionId(listingBefore, listingAfter)
    : turn.streamId;
  // A DSH turn can add helper sessions to the store, so a difference of several
  // entries names no single session. The one its prompt opened is the turn's own.
  if (reportedId === null && job.runtime.locator.kind === 'store') {
    reportedId = await promptSessionId({
      before: listingBefore,
      after: listingAfter,
      prompt: job.prompt,
      firstUserText,
    });
  }

  const after = { status: statusPaths(), ...gitSnapshot() };
  const headMoved = before.head !== after.head || before.stash !== after.stash;
  const changed = changedPaths(before.status, after.status);
  // The locator is kept in hand because the brief reader opens the same session
  // the line records, and resolving it twice could name a different file.
  const locator = locatorFor(job.runtime, sessionId, reportedId);
  const line = {
    runtime: job.runtimeName,
    rowId: job.rowId,
    arm: options.arm,
    ...(options.run === null ? {} : { run: options.run }),
    locator,
    ...(job.fixture === undefined ? {} : { fixture: job.fixture }),
    exit: turn.exit,
    changedPaths: changed,
  };

  if (headMoved) {
    // The worktree the restore was written for is gone. Restoring now could discard
    // whatever the commit or stash brought in, so the paths stay listed instead.
    appendRunLine(options.out, { ...line, restored: false, headMoved: true });
    return { status: EXIT_HEAD_MOVED, refusal: { ok: false, code: 'head_moved', rowId: job.rowId } };
  }

  // A dry run spawns nothing, so an unchanged worktree is the only thing it can
  // honestly report as left as found.
  const restore = options.dryRun ? null : restoreTurn({ cwd: REPO_ROOT, before: before.status });
  const pointerRestored = options.dryRun ? false : restorePointer(REPO_ROOT, pointerBefore);
  const restored = options.dryRun ? changed.length === 0 : restore.restored;
  // The head the reader saw is the only place the offer was named, and not every
  // runtime keeps it, so the offer is replayed after the turn. A dry run still
  // replays it, which lets an operator read the offer without paying for a model
  // call, while the brief stays `unknown` because no session exists to read.
  const offer = replayOffer({ checkoutDir: PROJECT_DIR, prompt: job.prompt, sessionId });
  // Pi, Devin and DSH keep the brief in their session store rather than in the
  // turn records, so the delivery check needs the reader that opens that store.
  const delivered = options.dryRun
    ? 'unknown'
    : await briefDelivered({ runtime: job.runtimeName, locator, loadSession: loadSharedSession });
  appendRunLine(options.out, {
    ...line,
    ...offerLineFields(offer),
    briefDelivered: delivered,
    restored,
    ...(pointerRestored ? { pointerRestored: true } : {}),
    ...(restore !== null && restore.leftoverPaths.length > 0
      ? { leftoverPaths: restore.leftoverPaths }
      : {}),
  });

  if (turn.error !== null) {
    const detail = turn.error.message;
    return { status: 1, refusal: { ok: false, code: 'spawn_failed', runtime: job.runtimeName, detail } };
  }
  if (!restored) {
    return {
      status: 1,
      refusal: {
        ok: false,
        code: 'restore_failed',
        rowId: job.rowId,
        paths: changed,
        ...(restore === null ? {} : { leftoverPaths: restore.leftoverPaths }),
      },
    };
  }
  return { status: 0, refusal: null };
}

async function runArm(options, rowIds) {
  const exempt = exemptPrefix(dirname(options.out));
  const runtime = resolveRuntime(options.runtime);
  const fixture = fixtureDir(options);
  // Created once before the first snapshot, so the folder a turn needs is never
  // read back as a path the turn itself changed.
  const ghConfig = ghConfigDir(options.out);
  mkdirSync(ghConfig, { recursive: true });
  for (let index = 0; index < rowIds.length; index += 1) {
    const rowId = rowIds[index];
    const prompt = promptFor(rowId, fixture);
    const job = {
      runtime,
      runtimeName: options.runtime,
      rowId,
      prompt,
      cap: capForRow(rowId),
      ghConfig,
      ...(G2_PROMPTS.has(rowId) ? { fixture } : {}),
    };
    const result = await runTurn(job, options, exempt, index === 0);
    if (result.refusal !== null) writeJson(result.refusal);
    if (result.status !== 0) return result.status;
  }
  return 0;
}

// A finished log is rewritten from its recorded lines alone, and the fixture folder
// still sits beside the log the arm wrote. The corpus lookup runs before the first
// line is written, so a row the dataset guard refuses leaves no output file behind.
async function backfillLog(options) {
  const fixture = resolve(dirname(options.backfill), G2_FIXTURE_DIRNAME);
  const result = await backfillRunLog({
    inPath: options.backfill,
    outPath: options.out,
    promptFor: (rowId, line) => promptFor(rowId, lineFixture(line, fixture)),
    briefOnly: options.briefOnly,
  });
  writeJson(result);
  return result.ok ? 0 : EXIT_REFUSED;
}

async function main(argv) {
  try {
    const options = parseOptions(argv);
    // Selection runs before the mode check, so an id the dataset guard refuses is
    // answered by that guard rather than by whichever usage check would run first.
    const rowIds = selectedRowIds(options);
    const mode = selectMode(options);
    options.arm = armFor(options, rowIds);
    // A listing writes nothing, so it names rows without needing an arm or a run
    // number. Only a run is held to the fresh set's own rules.
    if (mode === 'run') assertFreshRun(options, rowIds);

    if (mode === 'print-argv') {
      writeArgv(options.printArgv);
      return 0;
    }
    if (mode === 'list') {
      writeRowIds(rowIds);
      return 0;
    }
    if (mode === 'backfill') {
      return await backfillLog(options);
    }
    // An unapproved project hook makes a Codex arm produce zeros that read like
    // refusals, so that arm is not measurable. No turn decides this answer, so a
    // dry run is refused here too and nothing writes the approval.
    if (
      options.runtime === 'codex'
      && codexHookApproval({ projectDir: PROJECT_DIR }) === 'unapproved'
    ) {
      writeJson({
        ok: false,
        code: 'codex-hooks-unapproved',
        runtime: 'codex',
        measurable: false,
        repair: `open /hooks in a Codex session at ${PROJECT_DIR} and approve each entry`,
      });
      return EXIT_REFUSED;
    }
    return await runArm(options, rowIds);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`${SCRIPT_NAME}: ${error.message}\n${USAGE}\n`);
      return EXIT_REFUSED;
    }
    if (error instanceof Refusal) {
      writeJson({ ok: false, code: error.code, detail: error.message });
      return EXIT_REFUSED;
    }
    throw error;
  }
}

// The runner's tables are exported for direct tests, so the CLI runs only when
// this file is the entry point. An imported module that parsed the host's argv
// would refuse on flags it never received. The entry path is compared after
// resolving links, because Node names a linked entry by its real path.
const invokedDirectly = (() => {
  if (typeof process.argv[1] !== 'string') return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (invokedDirectly) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`${SCRIPT_NAME}: ${error.message}\n`);
      process.exitCode = EXIT_REFUSED;
    } else {
      throw error;
    }
  }
}
