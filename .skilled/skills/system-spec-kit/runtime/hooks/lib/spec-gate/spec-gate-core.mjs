// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ COMPONENT: spec-gate core (runtime-neutral Gate-3 policy)                ║
// ╠══════════════════════════════════════════════════════════════════════════╣
// ║ PURPOSE: Runtime-agnostic classify + enforce policy that turns the        ║
// ║          "spec folder before any file mutation" rule from a prompt-time  ║
// ║          instruction into session-scoped state both runtimes can read.   ║
// ║          classifyIntent() reads each user turn: it parses an answer to   ║
// ║          an already-open gate, or opens the gate and returns a bounded   ║
// ║          question when the turn triggers file-mutation intent.          ║
// ║          Delivery shape: classifyIntent() opens the gate and parses      ║
// ║          answers, but it never asks by itself any more. A question       ║
// ║          appended to the user's own turn stalls instruction-literal      ║
// ║          models and keeps re-asking for a whole session, because the     ║
// ║          answer channel (the user's next message) is usually the next     ║
// ║          instruction instead. The question is delivered once, at the      ║
// ║          first real mutation, through the strongest channel the runtime   ║
// ║          has -- a dialog, a block reason, or a one-shot notice -- and     ║
// ║          the marker persisted in the session state file is what stops     ║
// ║          the repeats: process memory cannot hold it, because every hook   ║
// ║          invocation is a fresh process.                                   ║
// ║          evaluateMutation() reads the cached gate state for a Write/Edit ║
// ║          and returns allow/advise/deny -- deny only when the opt-in      ║
// ║          enforce env is set. This module performs the atomic session-    ║
// ║          state persistence and exposes an appendable warning log and a   ║
// ║          throttled sweep, but it NEVER writes to stdout/stderr. Runtime  ║
// ║          adapters own transport; the core records bounded trivial skips.║
// ║          Every entrypoint fails OPEN: any unreadable/corrupt state, a    ║
// ║          classifier throw, an unresolvable root, or an unexpected        ║
// ║          argument shape resolves to allow/no-op with no side effects.    ║
// ╚══════════════════════════════════════════════════════════════════════════╝

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  buildDeliveryReceipt,
  GATE_SPEC_FOLDER_QUESTION_ID,
  hashPolicyBlock as hashCanonicalPolicyBlock,
  recordObservedPolicyDelivery,
} from '../../../../../system-skilled-advisor/runtime/dist/runtime/lib/policy-plan.js';
import {
  appendFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { findRepoRoot } from '../workspace/repo-root.mjs';

// The shared Gate-3 classifier compiles to ESM (`shared/package.json` declares
// "type":"module"), so this core must be ESM too -- a CommonJS `require()` of an
// ESM module fails at runtime. Import the already-compiled dist artifact
// directly; nothing under `runtime/` is touched or rebuilt by this module.
import { classifyPrompt, validateSpecFolderBinding } from '../../../../shared/dist/gate-3-classifier.js';

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const RUNTIME_STATE_RELATIVE_PATH = '.skilled/skills/.state';
const GATE_STATE_DIR_RELATIVE_PATH = `${RUNTIME_STATE_RELATIVE_PATH}/spec-gate`;
const GATE_ARCHIVE_DIR_NAME = '.archive';
const WORKTREE_BINDING_FILENAME = 'worktree-binding.json';
const WARN_LOG_FILENAME = 'spec-gate-warnings.log';
const WARN_LOG_BACKUP_SUFFIX = '.1';
const WARN_LOG_MAX_BYTES_ENV = 'SYSTEM_SPEC_GATE_WARNING_LOG_MAX_BYTES';
const TRIVIAL_MAX_LINES_ENV = 'SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES';
const SWEEP_LOCK_DIR_NAME = '.sweep.lock';
const STATE_TEMP_FILE_REGEX = /^(?:[0-9a-f]+|worktree-binding)\.json\.\d+\.\d+\.tmp$/;

/** Deny is opt-in: unset (default) means classify-and-advise only, never deny. */
export const ENFORCE_ENV = 'SYSTEM_SPEC_GATE_ENFORCE';
/** Full no-op kill-switch: both classify and enforce become inert. */
export const DISABLED_ENV = 'SYSTEM_SPEC_GATE_DISABLED';
/**
 * Repeat-suppression override. Suppression is default-on through the persisted delivery
 * marker on the session's gate state; `1` only arms the legacy shadow telemetry that
 * records the decision, while an explicit off value (`0`/`false`/`no`/`off`) makes every
 * in-gate mutation carry the notice again.
 */
export const GATE_3_DELIVERY_SUPPRESSION_ENV = 'SYSTEM_SPEC_GATE_3_DELIVERY_SUPPRESSION';
export const GATE_3_DELIVERY_SHADOW_ID = 'shadow.gate3-delivery-suppression.v1';
/**
 * Cross-runtime convention for an orchestrated child/dispatched sub-session
 * (see worktree-session.sh's own child-detection branch and the system-cli-orchestration
 * dispatch recipes). A dispatched session has no user turn to answer Gate 3,
 * so it must never be denied even when the enforce env leaks into its
 * environment -- only the exact value '1' reads as a child; every other
 * value (unset, '0', 'true', 'yes', ...) is treated as interactive, the safe
 * default when the signal is missing or ambiguous.
 */
export const CHILD_SESSION_ENV = 'AI_SESSION_CHILD';

/** True only when CHILD_SESSION_ENV is exactly '1'; every other value is interactive. */
export function isChildSession(env) {
  const environment = env && typeof env === 'object' ? env : {};
  return environment[CHILD_SESSION_ENV] === '1';
}

const specGateGuardRequire = createRequire(import.meta.url);
// Takes no environment on purpose: isHookEnabled given an env skips the saved hook-flags
// file, so reading the process environment is what keeps a saved kill switch honoured.
function specGateConcernDisabled() {
  try {
    const { isHookEnabled } = specGateGuardRequire(
      fileURLToPath(new URL('../../../../../../hooks/shared/hook-flags.cjs', import.meta.url)),
    );
    return typeof isHookEnabled === 'function' && isHookEnabled('spec-gate') === false;
  } catch {
    return false;
  }
}

/**
 * Canonical no-session state key. Every adapter that can call classifyIntent()
 * or evaluateMutation() with a missing/empty sessionID MUST resolve to this
 * exact token before (or by leaving sessionID undefined and letting
 * sessionStateKey() below) apply the fallback -- otherwise classify and
 * enforce silently key the same "no session" turn to two different state
 * files and each surface goes blind to the other's state.
 */
export const UNKNOWN_SESSION_ID = '__unknown-session__';

const GATE_ACTIVE_RETENTION_DAYS_ENV = 'SYSTEM_SPEC_GATE_ACTIVE_RETENTION_DAYS';
const GATE_ARCHIVE_RETENTION_DAYS_ENV = 'SYSTEM_SPEC_GATE_ARCHIVE_RETENTION_DAYS';
const GATE_SWEEP_INTERVAL_MS_ENV = 'SYSTEM_SPEC_GATE_SWEEP_INTERVAL_MS';
const DEFAULT_ACTIVE_RETENTION_DAYS = 2;
const DEFAULT_ARCHIVE_RETENTION_DAYS = 90;
const DEFAULT_SWEEP_INTERVAL_MS = 60 * 60 * 1000;
const DEFAULT_WARN_LOG_MAX_BYTES = 256 * 1024;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Tools whose target file the enforce surface evaluates at all. */
export const MUTATING_TOOLS = new Set(['write', 'edit', 'patch', 'multiedit', 'apply_patch', 'apply-patch']);
/** The single deterministic, high-confidence deny predicate never covers anything wider than this. */
export const DENY_CAPABLE_TOOLS = new Set(['write', 'edit']);

// A small, fixed string -- the guard never echoes the classifier's matched-token
// arrays into the TUI or injected context, so the relayed question stays bounded
// and predictable regardless of what a prompt happened to match. This is the
// menu a human answers; it is never appended to a model turn any more, only
// shown by a runtime dialog or relayed by hand (see GATE_3_MUTATION_NOTICE).
export const GATE_3_CHOICE_EXISTING = 'Use an existing spec folder';
export const GATE_3_CHOICE_NEW = 'Create a new spec folder for new or unrelated work';
export const GATE_3_CHOICE_RELATED = 'Use a related folder, phase child, new or existing sub-track, or a series parent for a different change to the same artifact as an existing packet in the same track';
export const GATE_3_CHOICE_SKIP = 'Skip - no spec folder needed for this change';

export const GATE_3_QUESTION = [
  'SPEC FOLDER QUESTION: this turn looks like it will mutate a file. Before any Write/Edit, pick one:',
  `A) ${GATE_3_CHOICE_EXISTING} (reply with its path, e.g. specs/<track>/<NNN-name>)`,
  `B) ${GATE_3_CHOICE_NEW} (reply with a new path, e.g. specs/<track>/<NNN-name>)`,
  'C) Use a related spec folder, phase child or sub-track (new or existing), or a series parent for a different change to the same artifact as an existing packet in the same track (reply with its path, e.g. specs/<track>/<NNN-name> or specs/<parent>/<NNN-phase>)',
  'D) Skip (no spec folder needed for this change)',
].join('\n');

export const GATE_3_BOUND_NOTICE_PREFIX = 'SPEC GATE: bound';

export function boundNotice(path, reason) {
  return [
    `${GATE_3_BOUND_NOTICE_PREFIX} this session to ${path} (${reason}).`,
    `Tell the operator in one line: "Using ${path}, say otherwise." Then continue.`,
    'Do not ask the spec-folder question. A different spec path in a later message rebinds it.',
  ].join('\n');
}

// The model-facing mutation-time notice. Deliberately NOT a bare question: a
// question dropped into a turn reads as a blocking instruction to an
// instruction-literal model, which then stops on every write-intent turn. This
// states the once-per-session contract in the text itself as well, so a runtime
// that cannot remember a delivery still stops asking after the first answer.
export const GATE_3_MUTATION_NOTICE = [
  'SPEC FOLDER QUESTION - this session has no bound spec folder and a file mutation is about to run.',
  'Ask the operator once where this change should live. Recommend one option first and say why, never a neutral menu. Then continue:',
  `A) ${GATE_3_CHOICE_EXISTING} - reply with its path, e.g. specs/<track>/<NNN-name>`,
  `B) ${GATE_3_CHOICE_NEW} - reply with its path, e.g. specs/<track>/<NNN-name> (it does not have to exist yet)`,
  'C) A related folder, a phase child, a new or existing sub-track, or a series parent for a different change to the same artifact as an existing packet in the same track - reply with its path',
  `D) ${GATE_3_CHOICE_SKIP}`,
  'The answer holds for the rest of this session: ask again only when the operator starts work outside that folder.',
  'For a new folder, start /speckit:plan, or /speckit:complete when the operator asked for the build itself: read that command document in full and follow it without :auto.',
  'Once the folder is chosen, write its spec documents by following .skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md.',
].join('\n');

// Where no dialog exists to ask at the mutation, the classify surface still has
// to tell the model what the open gate means without stopping the turn it is on
// -- a deferral, not a question, so it cannot be read as a blocking request.
export const GATE_3_DEFERRED_INSTRUCTION = [
  'SPEC GATE: this session needs a spec-folder decision, but only at the first file mutation.',
  'Do not stop to ask it now; ask it once when you are about to write, then continue.',
].join('\n');

// The human-facing relay question above and the model-facing deny reason
// below are deliberately different strings: GATE_3_QUESTION is what the USER
// sees (a menu to answer); GATE_3_DENY_DETAIL is what the MODEL sees when a
// Write/Edit is actually blocked -- an instruction to go get that answer from
// the user, not a menu the model itself could try to resolve alone. The
// mutation notice is embedded so a blocked model relays the same
// once-per-session shape every other channel delivers.
export const GATE_3_DENY_DETAIL = `DENIED: this Write/Edit needs a bound spec folder first.\n${GATE_3_MUTATION_NOTICE}\nNext: ask the operator the question above, then retry the same call.`;

const GATE_3_DELIVERY_KIND = 'gate-question';
const GATE_3_DELIVERY_HASH_ALGORITHM = 'sha256';
const GATE_3_RELAY_CANDIDATE = '005';
const MAX_GATE_3_SHADOW_RECEIPTS = 256;
const MAX_GATE_3_DELIVERY_STATE_ENTRIES = 256;
const MAX_GATE_3_LIFECYCLE_SESSIONS = 64;
const MAX_GATE_3_SHADOW_ERRORS = 16;
const MAX_GATE_3_SESSION_ID_LENGTH = 256;
const MAX_GATE_3_FINGERPRINT_LENGTH = 512;
const GATE_3_DELIVERY_STATE = new Map();
const GATE_3_SHADOW_RECEIPTS = [];
const GATE_3_LIFECYCLE_EPOCHS = new Map();
const GATE_3_SHADOW_ERRORS = [];
const GATE_3_ERROR_LATCHED = new Set();

function hashGate3DeliveryValue(value) {
  return createHash(GATE_3_DELIVERY_HASH_ALGORITHM)
    .update(JSON.stringify(value), 'utf8')
    .digest('hex');
}

function normalizedGate3Fingerprint(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  if (!normalized.length || normalized.length > MAX_GATE_3_FINGERPRINT_LENGTH) return null;
  return normalized;
}

function normalizedGate3Session(sessionID) {
  const normalized = normalizedGate3Fingerprint(sessionID);
  if (!normalized || normalized.length > MAX_GATE_3_SESSION_ID_LENGTH) return null;
  if (normalized === UNKNOWN_SESSION_ID) return null;
  if (normalized === '__global__' || normalized === '<unknown>') return null;
  if (/^(?:unknown|unresolved|ambiguous)(?:$|[-_:])/i.test(normalized)) return null;
  return normalized;
}

function gate3QuestionHash() {
  return hashCanonicalPolicyBlock({
    id: GATE_SPEC_FOLDER_QUESTION_ID,
    content: GATE_3_QUESTION,
    order: 4,
  });
}

function recordGate3ShadowError(label) {
  if (GATE_3_SHADOW_ERRORS.length >= MAX_GATE_3_SHADOW_ERRORS) {
    GATE_3_SHADOW_ERRORS.shift();
  }
  GATE_3_SHADOW_ERRORS.push({ label, at: Date.now() });
}

function boundGate3ErrorLatch() {
  while (GATE_3_ERROR_LATCHED.size > MAX_GATE_3_LIFECYCLE_SESSIONS) {
    const oldest = GATE_3_ERROR_LATCHED.values().next().value;
    if (typeof oldest !== 'string') break;
    GATE_3_ERROR_LATCHED.delete(oldest);
  }
}

function latchGate3SessionFullDelivery(sessionID) {
  const session = normalizedGate3Session(sessionID);
  if (!session) return;
  clearGate3SessionDelivery(sessionID);
  GATE_3_ERROR_LATCHED.add(session);
  boundGate3ErrorLatch();
}

function pushGate3ShadowReceipt(receipt) {
  if (GATE_3_SHADOW_RECEIPTS.length >= MAX_GATE_3_SHADOW_RECEIPTS) {
    GATE_3_SHADOW_RECEIPTS.shift();
  }
  GATE_3_SHADOW_RECEIPTS.push(receipt);
}

function boundGate3DeliveryState() {
  while (GATE_3_DELIVERY_STATE.size > MAX_GATE_3_DELIVERY_STATE_ENTRIES) {
    const oldest = GATE_3_DELIVERY_STATE.keys().next().value;
    if (oldest === undefined) break;
    GATE_3_DELIVERY_STATE.delete(oldest);
  }
}

function boundGate3LifecycleEpochs() {
  while (GATE_3_LIFECYCLE_EPOCHS.size > MAX_GATE_3_LIFECYCLE_SESSIONS) {
    const oldest = GATE_3_LIFECYCLE_EPOCHS.keys().next().value;
    if (typeof oldest !== 'string') break;
    GATE_3_LIFECYCLE_EPOCHS.delete(oldest);
  }
}

/** Build an observed host receipt for Gate-3 question delivery tests and adapters. */
export function buildGate3ObservedReceipt(lifecycleEpoch = 0) {
  const epoch = validGate3LifecycleEpoch(lifecycleEpoch) ?? 0;
  const questionHash = gate3QuestionHash();
  return buildDeliveryReceipt({
    shadowId: GATE_3_DELIVERY_SHADOW_ID,
    plannedHash: questionHash,
    emittedHash: questionHash,
    byteCount: Buffer.byteLength(GATE_3_QUESTION, 'utf8'),
    lifecycleEpoch: epoch,
    transformMessageIdentity: null,
    hostReceiptStatus: 'observed',
  });
}

/** Return the current lifecycle epoch for a confirmed session key. */
export function currentGate3LifecycleEpoch(sessionID) {
  const session = normalizedGate3Session(sessionID);
  if (!session) return 0;
  return GATE_3_LIFECYCLE_EPOCHS.get(session) ?? 0;
}

/** Advance lifecycle epoch for a session and clear its delivery shadow state. */
export function advanceGate3LifecycleEpoch(sessionID, _reason) {
  const session = normalizedGate3Session(sessionID);
  if (!session) return 0;
  clearGate3SessionDelivery(sessionID);
  const next = (GATE_3_LIFECYCLE_EPOCHS.get(session) ?? 0) + 1;
  GATE_3_LIFECYCLE_EPOCHS.set(session, next);
  boundGate3LifecycleEpochs();
  return next;
}

/** Clear process-local Gate-3 delivery entries for one session. */
export function clearGate3SessionDelivery(sessionID) {
  const session = normalizedGate3Session(sessionID);
  if (!session) return;
  for (const [key, value] of GATE_3_DELIVERY_STATE.entries()) {
    if (value?.session === session) {
      GATE_3_DELIVERY_STATE.delete(key);
    }
  }
}

function validGate3LifecycleEpoch(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

function gate3Environment(env) {
  return env && typeof env === 'object' ? env : process.env;
}

function gate3SuppressionFlagEnabled(env) {
  return gate3Environment(env)[GATE_3_DELIVERY_SUPPRESSION_ENV] === '1';
}

// The repeat-suppression contract for mutation-time delivery: an undelivered
// gate always delivers; once delivered, the same session stays quiet until the
// gate re-opens, a resume trigger arrives, or an answer attempt fails to bind
// (each of those clears the marker below). Only an explicit off value restores
// the old emit-every-time behaviour -- the default has to be the quiet one,
// because re-emitting was the defect this guards against.
const GATE_3_EMIT_ALWAYS_VALUES = new Set(['0', 'false', 'no', 'off']);
function gate3EmissionAlwaysOn(env) {
  const raw = gate3Environment(env)[GATE_3_DELIVERY_SUPPRESSION_ENV];
  if (raw === undefined || raw === null) return false;
  return GATE_3_EMIT_ALWAYS_VALUES.has(String(raw).trim().toLowerCase());
}

// The marker fields live in the same per-session state file as the gate
// status, so suppression survives runtimes that lose process memory between
// events -- every hook invocation is a fresh process -- and does not depend on
// the in-memory lifecycle-epoch/shadow machinery, which stays telemetry.
// Known window: two mutations that start in the same session before either
// records its marker can both deliver, because the check and the write are
// separate steps across processes. A lock would buy a quieter repeat, at the
// cost of a coordination file every runtime has to honor; a double notice is
// harmless, so the cheaper contract stands.
const GATE_3_MARKER_FIELDS = ['questionDeliveredAtMs', 'questionDeliveredChannel', 'questionDeliveredCount'];

function gate3PlainState(state) {
  return state && typeof state === 'object' && !Array.isArray(state) ? state : {};
}

function gate3DeliveryMarker(state) {
  const plain = gate3PlainState(state);
  const at = plain.questionDeliveredAtMs;
  if (typeof at !== 'number' || !Number.isFinite(at) || at <= 0) return null;
  const channel = normalizedGate3Fingerprint(plain.questionDeliveredChannel) ?? 'unknown';
  const count = Number.isInteger(plain.questionDeliveredCount) && plain.questionDeliveredCount > 0
    ? plain.questionDeliveredCount
    : 1;
  return { at, channel, count };
}

function gate3StateWithMarker(state, channel) {
  const marker = gate3DeliveryMarker(state);
  return {
    ...gate3PlainState(state),
    questionDeliveredAtMs: Date.now(),
    questionDeliveredChannel: normalizedGate3Fingerprint(channel) ?? 'unknown',
    questionDeliveredCount: (marker?.count ?? 0) + 1,
  };
}

function gate3StateWithoutMarker(state) {
  const plain = { ...gate3PlainState(state) };
  for (const field of GATE_3_MARKER_FIELDS) delete plain[field];
  return plain;
}

function gate3EmissionBlocked(environment) {
  return environment[DISABLED_ENV] === '1' || specGateConcernDisabled();
}

/**
 * Whether the one-shot deferral instruction still has to be relayed in this
 * session -- the no-dialog path, where classification cannot ask and the
 * mutation notice may never reach a model turn. Fail-open: anything unexpected
 * reports "do not deliver", so a state problem can never add text to a turn.
 *
 * @param {{ sessionID?: string, projectDir?: string, env?: NodeJS.ProcessEnv }} request
 * @returns {{ deliver: boolean }}
 */
export function shouldDeliverGate3Deferral(request = {}) {
  try {
    const safe = request && typeof request === 'object' ? request : {};
    const environment = gate3Environment(safe.env);
    if (gate3EmissionBlocked(environment) || isChildSession(environment)) return { deliver: false };
    const { stateDir } = resolveGuardPaths(safe.projectDir || process.cwd());
    const state = readGateState(stateDir, safe.sessionID);
    if (state.status !== 'open') return { deliver: false };
    if (gate3DeliveryMarker(state) && !gate3EmissionAlwaysOn(environment)) return { deliver: false };
    return { deliver: true };
  } catch (_) {
    return { deliver: false };
  }
}

/**
 * Record that the question, or the deferral instruction standing in for it,
 * reached the operator through some channel, so no later surface in this
 * session delivers it again. Adapter-invoked after its envelope is written
 * (mirroring observe()); a failed write only means a later mutation may ask
 * again, never that a mutation is blocked.
 *
 * @param {{ sessionID?: string, projectDir?: string, channel?: string, env?: NodeJS.ProcessEnv }} request
 * @returns {boolean} Whether the marker landed on disk.
 */
export function recordGate3NoticeDelivered(request = {}) {
  try {
    const safe = request && typeof request === 'object' ? request : {};
    const environment = gate3Environment(safe.env);
    if (gate3EmissionBlocked(environment) || isChildSession(environment)) return false;
    const { stateDir } = resolveGuardPaths(safe.projectDir || process.cwd());
    const state = readGateState(stateDir, safe.sessionID);
    if (state.status !== 'open') return false;
    return writeGateStateAtomic(stateDir, safe.sessionID, gate3StateWithMarker(state, safe.channel));
  } catch (_) {
    return false;
  }
}

/**
 * Clear the one-time delivery marker so the question may be put once more.
 * Used where a session boundary arrives without a prompt to classify -- a
 * runtime resume event -- and by the classify path when a resume trigger lands
 * on an already-open gate. A closed gate is left alone.
 *
 * @param {{ sessionID?: string, projectDir?: string, env?: NodeJS.ProcessEnv }} request
 * @returns {boolean} Whether a marker was cleared.
 */
export function rearmGate3NoticeDelivery(request = {}) {
  try {
    const safe = request && typeof request === 'object' ? request : {};
    const environment = gate3Environment(safe.env);
    if (gate3EmissionBlocked(environment) || isChildSession(environment)) return false;
    const { stateDir } = resolveGuardPaths(safe.projectDir || process.cwd());
    const state = readGateState(stateDir, safe.sessionID);
    if (state.status !== 'open' || !gate3DeliveryMarker(state)) return false;
    return writeGateStateAtomic(stateDir, safe.sessionID, gate3StateWithoutMarker(state));
  } catch (_) {
    return false;
  }
}

/**
 * Bind an already-resolved answer programmatically. This is the interactive
 * dialog path, where the operator chose in a UI instead of typing into a
 * prompt turn; acceptance and persistence are the same as for a conversational
 * answer, so every later surface reads the gate the same way. Never throws and
 * never partially binds: a rejected answer leaves the gate open.
 *
 * @param {{ answer?: { type?: string, path?: string }, sessionID?: string, projectDir?: string, env?: NodeJS.ProcessEnv }} request
 * @returns {{ accepted: boolean, status: string|null, resolvedPath: string|null, reason: string|null }}
 */
export function bindGate3Answer(request = {}) {
  const reject = (reason, status = null) => ({ accepted: false, status, resolvedPath: null, reason });
  try {
    const safe = request && typeof request === 'object' ? request : {};
    const environment = gate3Environment(safe.env);
    if (gate3EmissionBlocked(environment)) return reject('disabled');
    if (isChildSession(environment)) return reject('child_session');
    const answer = safe.answer && typeof safe.answer === 'object' ? safe.answer : null;
    if (!answer) return reject('no_answer');
    const projectDir = safe.projectDir || process.cwd();
    const { stateDir } = resolveGuardPaths(projectDir);
    const state = readGateState(stateDir, safe.sessionID);
    if (state.status !== 'open') return reject('gate_not_open', state.status ?? null);

    if (answer.type === 'skip') {
      const wrote = writeGateStateAtomic(stateDir, safe.sessionID, { status: 'skipped', answeredAtMs: Date.now() });
      return wrote
        ? { accepted: true, status: 'skipped', resolvedPath: null, reason: null }
        : reject('state_write_failed', 'open');
    }

    const candidatePath = typeof answer.path === 'string' ? answer.path.trim() : '';
    if (!candidatePath) return reject('missing_path', 'open');
    const binding = acceptPriorAnswerBinding(candidatePath, projectDir);
    if (!binding.accepted) return reject('binding_rejected', 'open');
    const answeredAtMs = Date.now();
    const wrote = writeGateStateAtomic(stateDir, safe.sessionID, {
      status: 'satisfied',
      boundSpecFolder: { path: candidatePath, source: 'prior_answer' },
      validatedResolvedPath: binding.resolvedAbsolutePath,
      answeredAtMs,
    });
    if (wrote) {
      writeWorktreeBindingIfLinked(
        stateDir,
        projectDir,
        { path: candidatePath, source: 'prior_answer' },
        binding.resolvedAbsolutePath,
        answeredAtMs,
      );
    }
    return wrote
      ? { accepted: true, status: 'satisfied', resolvedPath: binding.resolvedAbsolutePath, reason: null }
      : reject('state_write_failed', 'open');
  } catch (_) {
    return reject('internal');
  }
}

function gate3ReceiptStatus(receipt) {
  if (receipt === 'configured' || receipt === 'observed') return receipt;
  if (receipt && typeof receipt === 'object') {
    if (receipt.hostReceiptStatus === 'configured' || receipt.hostReceiptStatus === 'observed') {
      return receipt.hostReceiptStatus;
    }
  }
  return 'unobserved';
}

function gate3DeliveryConfirmed(request) {
  const receipt = request.receipt;
  if (!receipt || typeof receipt !== 'object') return false;
  if (receipt.hostReceiptStatus !== 'observed') return false;
  const epoch = validGate3LifecycleEpoch(request.lifecycleEpoch);
  if (epoch === null || epoch < 1) return false;
  const questionHash = gate3QuestionHash();
  return receipt.plannedHash === questionHash && receipt.lifecycleEpoch === epoch;
}

function gate3StateFields(gateState = {}) {
  if (!gateState || typeof gateState !== 'object' || Array.isArray(gateState)) return null;
  const status = normalizedGate3Fingerprint(gateState.status);
  const directTaskScopeFingerprint = normalizedGate3Fingerprint(gateState.taskScopeFingerprint);
  const taskFingerprint = normalizedGate3Fingerprint(gateState.taskFingerprint);
  const scopeFingerprint = normalizedGate3Fingerprint(gateState.scopeFingerprint);
  const taskScopeFingerprint = directTaskScopeFingerprint
    ?? (taskFingerprint && scopeFingerprint ? JSON.stringify([taskFingerprint, scopeFingerprint]) : null);
  const answerState = normalizedGate3Fingerprint(gateState.answerState ?? 'awaiting-answer');
  const lifecycleState = normalizedGate3Fingerprint(gateState.lifecycleState ?? 'steady');
  if (!status || !taskScopeFingerprint || !answerState || !lifecycleState) return null;
  return { status, taskScopeFingerprint, answerState, lifecycleState };
}

/** Hash the gate state that determines whether a relay is unchanged. */
export function buildGate3StateHash(gateState = {}) {
  const fields = gate3StateFields(gateState);
  return fields ? hashGate3DeliveryValue(fields) : null;
}

/** Hash the three delivery-scope dimensions without retaining raw session data. */
export function buildGate3DeliveryKey({ sessionID, lifecycleEpoch, gateStateHash } = {}) {
  const session = normalizedGate3Session(sessionID);
  const epoch = validGate3LifecycleEpoch(lifecycleEpoch);
  const stateHash = normalizedGate3Fingerprint(gateStateHash);
  if (!session || epoch === null || !stateHash) return null;
  return hashGate3DeliveryValue({ session, lifecycleEpoch: epoch, gateStateHash: stateHash });
}

function gate3DeliveryRequestKey(request = {}) {
  const gateStateHash = buildGate3StateHash(request.gateState);
  const key = buildGate3DeliveryKey({
    sessionID: request.sessionID,
    lifecycleEpoch: request.lifecycleEpoch,
    gateStateHash,
  });
  return { gateStateHash, key };
}

/**
 * Return whether a full Gate-3 relay has already been confirmed for the same
 * open state in the same session and lifecycle epoch. This is a delivery
 * predicate only; callers that classify turns or enforce mutations do not use
 * it.
 */
export function shouldSuppressGate3Delivery(request = {}) {
  try {
    const environment = gate3Environment(request.env);
    if (!gate3SuppressionFlagEnabled(environment)
      || environment[DISABLED_ENV] === '1'
      || isChildSession(environment)
      || (request.deliveryKind ?? GATE_3_DELIVERY_KIND) !== GATE_3_DELIVERY_KIND
      || request.question !== GATE_3_QUESTION) {
      return false;
    }

    const session = normalizedGate3Session(request.sessionID);
    if (session && GATE_3_ERROR_LATCHED.has(session)) return false;

    const stateFields = gate3StateFields(request.gateState);
    if (!stateFields || stateFields.status !== 'open') return false;
    const { key } = gate3DeliveryRequestKey(request);
    return key !== null && GATE_3_DELIVERY_STATE.has(key);
  } catch (_) {
    return false;
  }
}

function gate3ShadowReceipt(request, gateStateHash, key, suppressionEligible) {
  const lifecycleEpoch = validGate3LifecycleEpoch(request.lifecycleEpoch);
  const questionHash = hashCanonicalPolicyBlock({
    id: GATE_SPEC_FOLDER_QUESTION_ID,
    content: GATE_3_QUESTION,
    order: 4,
  });
  const receipt = buildDeliveryReceipt({
    shadowId: GATE_3_DELIVERY_SHADOW_ID,
    plannedHash: questionHash,
    emittedHash: questionHash,
    byteCount: Buffer.byteLength(GATE_3_QUESTION, 'utf8'),
    lifecycleEpoch: lifecycleEpoch ?? 0,
    transformMessageIdentity: null,
    hostReceiptStatus: gate3ReceiptStatus(request.receipt),
  });
  return Object.freeze({
    ...receipt,
    sessionKeyHash: normalizedGate3Session(request.sessionID)
      ? hashGate3DeliveryValue(normalizedGate3Session(request.sessionID))
      : null,
    gateStateHash,
    deliveryKeyHash: key,
    suppressionEligible,
    suppressionConsumed: false,
  });
}

function recordGate3ObservedEmission(request = {}) {
  try {
    const epoch = validGate3LifecycleEpoch(request.lifecycleEpoch);
    const sessionId = normalizedGate3Session(request.sessionID);
    if (epoch === null || epoch <= 0 || !sessionId) return;
    const runtime = typeof request.runtime === 'string' && request.runtime.length > 0
      ? request.runtime
      : 'unknown';
    recordObservedPolicyDelivery({
      runtime,
      candidate: GATE_3_RELAY_CANDIDATE,
      blockId: GATE_SPEC_FOLDER_QUESTION_ID,
      content: GATE_3_QUESTION,
      contentHash: gate3QuestionHash(),
      lifecycleEpoch: epoch,
      sessionId,
      sessionIdentityConfirmed: true,
    });
  } catch (_) {
    // Host observation is fail-open so a throwing sink cannot affect delivery.
  }
}

/**
 * Observe a Gate-3 question delivery without changing the returned relay.
 * Confirmed deliveries seed the next shadow decision; no shadow decision is
 * consumed by this phase.
 */
export function observeGate3QuestionDelivery(request = {}) {
  const safeRequest = request && typeof request === 'object' ? request : {};
  const question = typeof safeRequest.question === 'string' ? safeRequest.question : null;
  try {
    const environment = gate3Environment(safeRequest.env);
    const shadowEnabled = gate3SuppressionFlagEnabled(environment);
    const childSession = isChildSession(environment);
    if (!shadowEnabled || environment[DISABLED_ENV] === '1') {
      GATE_3_DELIVERY_STATE.clear();
      return { question, suppressionEligible: false, suppressionConsumed: false };
    }
    const { gateStateHash, key } = gate3DeliveryRequestKey(safeRequest);
    const suppressionEligible = question !== null && shouldSuppressGate3Delivery({
      ...safeRequest,
      deliveryKind: safeRequest.deliveryKind ?? GATE_3_DELIVERY_KIND,
      question,
    });

    if (shadowEnabled && !childSession && question === GATE_3_QUESTION) {
      const receipt = gate3ShadowReceipt(safeRequest, gateStateHash, key, suppressionEligible);
      pushGate3ShadowReceipt(receipt);
      if (typeof safeRequest.onShadowReceipt === 'function') {
        try { safeRequest.onShadowReceipt(receipt); } catch (_) {
          recordGate3ShadowError('onShadowReceipt');
          latchGate3SessionFullDelivery(safeRequest.sessionID);
        }
      }
    }

    if (safeRequest.emitted === true && !childSession && question === GATE_3_QUESTION) {
      recordGate3ObservedEmission(safeRequest);
    }

    if (shadowEnabled
      && !childSession
      && question === GATE_3_QUESTION
      && key !== null
      && gate3DeliveryConfirmed(safeRequest)
      && gate3StateFields(safeRequest.gateState)?.status === 'open') {
      const session = normalizedGate3Session(safeRequest.sessionID);
      GATE_3_DELIVERY_STATE.set(key, {
        gateStateHash,
        lifecycleEpoch: safeRequest.lifecycleEpoch,
        session,
      });
      boundGate3DeliveryState();
    }

    return { question, suppressionEligible, suppressionConsumed: false };
  } catch (_) {
    recordGate3ShadowError('observeGate3QuestionDelivery');
    latchGate3SessionFullDelivery(safeRequest.sessionID);
    return { question, suppressionEligible: false, suppressionConsumed: false };
  }
}

/** Return immutable shadow receipts for verification or a host-owned logger. */
export function getGate3ShadowReceipts() {
  return Object.freeze(GATE_3_SHADOW_RECEIPTS.map((receipt) => ({ ...receipt })));
}

/** Clear process-local delivery state and receipts for an isolated lifecycle. */
export function resetGate3DeliveryShadow() {
  GATE_3_DELIVERY_STATE.clear();
  GATE_3_SHADOW_RECEIPTS.length = 0;
  GATE_3_LIFECYCLE_EPOCHS.clear();
  GATE_3_SHADOW_ERRORS.length = 0;
  GATE_3_ERROR_LATCHED.clear();
}

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS -- SESSION-SCOPED STATE (ATOMIC FILE PERSISTENCE)
// ───────────────────────────────────────────────────────────────────

/**
 * Hex-encode a session id into a filesystem-safe state-file key. Falls back
 * to the canonical unknown-session token so every caller with a missing id
 * still lands on one shared state file instead of scattering per-call keys.
 *
 * @param {string} [sessionID]
 * @returns {string}
 */
export function sessionStateKey(sessionID) {
  return Buffer.from(String(sessionID ?? UNKNOWN_SESSION_ID), 'utf8').toString('hex');
}

/**
 * Resolve the session identity a runtime should key gate state on. Some
 * hosts hand out a fresh session id per invocation while the session FILE
 * stays stable for one conversation, so the file wins when present;
 * otherwise the raw id (or the canonical unknown token) keeps classify and
 * enforce on the same key.
 *
 * @param {{ sessionId?: string, sessionFile?: string }} identity
 * @returns {string}
 */
export function resolveSessionKey({ sessionId, sessionFile } = {}) {
  if (typeof sessionFile === 'string' && sessionFile.trim()) {
    const base = sessionFile.split(/[\\/]/).pop();
    if (base && base.trim()) return `file:${base.trim()}`;
  }
  return String(sessionId ?? UNKNOWN_SESSION_ID);
}

/**
 * Reduce a runtime adapter's input to the user's own latest turn before
 * classification. Two injected layers must never classify: sibling input
 * handlers append an advisor capsule whose tail ends in a stable label, and
 * harnesses that embed the conversation render history turns between [user]
 * markers. A marker-only tail falls back to the whole text rather than
 * dropping the turn. This is a string contract with the renderer that owns
 * the label -- if that label changes, update both sides together.
 *
 * @param {string} text
 * @returns {string}
 */
export function sanitizePromptForClassify(text) {
  let prompt = typeof text === 'string' ? text : '';
  const directivesAt = prompt.lastIndexOf('\nDirectives:');
  if (directivesAt >= 0) prompt = prompt.slice(0, directivesAt);
  const lastUserTurn = prompt.lastIndexOf('[user]');
  if (lastUserTurn >= 0) {
    const suffix = prompt.slice(lastUserTurn + '[user]'.length);
    if (suffix.trim()) prompt = suffix;
  }
  return prompt;
}

/**
 * Resolve the state directory a runtime adapter must read and write gate
 * state under, anchored to the repository root rather than the caller's cwd.
 *
 * @param {string} [projectDir]
 * @returns {{ stateDir: string }}
 */
export function resolveGuardPaths(projectDir) {
  // Anchor here rather than at each call site: gate state must land at the
  // repository root even when the plugin host hands us a nested working
  // directory, which is what planted stray .skilled trees across the tree.
  const dir = findRepoRoot(projectDir || process.cwd());
  return { stateDir: join(dir, GATE_STATE_DIR_RELATIVE_PATH) };
}

/**
 * Build Git arguments that suppress repository-configured fsmonitor hooks.
 *
 * @param {string[]} args
 * @returns {string[]}
 */
export function gitCommandArgs(args) {
  return ['-c', 'core.fsmonitor=false', ...args];
}

/**
 * Return whether a repository path belongs to a linked Git worktree.
 *
 * @param {string} [projectDir]
 * @returns {boolean}
 */
export function isLinkedWorktree(projectDir) {
  try {
    const workingDir = typeof projectDir === 'string' && projectDir.trim()
      ? projectDir
      : process.cwd();
    const options = {
      cwd: workingDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 1000,
    };
    const gitDir = execFileSync('git', gitCommandArgs(['rev-parse', '--git-dir']), options).trim();
    const commonDir = execFileSync('git', gitCommandArgs(['rev-parse', '--git-common-dir']), options).trim();
    if (!gitDir || !commonDir) return false;
    return resolve(workingDir, gitDir) !== resolve(workingDir, commonDir);
  } catch (_) {
    return false;
  }
}

function gateStatePath(stateDir, sessionID) {
  return join(stateDir, `${sessionStateKey(sessionID)}.json`);
}

/**
 * Read a session's persisted gate state. Fails open to an empty object on a
 * missing, corrupt, or unreadable file, which every caller treats the same
 * as "gate never opened."
 *
 * @param {string} stateDir
 * @param {string} sessionID
 * @returns {Record<string, unknown>}
 */
export function readGateState(stateDir, sessionID) {
  try {
    const raw = readFileSync(gateStatePath(stateDir, sessionID), 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    // Missing, corrupt, or unreadable state reads as "never opened" -- fail open.
    return {};
  }
}

/**
 * Persist a session's gate state via write-then-rename so a reader never
 * observes a partially written file.
 *
 * @param {string} stateDir
 * @param {string} sessionID
 * @param {Record<string, unknown>} state
 * @returns {boolean} Whether the write landed on disk.
 */
export function writeGateStateAtomic(stateDir, sessionID, state) {
  try {
    mkdirSync(stateDir, { recursive: true });
  } catch (_) {
    return false;
  }
  const finalPath = gateStatePath(stateDir, sessionID);
  const tempPath = `${finalPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(tempPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
    renameSync(tempPath, finalPath);
    return true;
  } catch (_) {
    try { unlinkSync(tempPath); } catch (_ignored) { /* best-effort cleanup */ }
    // Fail open: a persistence error must never block the write it guards.
    return false;
  }
}

function readWorktreeBinding(stateDir) {
  try {
    const parsed = JSON.parse(readFileSync(join(stateDir, WORKTREE_BINDING_FILENAME), 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (_) {
    return null;
  }
}

function writeWorktreeBindingAtomic(stateDir, binding) {
  try {
    mkdirSync(stateDir, { recursive: true });
  } catch (_) {
    return false;
  }
  const finalPath = join(stateDir, WORKTREE_BINDING_FILENAME);
  const tempPath = `${finalPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(tempPath, `${JSON.stringify(binding, null, 2)}\n`, 'utf8');
    renameSync(tempPath, finalPath);
    return true;
  } catch (_) {
    try { unlinkSync(tempPath); } catch (_ignored) { /* best-effort cleanup */ }
    return false;
  }
}

function writeWorktreeBindingIfLinked(stateDir, projectDir, boundSpecFolder, validatedResolvedPath, boundAtMs) {
  try {
    if (!isLinkedWorktree(projectDir)) return false;
    return writeWorktreeBindingAtomic(stateDir, {
      path: boundSpecFolder.path,
      validatedResolvedPath,
      boundAtMs,
      source: boundSpecFolder.source,
    });
  } catch (_) {
    return false;
  }
}

function readValidatedWorktreeBinding(stateDir, projectDir) {
  if (!isLinkedWorktree(projectDir)) return null;
  const stored = readWorktreeBinding(stateDir);
  if (typeof stored?.path !== 'string') return null;
  const requestedPacketPath = resolve(projectDir || process.cwd(), stored.path);
  if (!packetAndSpecWithinSpecRoot(requestedPacketPath, projectDir)) return null;
  const accepted = acceptPriorAnswerBinding(stored.path, projectDir);
  if (
    !accepted.accepted
    || !accepted.resolvedAbsolutePath
    || !packetAndSpecWithinSpecRoot(accepted.resolvedAbsolutePath, projectDir)
  ) return null;
  // Planned answers may be missing, but a reused binding must still name a live packet.
  if (!directoryExists(accepted.resolvedAbsolutePath)) return null;
  return { path: stored.path, validatedResolvedPath: accepted.resolvedAbsolutePath };
}

/**
 * Remove a session's persisted gate state file, if any.
 *
 * @param {string} stateDir
 * @param {string} sessionID
 * @returns {boolean} Whether a file was removed.
 */
export function evictGateState(stateDir, sessionID) {
  try {
    unlinkSync(gateStatePath(stateDir, sessionID));
    return true;
  } catch (_) {
    return false;
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. HELPERS -- WARNING LOG + RETENTION (ADAPTER-INVOKED ONLY)
// ───────────────────────────────────────────────────────────────────

function positiveIntFromEnv(env, name, fallback) {
  const raw = Number((env || process.env)[name]);
  return Number.isFinite(raw) && raw > 0 ? Math.trunc(raw) : fallback;
}

function maintainWarningLogPath(logPath, incomingBytes = 0) {
  const retentionMs = positiveIntFromEnv(process.env, GATE_ARCHIVE_RETENTION_DAYS_ENV, DEFAULT_ARCHIVE_RETENTION_DAYS) * MS_PER_DAY;

  for (const candidatePath of [logPath, `${logPath}${WARN_LOG_BACKUP_SUFFIX}`]) {
    try {
      const fileStats = statSync(candidatePath);
      if (Date.now() - fileStats.mtimeMs > retentionMs) unlinkSync(candidatePath);
    } catch (_) {
      // Absent or unreadable logs require no maintenance.
    }
  }

  try {
    const fileStats = statSync(logPath);
    const maxBytes = positiveIntFromEnv(process.env, WARN_LOG_MAX_BYTES_ENV, DEFAULT_WARN_LOG_MAX_BYTES);
    if (fileStats.size + incomingBytes <= maxBytes) return;

    const backupPath = `${logPath}${WARN_LOG_BACKUP_SUFFIX}`;
    try { unlinkSync(backupPath); } catch (_ignored) { /* a prior generation is optional */ }
    renameSync(logPath, backupPath);
  } catch (_) {
    // Absent or unreadable logs require no rotation.
  }
}

const LOG_FIELD_UNSAFE_CHARS_REGEX = /[\r\n|]+/g;
const LOG_FIELD_MAX_LENGTH = 500;

function sanitizeLogField(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const collapsed = text.replace(LOG_FIELD_UNSAFE_CHARS_REGEX, ' ').trim();
  if (collapsed.length === 0) return '-';
  return collapsed.length > LOG_FIELD_MAX_LENGTH ? `${collapsed.slice(0, LOG_FIELD_MAX_LENGTH)}...` : collapsed;
}

const PATH_REDACTED_PLACEHOLDER = '[REDACTED]';

// The target filePath itself can carry a secret-shaped segment (e.g. a file
// or directory literally named "token=sk_live_...") even though command
// contents are already excluded from this telemetry line entirely -- mirrors
// the secret-scrub idiom system-cli-orchestration/cli-opencode's dispatch-audit core uses
// (see scripts/lib/dispatch-audit.mjs SECRET_PATTERNS), scoped down to the
// two shapes that actually occur in a filesystem path: a key=value-style
// segment naming a token/key/secret/password, and a bare known provider
// secret-key prefix. Each pattern replaces only the secret-shaped span, never
// the whole path, so the rest stays useful for a reader while the value never
// lands on disk.
const PATH_SECRET_PATTERNS = [
  { regex: /\b([A-Za-z0-9_]*(?:token|key|secret|password)[A-Za-z0-9_]*=)([^/\\?#]+)/gi, replacement: `$1${PATH_REDACTED_PLACEHOLDER}` },
  { regex: /\b(sk-[A-Za-z0-9_-]{10,}|sk_(?:live|test)_[A-Za-z0-9]{6,}|pk_(?:live|test)_[A-Za-z0-9]{6,}|ghp_[A-Za-z0-9]{10,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{12,})\b/g, replacement: PATH_REDACTED_PLACEHOLDER },
];

function redactPathSecrets(filePath) {
  if (typeof filePath !== 'string' || filePath.length === 0) return filePath;
  let redacted = filePath;
  for (const { regex, replacement } of PATH_SECRET_PATTERNS) {
    redacted = redacted.replace(regex, replacement);
  }
  return redacted;
}

/**
 * Compose the one canonical, single-line telemetry payload both runtime
 * adapters write on every advise / would-deny mutation event. Every field is
 * sanitized independently (pipes and newlines stripped, length-clamped) so a
 * hostile filePath or sessionID can never inject a second log line or
 * misalign the parser -- the fields are joined AFTER sanitization, so a
 * stripped pipe inside one field can never be confused with a real
 * separator. filePath is additionally secret-scrubbed (see
 * redactPathSecrets) BEFORE sanitization, so a secret-shaped path segment
 * never reaches the retained log even once.
 *
 * @param {{ runtime?: string, sessionID?: string, tool?: string, filePath?: string, decision?: string }} event
 * @returns {string}
 */
export function formatSpecGateEvent(event = {}) {
  const { runtime, sessionID, tool, filePath, decision } = event;
  return [runtime, sessionID, tool, redactPathSecrets(filePath), decision].map(sanitizeLogField).join(' | ');
}

/**
 * Append one advisory line to the bounded, rotated spec-gate warning log.
 * Used by runtime adapters and by the core's bounded trivial-skip path.
 * `detail` is expected to already be a composed, single-line payload (see
 * formatSpecGateEvent above); this still strips any stray newline so a
 * careless caller can never split one advisory into two log lines.
 */
export function appendWarningLog(stateDir, detail) {
  const safeDetail = typeof detail === 'string' ? detail.replace(/[\r\n]+/g, ' ') : String(detail ?? '');
  const line = `${new Date().toISOString()} [system-spec-gate] ${safeDetail}\n`;
  try {
    mkdirSync(stateDir, { recursive: true });
    const logPath = join(stateDir, WARN_LOG_FILENAME);
    maintainWarningLogPath(logPath, Buffer.byteLength(line));
    appendFileSync(logPath, line, 'utf8');
    return true;
  } catch (_) {
    // Fail open: swallow logging errors so the guarded mutation is untouched.
    return false;
  }
}

function ensureGateArchiveDir(stateDir) {
  const archiveDir = join(stateDir, GATE_ARCHIVE_DIR_NAME);
  try {
    mkdirSync(archiveDir, { recursive: true, mode: 0o700 });
  } catch (_) {
    return null;
  }
  return archiveDir;
}

function pruneGateArchive(stateDir) {
  const archiveDir = join(stateDir, GATE_ARCHIVE_DIR_NAME);
  let entries;
  try {
    entries = readdirSync(archiveDir, { withFileTypes: true });
  } catch (_) {
    return;
  }
  const retentionMs = positiveIntFromEnv(process.env, GATE_ARCHIVE_RETENTION_DAYS_ENV, DEFAULT_ARCHIVE_RETENTION_DAYS) * MS_PER_DAY;
  const now = Date.now();
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const filePath = join(archiveDir, entry.name);
    try {
      const fileStats = statSync(filePath);
      if (now - fileStats.mtimeMs > retentionMs) unlinkSync(filePath);
    } catch (_) {
      // Fail open on a single entry; the rest of the prune pass still runs.
    }
  }
}

function acquireSweepLock(stateDir, intervalMs, now) {
  try {
    mkdirSync(stateDir, { recursive: true });
  } catch (_) {
    return null;
  }

  const lockPath = join(stateDir, SWEEP_LOCK_DIR_NAME);
  try {
    mkdirSync(lockPath, { mode: 0o700 });
    return lockPath;
  } catch (error) {
    if (!error || error.code !== 'EEXIST') return null;
  }

  try {
    const lockStats = statSync(lockPath);
    if (now - lockStats.mtimeMs <= intervalMs) return null;
    rmdirSync(lockPath);
    mkdirSync(lockPath, { mode: 0o700 });
    return lockPath;
  } catch (_) {
    return null;
  }
}

/**
 * Archive per-session gate-state files untouched past the active-retention
 * window, then prune the archive itself. Throttled to once per sweep interval
 * via runtimeState, mirroring the deep-loop dispatch-guard's own sweep.
 */
export function sweepStaleGateStates(stateDir, runtimeState) {
  let lockPath = null;
  try {
    const intervalMs = positiveIntFromEnv(process.env, GATE_SWEEP_INTERVAL_MS_ENV, DEFAULT_SWEEP_INTERVAL_MS);
    const now = Date.now();
    if (now - (runtimeState.lastGateSweepAtMs || 0) <= intervalMs) return;
    lockPath = acquireSweepLock(stateDir, intervalMs, now);
    if (!lockPath) return;
    runtimeState.lastGateSweepAtMs = now;

    maintainWarningLogPath(join(stateDir, WARN_LOG_FILENAME));

    let entries;
    try {
      entries = readdirSync(stateDir, { withFileTypes: true });
    } catch (_) {
      return;
    }
    const archiveDir = ensureGateArchiveDir(stateDir);
    if (!archiveDir) return;

    const activeRetentionMs = positiveIntFromEnv(process.env, GATE_ACTIVE_RETENTION_DAYS_ENV, DEFAULT_ACTIVE_RETENTION_DAYS) * MS_PER_DAY;
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const sourcePath = join(stateDir, entry.name);

      if (STATE_TEMP_FILE_REGEX.test(entry.name)) {
        try {
          const fileStats = statSync(sourcePath);
          if (now - fileStats.mtimeMs > activeRetentionMs) unlinkSync(sourcePath);
        } catch (_) {
          // Fail open on a single entry; the rest of the sweep pass still runs.
        }
        continue;
      }

      if (!entry.name.endsWith('.json') || entry.name === WORKTREE_BINDING_FILENAME) continue;
      try {
        const fileStats = statSync(sourcePath);
        if (now - fileStats.mtimeMs <= activeRetentionMs) continue;
        renameSync(sourcePath, join(archiveDir, entry.name));
      } catch (_) {
        // Fail open on a single entry; the rest of the sweep pass still runs.
      }
    }

    pruneGateArchive(stateDir);
  } catch (_) {
    // Fail open: a sweep error must never affect session startup.
  } finally {
    if (lockPath) {
      try { rmdirSync(lockPath); } catch (_) { /* a lost lock must not affect startup */ }
    }
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. HELPERS -- ANSWER PARSING
// ───────────────────────────────────────────────────────────────────

// Bare "skip" / "skip it", optionally followed by a short aside that is
// clearly SEPARATED from the word itself (a dash/colon/comma/period right
// after "skip", or end of string) -- never a bare word running straight into
// a full sentence ("skip the lint errors ... fix the parser"), which is
// prose ABOUT skipping something else, not an answer to Gate 3.
const SKIP_WORD_REGEX = /^\s*skip\b(?:\s+it\b)?\s*(?:[-:,.]|$)/i;
// A standalone "D"/"d" immediately followed by punctuation or end of
// string. A bare hyphen is deliberately EXCLUDED from the immediate-adjacency
// class (only comma/period/colon/close-paren qualify there): "D-danger" is a
// compound word fused directly onto the letter with no separating
// whitespace, not the dash-separator convention ("D - clarification"), so a
// hyphen only counts as a separator when preceded by whitespace (`\s+-`).
// Never a bare letter running into ordinary prose ("D is the wrong option,
// use A instead"), which is prose ABOUT option D, not a chosen skip.
const STANDALONE_LETTER_D_REGEX = /^\s*[dD](?:[,.:)]|\s+-|$)/;
const ANSWER_LETTER_PREFIX_REGEX = /^\s*([a-dA-D])(?=[\s,.:)\-]|$)/;
// A closed set of natural lead-ins ("option B", "go with C", ...) so the
// letter still registers when the bare-token bind below needs it, without
// opening the grammar to arbitrary prose that happens to contain a letter.
// D is special-cased in answerParse() below: through this lead-in grammar it
// is the SKIP option (matching the question menu's D = Skip) unless the turn
// names a full spec-folder path, which binds instead.
const NATURAL_LEAD_IN_LETTER_REGEX = /^\s*(?:option|choice|answer|go with|use option)\s+([a-dA-D])(?=[\s,.:)\-]|$)/i;
// A skip answer must be a COMPLETE, unambiguous standalone reply. A trailing
// clause that either negates the skip itself ("do not skip", "not a skip",
// "isn't a skip") or names a DIFFERENT lettered option ("use A instead", "go
// with C") is prose ABOUT the skip grammar, not a chosen skip -- when either
// signals, answerParse() returns null (stays open, re-asks) rather than
// guess which reading was meant. D is excluded from the alternative-option
// half: naming D again is consistent with, not contradictory to, a skip.
const SKIP_NEGATION_REGEX = /\b(?:not|n't|isn't|is not|never)\b[^.;]{0,30}\bskip\b|\bskip\b[^.;]{0,30}\b(?:not|n't|isn't|is not)\b/i;
const SKIP_ALTERNATIVE_OPTION_REGEX = /\b(?:use|go with|choose|pick|option|choice|answer)\s+[a-cA-C]\b/;
const SPEC_PATH_REGEX = /(?:\.opencode\/specs|specs)\/[a-zA-Z0-9][\w./-]*/;
const BARE_FOLDER_TOKEN_REGEX = /\b\d{3}-[a-z0-9][a-z0-9-]*\b/i;
const TRAILING_PUNCTUATION_REGEX = /[.,;:)]+$/;

// Menu letters are a strict answer shape: letter + punctuation, letter + the
// whitespace-dash convention, or letter alone at end of text. A bare space
// running into more words is ordinary prose ("A pretty big problem"), not an
// answer attempt -- answerParse keeps the space case because it also accepts
// "A <slug>" bindings.
const ANSWER_LETTER_ATTEMPT_REGEX = /^\s*[a-dA-D](?=[,.:)]|\s+-|$)/;
// A letter followed by menu vocabulary ("A use an existing folder") is an
// answer echo of the question menu, not prose -- letter + whitespace is
// ambiguous, only the vocabulary distinguishes the two.
const ANSWER_LETTER_VOCAB_REGEX = /^\s*[a-dA-D]\s+(?:use|create|update|extend|skip|pick|choose|go with|existing|new|related|phase|folder|spec|option|child|path|packet)\b/i;

function hasSkipContradiction(text) {
  return SKIP_NEGATION_REGEX.test(text) || SKIP_ALTERNATIVE_OPTION_REGEX.test(text);
}

/**
 * True when a turn has the SHAPE of an answer to an open gate -- a lettered
 * choice, a natural lead-in, a skip word, or a standalone D -- even when it
 * failed to bind (letter without a folder, self-contradicting skip).
 * classifyIntent() re-surfaces the question for such turns so an incomplete
 * answer is asked again, while ordinary read-only prose stays quiet.
 *
 * @param {string} promptText
 * @returns {boolean}
 */
export function isAnswerAttempt(promptText) {
  const text = typeof promptText === 'string' ? promptText.trim() : '';
  if (!text) return false;
  return (
    ANSWER_LETTER_ATTEMPT_REGEX.test(text) ||
    ANSWER_LETTER_VOCAB_REGEX.test(text) ||
    NATURAL_LEAD_IN_LETTER_REGEX.test(text) ||
    SKIP_WORD_REGEX.test(text) ||
    STANDALONE_LETTER_D_REGEX.test(text)
  );
}

/**
 * Parse a candidate Gate-3 answer when the gate is open or the session has a
 * reusable binding eligible for rebinding. The guard is enforced HERE, not
 * merely by convention at the call site, so ordinary prompts cannot close a
 * gate unless the caller explicitly marks the session answerable.
 *
 * Returns null immediately when isOpen is falsy, and also when the text does
 * not look like an answer at all, so the caller falls through instead of
 * guessing.
 *
 * @param {string} promptText
 * @param {boolean} [isOpen=true] - true for an open gate or a rebindable state
 * @returns {null | { type: 'skip' } | { type: 'binding', path: string }}
*/
export function answerParse(promptText, isOpen = true) {
  if (!isOpen) return null;
  const text = typeof promptText === 'string' ? promptText.trim() : '';
  if (!text) return null;

  // Computed once and reused below (natural-lead-in letters are never
  // re-derived) -- a full named spec-folder path always binds, even when the
  // turn also carries a skip shape; only WITHOUT a path does D read as the
  // skip choice ("option D" / "answer D" / "D, no spec folder needed").
  const naturalLeadInMatch = NATURAL_LEAD_IN_LETTER_REGEX.exec(text);
  const naturalLeadInIsSkipLetter = naturalLeadInMatch !== null && /^[dD]$/.test(naturalLeadInMatch[1]);

  const pathMatch = SPEC_PATH_REGEX.exec(text);
  if (pathMatch) {
    return { type: 'binding', path: pathMatch[0].replace(TRAILING_PUNCTUATION_REGEX, '') };
  }

  if (SKIP_WORD_REGEX.test(text) || STANDALONE_LETTER_D_REGEX.test(text) || naturalLeadInIsSkipLetter) {
    // A COMPLETE, unambiguous standalone answer only -- reject (return null,
    // stay open) when the rest of the turn contradicts the skip itself. See
    // hasSkipContradiction() / SKIP_NEGATION_REGEX / SKIP_ALTERNATIVE_OPTION_REGEX above.
    return hasSkipContradiction(text) ? null : { type: 'skip' };
  }

  const letterMatch = ANSWER_LETTER_PREFIX_REGEX.exec(text) || naturalLeadInMatch;
  if (letterMatch) {
    const bareMatch = BARE_FOLDER_TOKEN_REGEX.exec(text);
    if (bareMatch) {
      return { type: 'binding', path: bareMatch[0].replace(TRAILING_PUNCTUATION_REGEX, '') };
    }
    // A letter was chosen but no folder was named -- not enough to bind yet;
    // stay open and re-ask rather than guessing at a target.
    return null;
  }

  return null;
}

/**
 * Extract a candidate spec-folder token directly from a TRIGGER prompt (the
 * same turn that opens the gate), with no letter/skip grammar at all --
 * distinct from answerParse, which only runs against an already-open gate's
 * answer turn. Surfacing a token here is advisory only: only
 * validateSpecFolderBinding (via acceptPriorAnswerBinding below) decides
 * whether it actually binds, so an incidental digit-dash token in ordinary
 * prose (e.g. a component named "404-not-found") can surface here and still
 * safely fall through to opening the gate when it does not resolve to a
 * real, valid, in-tree spec folder.
 *
 * @param {string} promptText
 * @returns {string|null}
 */
export function extractSpecFolderCandidate(promptText) {
  const text = typeof promptText === 'string' ? promptText.trim() : '';
  if (!text) return null;

  const pathMatch = SPEC_PATH_REGEX.exec(text);
  if (pathMatch) return pathMatch[0].replace(TRAILING_PUNCTUATION_REGEX, '');

  const bareMatch = BARE_FOLDER_TOKEN_REGEX.exec(text);
  if (bareMatch) return bareMatch[0].replace(TRAILING_PUNCTUATION_REGEX, '');

  return null;
}

// ───────────────────────────────────────────────────────────────────
// 6. LOCAL MIRRORS OF GATE-3-CLASSIFIER'S POST-TRIO CHECKS
// ───────────────────────────────────────────────────────────────────
//
// validateSpecFolderCandidate() in the shared (frozen, out-of-scope) shared
// classifier checks MANDATORY_SPEC_METADATA_FILES BEFORE it ever checks
// deprecated/superseded status or resolves a phase-parent's active child --
// so a scaffold missing the save-time trio comes back 'missing_metadata' even
// when the folder is ALSO Deprecated/Superseded, or an unresolvable
// phase-parent, and the classifier never reaches those checks to say so. The
// dist build exports only validateSpecFolderBinding/classifyPrompt --
// readSpecStatus/isDeprecatedOrSuperseded/isPhaseParent are internal to
// gate-3-classifier.ts and are never exported -- so the scaffolded-folder
// relaxation below re-runs those same two checks itself, matching the
// classifier's own logic and file layout, before ever accepting a scaffold
// on the trio's behalf.
const PHASE_CHILD_FOLDER_PATTERN = /^\d{3}-[a-z0-9-]+$/;
const SPEC_STATUS_TABLE_ROW_REGEX = /^\|\s*\*\*Status\*\*\s*\|\s*([^|]+?)\s*\|/im;
const SPEC_STATUS_FRONTMATTER_REGEX = /^status:\s*["']?([^"'\n]+?)["']?\s*$/im;
const DEPRECATED_OR_SUPERSEDED_STATUS_REGEX = /^(deprecated|superseded)$/i;
// Bounds the phase-parent-chases-phase-parent recursion below; the real
// classifier's own recursion has no adversarial-depth concern (it only ever
// runs against a fully-formed tree), but this relaxation walks scaffolds that
// may not be, so it stays defensive.
const MAX_SCAFFOLD_PHASE_PARENT_DEPTH = 5;

function scaffoldFileExists(absolutePath) {
  try {
    return statSync(absolutePath).isFile();
  } catch (_) {
    return false;
  }
}

function readScaffoldSpecStatus(specMdAbsolutePath) {
  let content;
  try {
    content = readFileSync(specMdAbsolutePath, 'utf8');
  } catch (_) {
    return null;
  }
  const tableMatch = SPEC_STATUS_TABLE_ROW_REGEX.exec(content);
  if (tableMatch?.[1]) return tableMatch[1].trim();
  const frontmatterMatch = SPEC_STATUS_FRONTMATTER_REGEX.exec(content);
  return frontmatterMatch?.[1]?.trim() ?? null;
}

function isScaffoldDeprecatedOrSuperseded(folderAbsolutePath) {
  const status = readScaffoldSpecStatus(join(folderAbsolutePath, 'spec.md'));
  return status !== null && DEPRECATED_OR_SUPERSEDED_STATUS_REGEX.test(status);
}

function isScaffoldPhaseParent(folderAbsolutePath) {
  let entries;
  try {
    entries = readdirSync(folderAbsolutePath, { withFileTypes: true });
  } catch (_) {
    return false;
  }
  return entries.some((entry) => {
    if (!entry.isDirectory() || !PHASE_CHILD_FOLDER_PATTERN.test(entry.name)) return false;
    const childPath = join(folderAbsolutePath, entry.name);
    return scaffoldFileExists(join(childPath, 'spec.md')) || scaffoldFileExists(join(childPath, 'description.json'));
  });
}

function readScaffoldLastActiveChildId(folderAbsolutePath) {
  let raw;
  try {
    raw = readFileSync(join(folderAbsolutePath, 'graph-metadata.json'), 'utf8');
  } catch (_) {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (_) {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const derived = parsed.derived && typeof parsed.derived === 'object' ? parsed.derived : null;
  const candidate = (derived && derived.last_active_child_id) ?? parsed.last_active_child_id;
  return typeof candidate === 'string' && candidate.trim().length > 0 ? candidate.trim() : null;
}

/**
 * Re-run the classifier's deprecated/superseded + phase-parent checks (see
 * the block comment above) against a scaffolded folder that only failed
 * validateSpecFolderBinding on the missing save-time metadata trio. Returns
 * the resolved absolute path a fully-run validation would accept (which, for
 * a phase-parent, is its resolved active CHILD, not the parent itself,
 * mirroring the classifier's own recursion), or null when the folder -- or,
 * recursively, its resolved phase child -- fails a check the trio-only
 * relaxation must never paper over.
 *
 * @param {string} folderAbsolutePath
 * @param {number} [depth]
 * @returns {string|null}
 */
function resolveScaffoldAcceptance(folderAbsolutePath, depth = 0) {
  if (depth > MAX_SCAFFOLD_PHASE_PARENT_DEPTH) return null;
  if (!scaffoldFileExists(join(folderAbsolutePath, 'spec.md'))) return null;
  if (isScaffoldDeprecatedOrSuperseded(folderAbsolutePath)) return null;

  if (isScaffoldPhaseParent(folderAbsolutePath)) {
    const lastActiveChildId = readScaffoldLastActiveChildId(folderAbsolutePath);
    if (!lastActiveChildId) return null; // mirrors 'phase_parent_without_active_child'
    const childPath = resolve(folderAbsolutePath, lastActiveChildId);
    if (!isPathWithin(folderAbsolutePath, childPath)) return null;
    return resolveScaffoldAcceptance(childPath, depth + 1);
  }

  return folderAbsolutePath;
}

function specsRootAbsolutes(workspaceRoot) {
  const relatives = ['specs', '.opencode/specs', '.skilled/specs'];
  const override = (process.env.SPEC_KIT_SPECS_DIR || process.env.SPECKIT_SPECS_DIR || '').trim();
  if (override) relatives.push(override);
  return relatives.map((relative) => realpathOrNearestExisting(join(workspaceRoot, relative)));
}

function isUnderSpecsRoot(absolutePath, workspaceRoot) {
  return specsRootAbsolutes(workspaceRoot).some((root) => isPathWithin(root, absolutePath));
}

function directoryExists(absolutePath) {
  try {
    return statSync(absolutePath).isDirectory();
  } catch (_) {
    return false;
  }
}

function pathExists(absolutePath) {
  try {
    return Boolean(statSync(absolutePath));
  } catch (_) {
    return false;
  }
}

/**
 * Accept the one shape a not-yet-created folder can legitimately have: the leaf
 * names a packet and its parent already exists inside a specs root, so the
 * answer names a real location rather than a typo. Without this, "create a new
 * spec folder" was unanswerable -- the classifier rejects any path that does
 * not exist yet, so the answer was refused and the question came straight
 * back. Creation itself stays the caller's job; this only binds where the
 * packet will live, and only when nothing is there already.
 */
function resolvePlannedPacketPath(candidatePath, workspaceRoot) {
  const normalized = String(candidatePath).trim().replace(/[\\/]+$/, '');
  if (!normalized.length) return null;
  const segments = normalized.split(/[\\/]/).filter((segment) => segment.length > 0 && segment !== '.');
  if (!segments.length || segments.some((segment) => segment === '..')) return null;
  const leaf = segments[segments.length - 1];
  if (!PHASE_CHILD_FOLDER_PATTERN.test(leaf)) return null;
  const parentRelative = segments.slice(0, -1).join('/');
  if (!parentRelative.length) return null;
  const parentAbsolute = realpathOrNearestExisting(join(workspaceRoot, parentRelative));
  if (!isUnderSpecsRoot(parentAbsolute, workspaceRoot)) return null;
  if (!directoryExists(parentAbsolute)) return null;
  const targetAbsolute = join(workspaceRoot, normalized);
  // An existing folder that failed validation must not be laundered back in as
  // if it were planned, and neither may a path that already exists as a file:
  // only a genuinely absent target reads as "will exist".
  if (pathExists(targetAbsolute)) return null;
  return targetAbsolute;
}

/**
 * Decide whether a prior_answer-sourced candidate path satisfies Gate 3,
 * shared by both binding call sites (an explicit answer to an already-open
 * gate, and the trigger-turn self-bind below) so the acceptance rule can
 * never drift between them.
 *
 * Accepts outright when the shared classifier validates the candidate.
 * Additionally accepts when the ONLY failing check was the save-time
 * metadata trio (description.json/graph-metadata.json do not exist yet --
 * they are produced at memory-save time, not at scaffold time) AND a
 * fully-run validation would otherwise accept the folder -- re-checked via
 * resolveScaffoldAcceptance() above (deprecated/superseded status, and the
 * phase-parent case), not merely "a spec.md file exists": that early return
 * skips the classifier's OWN downstream checks entirely, so this relaxation
 * must independently re-preserve them. validateSpecFolderCandidate has, by
 * the missing_metadata point, already confirmed the folder is in-tree,
 * exists, is not a symlink escape, and is not a repeat/cycle -- the trio (and
 * now these re-checked invariants) are the only gap. This relaxation is
 * local to the spec-gate's own binding path; the shared classifier's
 * MANDATORY_SPEC_METADATA_FILES contract is never touched, and
 * prebound/AUTONOMOUS bindings (which do not use source:'prior_answer')
 * still require the full trio via applyGate3Satisfaction.
 *
 * @param {string} candidatePath
 * @param {string} workspaceRoot
 * @returns {{ accepted: boolean, resolvedAbsolutePath: string|null }}
 */
function acceptPriorAnswerBinding(candidatePath, workspaceRoot) {
  const validation = validateSpecFolderBinding(
    { path: candidatePath, source: 'prior_answer' },
    { workspaceRoot },
  );
  if (validation.valid && validation.resolvedAbsolutePath) {
    return { accepted: true, resolvedAbsolutePath: validation.resolvedAbsolutePath };
  }

  if (validation.reason === 'missing_metadata' && typeof validation.path === 'string' && validation.path.length > 0) {
    try {
      const scaffoldedAbsolutePath = join(workspaceRoot, validation.path);
      const resolvedAbsolutePath = resolveScaffoldAcceptance(scaffoldedAbsolutePath);
      if (resolvedAbsolutePath) {
        return { accepted: true, resolvedAbsolutePath };
      }
    } catch (_) {
      // Any unexpected error re-running the local checks -- fall through to
      // reject, never let this optional check propagate to the outer classify catch.
    }
  }

  if (validation.reason === 'missing_folder') {
    const plannedPath = resolvePlannedPacketPath(candidatePath, workspaceRoot);
    if (plannedPath) return { accepted: true, resolvedAbsolutePath: plannedPath };
  }

  return { accepted: false, resolvedAbsolutePath: null };
}

function detectCandidatePacket(projectDir) {
  const startedAtMs = Date.now();
  const budgetMs = 1500;
  const workingDir = typeof projectDir === 'string' && projectDir.trim()
    ? projectDir
    : process.cwd();

  const runGit = (args) => {
    const remainingMs = budgetMs - (Date.now() - startedAtMs);
    if (remainingMs <= 0) throw new Error('Git detection budget exhausted');
    return execFileSync('git', gitCommandArgs(args), {
      cwd: workingDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: Math.min(1000, remainingMs),
    });
  };

  try {
    const refs = runGit([
      'for-each-ref',
      '--format=%(refname:short)',
      'refs/heads/main',
      'refs/remotes/origin/main',
    ]).split(/\r?\n/).filter(Boolean);
    const baseRef = refs.includes('main') ? 'main' : refs.includes('origin/main') ? 'origin/main' : null;
    const changedPaths = new Set();
    const addPaths = (output) => {
      for (const relativePath of output.split(/\r?\n/)) {
        if (relativePath) changedPaths.add(relativePath);
      }
    };

    if (baseRef) {
      const base = runGit(['merge-base', 'HEAD', baseRef]).trim();
      if (base) addPaths(runGit(['diff', '--name-only', `${base}...HEAD`]));
    }

    const status = runGit(['status', '--porcelain', '--untracked-files=all']);
    for (const line of status.split(/\r?\n/)) {
      if (line.length < 4) continue;
      for (const relativePath of line.slice(3).split(' -> ')) {
        if (relativePath) changedPaths.add(relativePath);
      }
    }

    const candidates = new Set();
    for (const relativePath of changedPaths) {
      if (Date.now() - startedAtMs >= budgetMs) return null;
      const segments = relativePath.split('/');
      if (segments.includes('..') || segments.includes('z_archive')) continue;

      const root = relativePath.startsWith('specs/')
        ? 'specs'
        : relativePath.startsWith('.opencode/specs/')
          ? '.opencode/specs'
          : null;
      if (!root) continue;

      let candidate = dirname(relativePath);
      while (candidate === root || candidate.startsWith(`${root}/`)) {
        if (Date.now() - startedAtMs >= budgetMs) return null;
        try {
          const candidateAbsolutePath = resolve(workingDir, candidate);
          if (
            // A marker symlink can point at an unrelated packet outside this project.
            lstatSync(join(candidateAbsolutePath, 'spec.md')).isFile()
            && packetAndSpecWithinSpecRoot(candidateAbsolutePath, workingDir)
          ) {
            candidates.add(candidate);
            break;
          }
        } catch (error) {
          if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') return null;
        }
        if (candidate === root) break;
        candidate = dirname(candidate);
      }
    }

    if (Date.now() - startedAtMs >= budgetMs || candidates.size !== 1) return null;
    return candidates.values().next().value;
  } catch (_) {
    return null;
  }
}

// ───────────────────────────────────────────────────────────────────
// 7. HELPERS -- PATH-CLASS EXEMPTIONS
// ───────────────────────────────────────────────────────────────────

function isPathWithin(parentAbsolute, candidateAbsolute) {
  return candidateAbsolute === parentAbsolute || candidateAbsolute.startsWith(`${parentAbsolute}/`);
}

const SPEC_ROOT_RELATIVE_PATHS = ['specs', '.opencode/specs'];

function packetAndSpecWithinSpecRoot(packetAbsolutePath, projectDir) {
  try {
    const projectRealPath = realpathOrNearestExisting(resolve(projectDir || process.cwd()));
    const packetPath = resolve(packetAbsolutePath);
    const packetRealPath = realpathOrNearestExisting(packetPath);
    const specRealPath = realpathOrNearestExisting(join(packetPath, 'spec.md'));
    // The packet folder and its spec.md marker can each escape through a
    // symlink, so both real paths must land under the same project's spec roots.
    return SPEC_ROOT_RELATIVE_PATHS.some((rootRelativePath) => {
      const rootRealPath = realpathOrNearestExisting(join(projectRealPath, rootRelativePath));
      return isPathWithin(projectRealPath, rootRealPath)
        && isPathWithin(rootRealPath, packetRealPath)
        && isPathWithin(rootRealPath, specRealPath);
    });
  } catch (_) {
    return false;
  }
}

/**
 * Canonicalize a path through real symlinks. When the path itself does not
 * exist yet (e.g. a new file about to be Written), walk up to the nearest
 * existing ancestor, realpath THAT, then re-append the not-yet-existing
 * suffix untouched -- a symlinked ancestor directory still gets resolved.
 * Always terminates at the filesystem root, which always exists, so this
 * never throws and never loops.
 *
 * Uses realpathSync.native (the OS realpath(3) syscall) rather than the
 * pure-JS realpathSync: on a case-insensitive-but-case-preserving filesystem
 * (default macOS APFS, Windows NTFS), the JS implementation returns existing
 * path segments in whatever case the CALLER supplied, while the native
 * implementation resolves them to their actual on-disk casing. Comparing a
 * case-preserved lexical path against a case-canonicalized project root would
 * let a case-variant repo path (e.g. "SRC/Login.ts" vs "src/login.ts") read
 * as outside the project root and slip through as exempt.
 */
function realpathOrNearestExisting(absolutePath) {
  let current = absolutePath;
  let suffix = '';
  for (;;) {
    try {
      const real = realpathSync.native(current);
      return suffix ? join(real, suffix) : real;
    } catch (_) {
      const parent = dirname(current);
      if (parent === current) return absolutePath; // reached root and it still failed -- give up safely
      const segment = current.slice(parent.length + 1);
      suffix = suffix ? join(segment, suffix) : segment;
      current = parent;
    }
  }
}

/**
 * Exempt path classes that must never be blocked: the spec tree itself
 * (writing it IS the Gate-3 workflow), dist output, node_modules, .git, and
 * anything outside the repo, which already covers /tmp scratch space. A repo
 * that itself lives under /tmp is gated like any other.
 */
export function isExemptTargetPath(filePath, projectDir) {
  if (typeof filePath !== 'string' || filePath.trim().length === 0) return true;

  const dir = projectDir || process.cwd();
  const resolvedProjectDir = resolve(dir).replace(/\/+$/, '');
  // Resolve away any `..` segments before classifying so a crafted or
  // relative path cannot masquerade as an exempt root (e.g. "/tmp/../real").
  const lexicalAbsolute = resolve(filePath.startsWith('/') ? filePath : join(resolvedProjectDir, filePath));

  // Canonicalize both sides through real symlinks so an in-repo symlink whose
  // real target lands outside the repo (or vice versa) cannot be
  // misclassified by a lexical-only check -- containment and every
  // exemption below is decided on the REAL path, never the lexical one.
  const projectDirReal = realpathOrNearestExisting(resolvedProjectDir);
  const absolute = realpathOrNearestExisting(lexicalAbsolute);

  if (!isPathWithin(projectDirReal, absolute)) return true;

  const relative = absolute.slice(projectDirReal.length + 1);
  if (relative === `${GATE_STATE_DIR_RELATIVE_PATH}/${WORKTREE_BINDING_FILENAME}`) return false;
  if (relative === '.opencode/specs' || relative.startsWith('.opencode/specs/')) return true;
  if (relative === 'specs' || relative.startsWith('specs/')) return true;
  const specsDirOverride = (process.env.SPEC_KIT_SPECS_DIR || process.env.SPECKIT_SPECS_DIR || '').trim();
  if (specsDirOverride) {
    const overrideReal = realpathOrNearestExisting(resolve(resolvedProjectDir, specsDirOverride));
    if (isPathWithin(overrideReal, absolute)) return true;
  }
  if (relative === '.git' || relative.startsWith('.git/')) return true;
  // Runtime state is gitignored session data, such as a relaunch handoff note
  // written near the context limit, so it is never documented work. Git keeps
  // one concern README per state dir, and that README stays gated.
  if (relative.startsWith(`${RUNTIME_STATE_RELATIVE_PATH}/`)) {
    const stateSegments = relative.slice(RUNTIME_STATE_RELATIVE_PATH.length + 1).split('/');
    if (!(stateSegments.length === 2 && stateSegments[1] === 'README.md')) return true;
  }
  if (relative.includes('/node_modules/') || relative.startsWith('node_modules/')) return true;
  if (relative === 'dist' || relative.startsWith('dist/') || relative.includes('/dist/')) return true;

  return false;
}

function splitEditTextLines(text) {
  if (text.length === 0) return [];
  const lines = text.split(/\r\n|\n|\r/);
  if (/(?:\r\n|\n|\r)$/.test(text)) lines.pop();
  return lines;
}

function measureStringPair(pair) {
  if (!pair || typeof pair !== 'object') return null;
  if (pair.replace_all === true || pair.replaceAll === true) return null;
  const oldString = typeof pair.old_string === 'string' ? pair.old_string : pair.oldString;
  const newString = typeof pair.new_string === 'string' ? pair.new_string : pair.newString;
  if (typeof oldString !== 'string' || typeof newString !== 'string') return null;
  return countChangedLines(splitEditTextLines(oldString), splitEditTextLines(newString));
}

// Above this many cells the diff table costs more than a hook should spend.
const MAX_LINE_DIFF_CELLS = 250000;

/**
 * Count removed plus added lines the way a unified diff would: lines kept in
 * order are unchanged, so reordering existing lines counts as change. An edit
 * too large to diff is reported as every line changed, which is never trivial.
 *
 * @param {string[]} oldLines
 * @param {string[]} newLines
 * @returns {number}
 */
function countChangedLines(oldLines, newLines) {
  let start = 0;
  while (start < oldLines.length && start < newLines.length && oldLines[start] === newLines[start]) start += 1;
  let oldEnd = oldLines.length;
  let newEnd = newLines.length;
  while (oldEnd > start && newEnd > start && oldLines[oldEnd - 1] === newLines[newEnd - 1]) {
    oldEnd -= 1;
    newEnd -= 1;
  }
  const oldMiddle = oldLines.slice(start, oldEnd);
  const newMiddle = newLines.slice(start, newEnd);
  if (oldMiddle.length === 0 || newMiddle.length === 0) return oldMiddle.length + newMiddle.length;
  if (oldMiddle.length * newMiddle.length > MAX_LINE_DIFF_CELLS) return oldMiddle.length + newMiddle.length;

  let previous = new Array(newMiddle.length + 1).fill(0);
  for (let i = 1; i <= oldMiddle.length; i += 1) {
    const current = new Array(newMiddle.length + 1).fill(0);
    for (let j = 1; j <= newMiddle.length; j += 1) {
      current[j] = oldMiddle[i - 1] === newMiddle[j - 1]
        ? previous[j - 1] + 1
        : Math.max(previous[j], current[j - 1]);
    }
    previous = current;
  }
  const keptLines = previous[newMiddle.length];
  return oldMiddle.length + newMiddle.length - 2 * keptLines;
}

function measurePatchText(patch) {
  const patchLines = patch.split(/\r\n|\n|\r/);
  const fileMarkers = patchLines.filter((line) => /^\*\*\* (?:Update|Add|Delete) File:\s*\S/.test(line));
  const gitHeaders = patchLines.filter((line) => /^diff --git\s+\S/.test(line));
  const files = fileMarkers.length || gitHeaders.length;
  if (files === 0) return null;

  const isApplyPatch = patchLines.some((line) => (
    line.startsWith('*** Begin Patch')
    || /^\*\*\* (?:Update|Add|Delete) File:/.test(line)
  ));
  let lines = 0;
  if (isApplyPatch) {
    for (const line of patchLines) {
      if ((line.startsWith('+') || line.startsWith('-')) && !line.startsWith('***')) lines += 1;
    }
  } else {
    // A full hunk header states how many old and new lines follow, so that
    // body is consumed by count: a removed `-- x` line reads as `--- x`, and
    // only its position inside a hunk tells it from a file header. A bare
    // `@@` or a missing header falls back to treating an adjacent
    // `---`/`+++` pair as the file header.
    let oldLeft = 0;
    let newLeft = 0;
    patchLines.forEach((line, index) => {
      if (oldLeft > 0 || newLeft > 0) {
        if (line.startsWith('-')) { oldLeft -= 1; lines += 1; return; }
        if (line.startsWith('+')) { newLeft -= 1; lines += 1; return; }
        if (line.startsWith('\\')) return;
        oldLeft -= 1;
        newLeft -= 1;
        return;
      }
      const hunk = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
      if (hunk) {
        oldLeft = hunk[1] === undefined ? 1 : Number(hunk[1]);
        newLeft = hunk[2] === undefined ? 1 : Number(hunk[2]);
        return;
      }
      if (!line.startsWith('+') && !line.startsWith('-')) return;
      const isFileHeader = (line.startsWith('--- ') && patchLines[index + 1]?.startsWith('+++ '))
        || (line.startsWith('+++ ') && patchLines[index - 1]?.startsWith('--- '));
      if (!isFileHeader) lines += 1;
    });
  }
  const newFile = patchLines.some((line) => (
    /^\*\*\* Add File:\s*\S/.test(line)
    || /^\*\*\* Delete File:\s*\S/.test(line)
    || /^\*\*\* Move to:\s*\S/.test(line)
    || /^---\s+\/dev\/null(?:\s|$)/.test(line)
    || /^\+\+\+\s+\/dev\/null(?:\s|$)/.test(line)
    || /^deleted file mode\s+\d{6}$/.test(line)
    || /^rename from\s+\S/.test(line)
    || /^rename to\s+\S/.test(line)
  ));
  return { lines, files, newFile };
}

/**
 * Measure only edit forms that expose a bounded line diff. Whole-file content
 * does not reveal how much existing content it replaces.
 *
 * @param {unknown} toolInput
 * @returns {{ lines: number, files: number, newFile: boolean }|null}
 */
export function measureEditLines(toolInput) {
  if (!toolInput || typeof toolInput !== 'object' || Array.isArray(toolInput)) return null;

  try {
    const directPairLines = measureStringPair(toolInput);
    if (directPairLines !== null) return { lines: directPairLines, files: 1, newFile: false };

    if (Array.isArray(toolInput.edits) && toolInput.edits.length > 0) {
      let totalLines = 0;
      let validEdits = true;
      for (const edit of toolInput.edits) {
        const editLines = measureStringPair(edit);
        if (editLines === null) {
          validEdits = false;
          break;
        }
        totalLines += editLines;
      }
      if (validEdits) return { lines: totalLines, files: 1, newFile: false };
    }

    for (const field of ['patch', 'input', 'command']) {
      if (typeof toolInput[field] !== 'string') continue;
      const measured = measurePatchText(toolInput[field]);
      if (measured) return measured;
    }
  } catch (_) {
    // Unknown or hostile tool-input shapes cannot qualify for a skip.
  }

  return null;
}

function existingMutationTargetPath(filePath, projectDir) {
  try {
    if (typeof filePath !== 'string' || !filePath.trim()) return null;
    const projectPath = resolve(projectDir || process.cwd());
    const absolutePath = resolve(filePath.startsWith('/') ? filePath : join(projectPath, filePath));
    if (!statSync(absolutePath).isFile()) return null;
    return realpathSync.native(absolutePath);
  } catch (_) {
    return null;
  }
}

// ───────────────────────────────────────────────────────────────────
// 8. RUNTIME-NEUTRAL ENTRYPOINTS
// ───────────────────────────────────────────────────────────────────

/**
 * Classify one user turn against the session's Gate-3 state.
 *
 * When the gate is open, an answer is parsed first: a validated binding
 * closes the gate as 'satisfied', and a recognized skip closes it as 'skipped'.
 * A valid worktree binding can satisfy a gate just before it opens. Otherwise,
 * when the turn triggers Gate-3 and the gate is not already satisfied/skipped,
 * the gate opens and the bounded question is returned. A path answer can rebind
 * a session satisfied by a worktree or detected binding. Fails open: any
 * internal error returns the current status with no side effects.
 *
 * A dispatched/child session is a complete Gate-3 no-op: it never reads or
 * writes gate state and never surfaces the question, because it has no user
 * turn to answer Gate 3 (see isChildSession).
 *
 * @param {{ prompt?: string, sessionID?: string, projectDir?: string, env?: NodeJS.ProcessEnv, classificationOptions?: { executionMode?: string, boundSpecFolder?: object|null, commandContract?: object|null } }} request
 * @returns {{ status: 'open'|'satisfied'|'skipped'|'closed', question: string|null }}
 */
export function classifyIntent(request) {
  // Normalized BEFORE the try, but only a truthiness/type check -- it never
  // dereferences a property of `request` itself, so a null/non-object
  // request cannot throw here. The environment + kill-switch read moves
  // INSIDE the try below: request.env on a bare `null` throws before
  // any try/catch could intervene, defeating the fail-open contract for the
  // very first line of the function.
  const safeRequest = request && typeof request === 'object' ? request : {};

  // Captured outside the try so the catch block can evict whatever state this
  // exact (stateDir, sessionID) pair resolved to -- see the fail-open note below.
  let stateDir;
  let sessionID;
  try {
    const environment = safeRequest.env || process.env;
    if (environment[DISABLED_ENV] === '1' || specGateConcernDisabled()) return { status: 'closed', question: null };
    // A dispatched/child session is a complete no-op: it has no user turn to
    // answer Gate 3, so it must never open the gate, persist state, or receive
    // the question. Returning before any state read keeps it stateless.
    if (isChildSession(environment)) return { status: 'closed', question: null };

    const { prompt, projectDir, classificationOptions } = safeRequest;
    sessionID = safeRequest.sessionID;
    const dir = projectDir || process.cwd();
    ({ stateDir } = resolveGuardPaths(dir));
    const state = readGateState(stateDir, sessionID);

    const boundSpecFolder = state.boundSpecFolder;
    const canRebind = state.status === 'satisfied'
      && (boundSpecFolder?.source === 'worktree_binding' || boundSpecFolder?.source === 'detected');
    let answer = answerParse(prompt, state.status === 'open' || canRebind);
    // New work can start mid-session, and the agent then asks again. Its
    // answer has to move the session, whatever bound it first, or the record
    // stays on the old packet. Only a full spec path counts here: a letter or
    // a skip word in an ordinary follow-up must never move a bound session.
    if (!answer && (state.status === 'satisfied' || state.status === 'skipped')) {
      const pathMatch = SPEC_PATH_REGEX.exec(typeof prompt === 'string' ? prompt : '');
      if (pathMatch) answer = { type: 'binding', path: pathMatch[0].replace(TRAILING_PUNCTUATION_REGEX, '') };
    }
    if (answer?.type === 'skip') {
      writeGateStateAtomic(stateDir, sessionID, { status: 'skipped', answeredAtMs: Date.now() });
      return { status: 'skipped', question: null };
    }
    if (answer?.type === 'binding') {
      const accepted = acceptPriorAnswerBinding(answer.path, dir);
      if (accepted.accepted) {
        const answeredAtMs = Date.now();
        writeGateStateAtomic(stateDir, sessionID, {
          status: 'satisfied',
          boundSpecFolder: { path: answer.path, source: 'prior_answer' },
          validatedResolvedPath: accepted.resolvedAbsolutePath,
          answeredAtMs,
        });
        writeWorktreeBindingIfLinked(
          stateDir,
          dir,
          { path: answer.path, source: 'prior_answer' },
          accepted.resolvedAbsolutePath,
          answeredAtMs,
        );
        return { status: 'satisfied', question: null };
      }
      // Invalid candidate: fall through -- stays open, re-surfaces the question below.
    }


    if (state.status === 'satisfied' || state.status === 'skipped') {
      return { status: state.status, question: null };
    }

    const classification = classifyPrompt(typeof prompt === 'string' ? prompt : '', classificationOptions);
    if (classification.triggersGate3) {
      // A prebound/command-contract context the shared classifier already
      // trusts (see ClassificationOptions/applyGate3Satisfaction) closes the
      // gate on this same turn -- no generic question needed.
      if (!classification.requiresGate3Prompt && classification.satisfiedBy) {
        writeGateStateAtomic(stateDir, sessionID, {
          status: 'satisfied',
          satisfiedBy: classification.satisfiedBy,
          writeBoundary: classification.writeBoundary,
          answeredAtMs: Date.now(),
        });
        return { status: 'satisfied', question: null };
      }

      // Trigger-turn self-binding: the SAME prompt that just opened the gate
      // may also already name a folder ("fix the login bug, use the auth
      // folder") -- validate it before falling back to asking again, rather
      // than opening the gate and denying the very next Write for a turn
      // that already answered its own question.
      const candidatePath = extractSpecFolderCandidate(prompt);
      if (candidatePath) {
        const accepted = acceptPriorAnswerBinding(candidatePath, dir);
        if (accepted.accepted) {
          const answeredAtMs = Date.now();
          writeGateStateAtomic(stateDir, sessionID, {
            status: 'satisfied',
            boundSpecFolder: { path: candidatePath, source: 'prior_answer' },
            validatedResolvedPath: accepted.resolvedAbsolutePath,
            answeredAtMs,
          });
          writeWorktreeBindingIfLinked(
            stateDir,
            dir,
            { path: candidatePath, source: 'prior_answer' },
            accepted.resolvedAbsolutePath,
            answeredAtMs,
          );
          return { status: 'satisfied', question: null };
        }

      }

      const worktreeBinding = readValidatedWorktreeBinding(stateDir, dir);
      if (worktreeBinding) {
        const answeredAtMs = Date.now();
        writeGateStateAtomic(stateDir, sessionID, {
          status: 'satisfied',
          boundSpecFolder: { path: worktreeBinding.path, source: 'worktree_binding' },
          validatedResolvedPath: worktreeBinding.validatedResolvedPath,
          announcePending: true,
          answeredAtMs,
        });
        return { status: 'satisfied', question: null };
      }

      const freshOpen = state.status !== 'open';
      if (freshOpen) {
        writeGateStateAtomic(stateDir, sessionID, { status: 'open', askedAtMs: Date.now() });
      } else if (classification.reason === 'resume_match' && gate3DeliveryMarker(state)) {
        // A resume trigger starts a new stretch of work in the same session, so
        // the question may be put once more. It is cleared here rather than at a
        // delivery site, because the next mutation is what will ask it.
        writeGateStateAtomic(stateDir, sessionID, gate3StateWithoutMarker(state));
      }
      return { status: 'open', question: GATE_3_QUESTION };
    }

    // Gate open and the turn is an answer attempt that did not bind (no
    // folder named, or a self-contradicting skip): keep asking. Every other
    // non-trigger turn keeps the gate open for enforcement but stays silent,
    // so read-only turns never re-inject the question.
    if (state.status === 'open' && isAnswerAttempt(prompt)) {
      // An answer that did not bind re-arms delivery: the operator did try to
      // answer, so the question may be put once more at the next mutation.
      if (gate3DeliveryMarker(state)) {
        writeGateStateAtomic(stateDir, sessionID, gate3StateWithoutMarker(state));
      }
      return { status: 'open', question: GATE_3_QUESTION };
    }
    return { status: state.status === 'open' ? 'open' : 'closed', question: null };
  } catch (_) {
    // Fail open on any unexpected internal error: no question, no NEW state
    // write. But a classifier/binding-validation throw can happen AFTER a
    // prior turn already persisted 'open' -- leaving that file in place would
    // let a later enforce hook read stale 'open' state and deny despite this
    // turn reporting closed. Evict (best-effort) so fail-open holds end-to-end.
    if (stateDir !== undefined) {
      try { evictGateState(stateDir, sessionID); } catch (_ignored) { /* best-effort */ }
    }
    return { status: 'closed', question: null };
  }
}

/**
 * Evaluate one Write/Edit-class mutation against the cached session gate
 * state. An open or absent state in a linked worktree may be satisfied by one
 * stored folder after the core revalidates that candidate.
 *
 * Deny is deterministic and opt-in: it fires only when the enforce env is
 * set, the session is not a dispatched/child session, the tool is Write or
 * Edit, the gate is open and unanswered, and the target is a real in-repo,
 * non-exempt file. Every other combination resolves to advise (question
 * surfaced, never blocking) or allow.
 *
 * A dispatched/child session is a complete Gate-3 no-op (see isChildSession):
 * it short-circuits to allow before any state read or telemetry, because it
 * has no user turn to answer Gate 3 and must never receive the question.
 *
 * `wouldDeny` is an additive telemetry signal, computed independent of the
 * enforce env: it answers "would this exact mutation be denied if enforce
 * were on for every session", so operators can size a future enforce flip
 * from real advise-mode traffic without needing enforce on anywhere yet.
 *
 * Delivery rule: an open gate speaks once. The first non-exempt mutation
 * returns the model-facing mutation notice as its `detail`; after a runtime
 * records that delivery, later mutations in the same session resolve to a
 * silent allow instead of repeating it, while enforcement itself is unchanged.
 * `gateOpenUndelivered` tells a dialog-capable runtime that this is the
 * mutation at which asking makes sense.
 * A measured small edit to one existing file is recorded and allowed before
 * packet detection, without changing the gate status or delivery marker.
 *
 * @param {{ tool?: string, filePath?: string, toolInput?: unknown, sessionID?: string, projectDir?: string, env?: NodeJS.ProcessEnv, runtimeKey?: string }} request
 * @returns {{ decision: 'allow'|'advise'|'deny', detail: string|null, wouldDeny: boolean, gateOpenUndelivered: boolean, autoBound?: boolean, trivialSkip?: boolean }}
 */
export function evaluateMutation(request) {
  // See classifyIntent()'s matching comment: normalization here is a
  // truthiness/type check only, never a property read of `request` itself,
  // so a null/non-object request cannot throw before the try below.
  const safeRequest = request && typeof request === 'object' ? request : {};

  try {
    const environment = safeRequest.env || process.env;
    if (environment[DISABLED_ENV] === '1' || specGateConcernDisabled()) return { decision: 'allow', detail: null, wouldDeny: false, gateOpenUndelivered: false };
    // A dispatched/child session short-circuits to a complete allow before any
    // state read or telemetry: it has no user turn to answer Gate 3, so it must
    // never be denied, advised, or recorded as a would-deny row.
    if (isChildSession(environment)) return { decision: 'allow', detail: null, wouldDeny: false, gateOpenUndelivered: false };

    const { filePath, sessionID, projectDir } = safeRequest;
    const tool = String(safeRequest.tool || '').toLowerCase();
    const dir = projectDir || process.cwd();
    const { stateDir } = resolveGuardPaths(dir);

    let state = readGateState(stateDir, sessionID);
    if (state.status === 'open' || state.status === undefined) {
      const worktreeBinding = readValidatedWorktreeBinding(stateDir, dir);
      if (worktreeBinding) {
        state = {
          status: 'satisfied',
          boundSpecFolder: { path: worktreeBinding.path, source: 'worktree_binding' },
          validatedResolvedPath: worktreeBinding.validatedResolvedPath,
          announcePending: true,
          answeredAtMs: Date.now(),
        };
        writeGateStateAtomic(stateDir, sessionID, state);
      }
    }
    if (state.status === 'satisfied') {
      if (
        state.announcePending === true
        && typeof state.boundSpecFolder?.path === 'string'
        && tool !== 'bash'
        && !isExemptTargetPath(filePath, dir)
      ) {
        writeGateStateAtomic(stateDir, sessionID, { ...state, announcePending: false });
        return {
          decision: 'advise',
          detail: boundNotice(state.boundSpecFolder.path, "this worktree's earlier answer"),
          wouldDeny: false,
          gateOpenUndelivered: false,
          autoBound: true,
        };
      }
      return { decision: 'allow', detail: null, wouldDeny: false, gateOpenUndelivered: false };
    }
    if (state.status === 'skipped') {
      return { decision: 'allow', detail: null, wouldDeny: false, gateOpenUndelivered: false };
    }
    if (state.status !== 'open') {
      // Gate was never opened this session -- nothing to enforce or advise.
      return { decision: 'allow', detail: null, wouldDeny: false, gateOpenUndelivered: false };
    }

    if (tool !== 'bash' && isExemptTargetPath(filePath, dir)) {
      return { decision: 'allow', detail: null, wouldDeny: false, gateOpenUndelivered: false };
    }

    if (tool !== 'bash') {
      const editSize = measureEditLines(safeRequest.toolInput);
      const resolvedTargetPath = existingMutationTargetPath(filePath, dir);
      const configuredLimit = environment[TRIVIAL_MAX_LINES_ENV];
      const parsedLimit = typeof configuredLimit === 'number'
        ? configuredLimit
        : typeof configuredLimit === 'string' && configuredLimit.trim()
          ? Number(configuredLimit)
          : NaN;
      const limit = Number.isInteger(parsedLimit) ? parsedLimit : 10;
      const storedFileUnset = state.trivialFile === undefined || state.trivialFile === null;
      const fileMatches = storedFileUnset || state.trivialFile === resolvedTargetPath;
      const previousLines = state.trivialFile === resolvedTargetPath
        && Number.isInteger(state.trivialLines)
        && state.trivialLines >= 0
        ? state.trivialLines
        : 0;

      if (
        limit > 0
        && editSize?.files === 1
        && editSize.newFile === false
        && editSize.lines > 0
        && resolvedTargetPath
        && fileMatches
        && previousLines + editSize.lines <= limit
      ) {
        const nextState = {
          ...state,
          trivialFile: resolvedTargetPath,
          trivialLines: previousLines + editSize.lines,
        };
        if (writeGateStateAtomic(stateDir, sessionID, nextState)) {
          const logged = appendWarningLog(stateDir, formatSpecGateEvent({
            runtime: typeof safeRequest.runtimeKey === 'string' && safeRequest.runtimeKey.trim()
              ? safeRequest.runtimeKey
              : 'core',
            sessionID,
            tool,
            filePath,
            decision: 'trivial-skip',
          }));
          if (logged) {
            return {
              decision: 'allow',
              detail: null,
              wouldDeny: false,
              gateOpenUndelivered: false,
              trivialSkip: true,
            };
          }
          writeGateStateAtomic(stateDir, sessionID, state);
        }
      }
    }

    const undelivered = !gate3DeliveryMarker(state) || gate3EmissionAlwaysOn(environment);
    if (tool !== 'bash' && undelivered) {
      const candidatePath = isLinkedWorktree(dir) ? detectCandidatePacket(dir) : null;
      let candidateSpecMtimeMs = null;
      if (candidatePath && typeof state.askedAtMs === 'number' && Number.isFinite(state.askedAtMs)) {
        try {
          candidateSpecMtimeMs = statSync(join(resolve(dir, candidatePath), 'spec.md')).mtimeMs;
        } catch (_) {
          candidateSpecMtimeMs = null;
        }
      }
      if (
        candidatePath
        && Number.isFinite(candidateSpecMtimeMs)
        && candidateSpecMtimeMs < state.askedAtMs
      ) {
        const accepted = acceptPriorAnswerBinding(candidatePath, dir);
        if (
          accepted.accepted
          && accepted.resolvedAbsolutePath
          && packetAndSpecWithinSpecRoot(resolve(dir, candidatePath), dir)
          && packetAndSpecWithinSpecRoot(accepted.resolvedAbsolutePath, dir)
        ) {
          const answeredAtMs = Date.now();
          const boundSpecFolder = { path: candidatePath, source: 'detected' };
          writeGateStateAtomic(stateDir, sessionID, {
            status: 'satisfied',
            boundSpecFolder,
            validatedResolvedPath: accepted.resolvedAbsolutePath,
            answeredAtMs,
          });
          writeWorktreeBindingIfLinked(
            stateDir,
            dir,
            boundSpecFolder,
            accepted.resolvedAbsolutePath,
            answeredAtMs,
          );
          return {
            decision: 'advise',
            detail: boundNotice(candidatePath, 'the only spec folder changed on this branch'),
            wouldDeny: false,
            gateOpenUndelivered: false,
            autoBound: true,
          };
        }
      }
    }

    const denyCapable = DENY_CAPABLE_TOOLS.has(tool);
    const wouldDeny = denyCapable;
    const enforceOn = environment[ENFORCE_ENV] === '1';
    // The persisted marker, not the status, decides whether this mutation
    // speaks: the gate stays open until it is answered, but the question is put
    // once per session, so a mutation after that delivery stays silent.
    // Only a tool the deny path covers is worth asking about: bash may mutate,
    // but the gate's contract is Write/Edit, so it never triggers a dialog.
    if (denyCapable && enforceOn) {
      return { decision: 'deny', detail: GATE_3_DENY_DETAIL, wouldDeny, gateOpenUndelivered: undelivered && denyCapable };
    }
    if (!undelivered) {
      return { decision: 'allow', detail: null, wouldDeny, gateOpenUndelivered: false };
    }
    return { decision: 'advise', detail: GATE_3_MUTATION_NOTICE, wouldDeny, gateOpenUndelivered: denyCapable };
  } catch (_) {
    // Fail open on any unexpected internal error -- never block the mutation.
    return { decision: 'allow', detail: null, wouldDeny: false, gateOpenUndelivered: false };
  }
}

// ───────────────────────────────────────────────────────────────────
// 9. ADAPTER ORCHESTRATION
// ───────────────────────────────────────────────────────────────────
// Every runtime adapter used to copy the same two sequences: classify, then
// build the delivery-observation arguments; evaluate, then append the warning
// log. The sequences are policy, not transport, so they live here once and an
// adapter keeps only what its runtime shapes: payload parsing and the envelope.

/**
 * Classify one user turn and hand back the Gate 3 question with a deferred
 * observer. The adapter writes its envelope first and calls `observe()` after,
 * so delivery is recorded only once the runtime has the text.
 *
 * @param {{prompt: string, sessionID: string|undefined, projectDir: string, env?: NodeJS.ProcessEnv, runtimeLabel: string}} request
 * @returns {{question: string|null, observe: () => void}}
 */
export function runClassifyGate(request = {}) {
  const env = request.env ?? process.env;
  const { prompt, sessionID, projectDir, runtimeLabel } = request;
  const result = classifyIntent({ prompt, sessionID, projectDir, env });
  if (!result || !result.question) return { question: null, observe: () => {} };
  const { stateDir } = resolveGuardPaths(projectDir);
  const lifecycleEpoch = currentGate3LifecycleEpoch(sessionID);
  const observeArgs = {
    question: result.question,
    sessionID,
    lifecycleEpoch,
    gateState: readGateState(stateDir, sessionID),
    env,
    emitted: true,
    runtime: runtimeLabel,
    receipt: buildGate3ObservedReceipt(lifecycleEpoch),
  };
  return { question: result.question, observe: () => observeGate3QuestionDelivery(observeArgs) };
}

/**
 * Evaluate one mutation and record the advisory or would-deny event in the
 * warning log when the decision is anything but allow. Returns the core's
 * verdict unchanged, plus an `observe()` the adapter calls once its envelope
 * is on the wire: that acknowledgement is what marks the one-time
 * mutation-time delivery, so an emission that never happened cannot silence
 * the next mutation. Returns `observe` as a no-op when nothing was delivered.
 *
 * @param {{tool: string, filePath: string|null|undefined, toolInput?: unknown, sessionID: string|undefined, projectDir: string, env?: NodeJS.ProcessEnv, runtimeKey: string}} request
 * @returns {{decision: 'allow'|'advise'|'deny', detail?: string, wouldDeny?: boolean, gateOpenUndelivered?: boolean, trivialSkip?: boolean, observe: () => void}}
 */
export function runEnforceGate(request = {}) {
  const env = request.env ?? process.env;
  const { tool, filePath, toolInput, sessionID, projectDir, runtimeKey } = request;
  const result = evaluateMutation({ tool, filePath, toolInput, sessionID, projectDir, env, runtimeKey });
  const observe = result && result.decision === 'advise' && result.detail
    ? () => {
      try {
        recordGate3NoticeDelivered({ sessionID, projectDir, env, channel: 'mutation' });
      } catch (_) {
        // A marker write that fails only means a later mutation may ask again.
      }
    }
    : () => {};
  if (result && result.decision !== 'allow') {
    const { stateDir } = resolveGuardPaths(projectDir);
    appendWarningLog(stateDir, formatSpecGateEvent({
      runtime: runtimeKey,
      sessionID,
      tool,
      filePath,
      decision: result.autoBound ? 'auto-bound' : result.wouldDeny ? 'would-deny' : 'advise',
    }));
  }
  return { ...result, observe };
}
