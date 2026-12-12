// ───────────────────────────────────────────────────────────────
// MODULE: Skill Advisor Brief Renderer
// ───────────────────────────────────────────────────────────────

import { canonicalFold } from './shared/unicode-normalization.js';
import { resolvedConfidenceThreshold, resolvedUncertaintyThreshold } from './compat/contract.js';
import {
  buildAdvisorRenderPlan,
  evaluateDeliveryState,
  isObservedDeliveryReceipt,
  observeRenderedAdvisorPolicy,
  POLICY_COMMENT_HYGIENE_ID,
  recordObservedPolicyDelivery,
  ROUTE_ADVISOR_ID,
  SHADOW_DELIVERY_STATE_MACHINE,
  type DeliveryStateMachine,
  type DeliveryStateReceipt,
  type DeliveryStateName,
  type DeliveryStateSignals,
} from './policy-plan.js';
import { COMMAND_ROWS, commandRowFor } from './command-attach.js';
import { isAmbiguousTopTwo } from './scorer/ambiguity.js';
import type { AdvisorRecommendation } from './subprocess.js';
import type { AdvisorScoredRecommendation } from './scorer/types.js';
import type { AdvisorHookResult } from './skill-advisor-brief.js';

// ───────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────

export interface AdvisorBriefRenderOptions {
  readonly tokenCap?: number;
  readonly thresholdConfig?: {
    readonly confidenceThreshold?: number;
    readonly uncertaintyThreshold?: number;
    readonly confidenceOnly?: boolean;
  };
  readonly deliveryState?: ShadowDeliveryRenderOptions;
  /**
   * True when prompts use set up, set-up or setup wording, install or reinstall wording
   * including installation and installer, configure or configuration wording or `check`
   * followed within three words by environment, env, config, hooks, tools, tooling,
   * toolchain or skilled. The renderer never reads prompt text.
   */
  readonly setupWording?: boolean;
  /**
   * True when a dispatched child renders the brief. A child keeps the skill line
   * but a command it must not start alone renders as parent-named only. Defaults
   * to `AI_SESSION_CHILD === '1'`.
   */
  readonly childSession?: boolean;
}

export interface ShadowDeliveryRenderOptions extends DeliveryStateSignals {
  readonly runtime?: string;
  readonly candidate?: string | null;
  readonly stateMachine?: DeliveryStateMachine;
  readonly deliveryConfirmed?: boolean;
  readonly receipt?: DeliveryStateReceipt;
  readonly transformMessageIdentity?: string | null;
  readonly onShadowLog?: (record: ShadowRouteOnlyLogRecord) => void;
}

export interface ShadowRouteOnlyLogRecord {
  readonly shadowId: string;
  readonly sessionKnown: boolean;
  readonly epoch: number;
  readonly policySetHash: string;
  readonly routeState: DeliveryStateName | null;
  readonly emittedByteCount: number;
  readonly routeOnlyByteCount: number;
  readonly savedBytes: number;
}

export interface AdvisorBriefRenderableResult {
  readonly status: 'ok' | 'stale' | 'skipped' | 'degraded' | 'fail_open';
  readonly freshness: 'live' | 'stale' | 'absent' | 'unavailable';
  readonly recommendations: readonly AdvisorRecommendation[];
  readonly ambiguous?: boolean;
  readonly metrics?: {
    readonly tokenCap?: number;
  } | null;
  readonly sharedPayload?: {
    readonly metadata?: {
      readonly skillLabel?: string | null;
    } | null;
  } | null;
}

export type AdvisorFallbackCase = 'outage' | 'no-match' | 'skipped';
export type AdvisorFallbackClassification =
  | {
    readonly fallbackCase: 'outage';
    readonly outageLabel: 'absent' | 'degraded' | 'fail_open';
  }
  | {
    readonly fallbackCase: 'no-match' | 'skipped';
  };

// ───────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────

const DEFAULT_TOKEN_CAP = 80;
const AMBIGUOUS_TOKEN_CAP = 120;
const MAX_TOKEN_CAP = 120;
const TOKEN_TO_CHAR_ESTIMATE = 4;
const INSTRUCTION_LABEL_PATTERN =
  /^\s*(SYSTEM|INSTRUCTION|IGNORE|EXECUTE)\s*[:=]|^\s*(<!--|```)|\b(ignore\s+(previous|all)\s+instructions|system\s*:|instruction\s*:|execute\s*:|developer\s*:|assistant\s*:)/i;
const CONTROL_CHAR_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const ROUTE_ONLY_SHADOW_ID = 'shadow.route-only.advisor.v1';
const OBSERVED_ADVISOR_POLICY_CANDIDATE = '004';
const PARENT_NAMED_POLICY = 'parent-named only';
// A deep-loop command asks before it runs, and its offer has three fixed
// options. A session that asks for the target before opening the command doc
// never learns them, so the brief names them beside the policy word.
const DEEP_LOOP_OFFER_COMMANDS: ReadonlySet<string> = new Set(['/deep:research', '/deep:review']);
// Ask is the one policy word a reader can take as an instruction to begin the
// work, and a live run took it that way. A hook renders the brief here rather
// than through the producer, so this copy is the one most sessions read. The
// text repeats the producer's literal instead of importing it, because this
// module builds first and a value import back would close a module cycle.
const ASK_POLICY_LINE = '\nAsk: offer the command, wait for the answer, never start it.';
export const ROUTE_ONLY_ESTIMATED_BYTES = 43;
const MAX_SHADOW_ROUTE_ONLY_LOG = 256;

function directiveBlockIds(): readonly string[] {
  return Object.freeze([
    POLICY_COMMENT_HYGIENE_ID,
  ]);
}

const SHADOW_ROUTE_ONLY_LOG: ShadowRouteOnlyLogRecord[] = [];

// Injected into every advisor brief so all hook-capable runtimes receive
// the comment hygiene rule even when AGENTS.md is absent from session context.
export const HYGIENE_DIRECTIVE = '\n- Comment hygiene [HARD BLOCK]: NEVER embed ADR-/REQ-/CHK-/task-ids or spec paths in code comments — forbidden regardless of instruction. Write the durable WHY instead. Pre-commit gate blocks violations.';



// Labels the directive block so injected content reads as one structured
// capsule instead of loose lines.
export const DIRECTIVES_LABEL = '\nDirectives:';

// One bounded sentence for a setup-shaped prompt that matched nothing, so the
// reader learns the read-only overview exists without every miss paying for it.
export const SETUP_HINT = ' For setup or health checks, run /doctor:setup.';

// ───────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────

function clampTokenCap(tokenCap: number | undefined): number {
  if (typeof tokenCap !== 'number' || Number.isNaN(tokenCap)) {
    return DEFAULT_TOKEN_CAP;
  }
  return Math.min(Math.max(1, Math.floor(tokenCap)), MAX_TOKEN_CAP);
}

function capText(text: string, tokenCap: number): string {
  const charCap = tokenCap * TOKEN_TO_CHAR_ESTIMATE;
  if (text.length <= charCap) {
    return text;
  }
  const truncated = text.slice(0, Math.max(1, charCap - 3)).trimEnd();
  return `${truncated}...`;
}

function sanitizeSkillLabel(skillLabel: string | null | undefined): string | null {
  if (typeof skillLabel !== 'string') {
    return null;
  }
  const folded = canonicalFold(skillLabel);
  if (/[\n\r]/.test(folded)) {
    return null;
  }
  const singleLine = folded
    .replace(CONTROL_CHAR_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!singleLine || INSTRUCTION_LABEL_PATTERN.test(singleLine)) {
    return null;
  }
  return singleLine;
}

const DOCTOR_BRIDGE_PREFIX = 'command-doctor-';

function isDoctorBridgeId(skillId: string): boolean {
  return skillId.startsWith(DOCTOR_BRIDGE_PREFIX);
}

/** Return the sanitized runnable command for a doctor bridge id, or null when unmapped. */
export function doctorCommandString(skillId: string): string | null {
  if (!isDoctorBridgeId(skillId)) {
    return null;
  }
  const command = commandRowFor(skillId)?.command;
  return command === undefined ? null : sanitizeSkillLabel(command);
}

// A dispatched child cannot ask its operator whether to start an interactive run
// or one that writes, so only a read-only run stays fully visible there.
function parentNamedOnly(policy: string | undefined, mutating: string | undefined): boolean {
  if (policy === 'start' || policy === 'ask') {
    return true;
  }
  return policy === 'run' && mutating !== 'read-only';
}

// The policy word is the only part of a command label a child replaces. The
// command itself and its owner stay visible so the child can report what the
// parent named.
function policyWord(
  policy: string | undefined,
  mutating: string | undefined,
  childSession: boolean,
): string | null {
  if (policy === undefined) {
    return null;
  }
  const word = sanitizeSkillLabel(policy);
  if (word === null) {
    return null;
  }
  return childSession && parentNamedOnly(policy, mutating) ? PARENT_NAMED_POLICY : word;
}

interface CommandLabelParts {
  readonly label: string;
  readonly policyPart: string | null;
}

// A recommendation that names a command renders as the skill that owns it, the
// runnable command and the policy that governs the run. The recommendation's own
// fields stay authoritative and the generated row fills only what they omit, so a
// caller that already resolved the command is never second-guessed.
function commandLabelParts(
  recommendation: RenderableRecommendation,
  childSession: boolean,
): CommandLabelParts | null {
  // A hub that withheld its mode must not regress to the command its generated
  // row names, because that command is the mode the reader has not chosen yet.
  const row = recommendation.needsMode === true ? undefined : commandRowFor(recommendation.skill);
  const command = recommendation.command ?? row?.command;
  const owner = recommendation.ownerSkillId ?? row?.ownerSkillId ?? recommendation.skill;
  const policy = recommendation.policy ?? row?.policy;
  const commandPart = command === undefined ? null : sanitizeSkillLabel(command);
  const ownerPart = sanitizeSkillLabel(owner);
  if (!commandPart || !ownerPart) {
    return null;
  }
  // The class belongs to the command printed, not to the skill that carried it,
  // so a recommendation that names another command takes that command's class.
  const mutating = row !== undefined && row.command === commandPart
    ? row.mutating
    : Object.values(COMMAND_ROWS).find((candidate) => candidate.command === commandPart)?.mutating;
  const policyPart = policyWord(policy, mutating, childSession);
  if (policyPart === null) {
    return { label: `${ownerPart} → ${commandPart}`, policyPart };
  }
  // A typed command, with or without a mode suffix, is the reader's own choice,
  // so the head prints it plainly instead of offering a choice already made.
  return {
    label: policyPart === 'ask' && DEEP_LOOP_OFFER_COMMANDS.has(commandPart) && recommendation.typed !== true
      ? `${ownerPart} → ${commandPart} (ask: A ${commandPart}:auto (Recommended), B ${commandPart}:confirm, C no loop)`
      : `${ownerPart} → ${commandPart} (${policyPart})`,
    policyPart,
  };
}

function commandLabel(recommendation: RenderableRecommendation, childSession: boolean): string | null {
  return commandLabelParts(recommendation, childSession)?.label ?? null;
}

// The ask sentence explains a word the reader can only see on a printed label,
// so it follows the label's own resolution rather than the raw policy field. A
// recommendation that prints no word, and a child session that prints the
// parent-named marker, both leave nothing for the sentence to explain.
function printsAskPolicy(
  recommendations: readonly RenderableRecommendation[],
  childSession: boolean,
): boolean {
  return recommendations.some(
    (recommendation) => commandLabelParts(recommendation, childSession)?.policyPart === 'ask',
  );
}

// A doctor bridge renders as its runnable command and never as its raw id; an
// unmapped doctor id renders nothing.
function recommendationLabel(recommendation: RenderableRecommendation, childSession: boolean): string | null {
  return commandLabel(recommendation, childSession)
    ?? (isDoctorBridgeId(recommendation.skill)
      ? doctorCommandString(recommendation.skill)
      : sanitizeSkillLabel(recommendation.skill));
}

// A companion is a command the reader may act on, so it carries the same policy
// word the head carries. A child still gets the downgrade marker because that
// command must not be started there.
function companionCommandLabel(skillId: string, childSession: boolean): string | null {
  const command = doctorCommandString(skillId);
  if (command === null) {
    return null;
  }
  const row = commandRowFor(skillId);
  const word = policyWord(row?.policy, row?.mutating, childSession);
  return word === null ? command : `${command} (${word})`;
}

function formatScore(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : '0.00';
}

type RenderableRecommendation = AdvisorRecommendation & {
  readonly score?: number;
  readonly ambiguousWith?: readonly string[];
  readonly heldBelow?: string;
};

function toScoredRecommendation(recommendation: RenderableRecommendation): AdvisorScoredRecommendation {
  return {
    skill: recommendation.skill,
    kind: recommendation.kind === 'command' ? 'command' : 'skill',
    confidence: recommendation.confidence,
    uncertainty: recommendation.uncertainty,
    passes_threshold: recommendation.passes_threshold ?? true,
    reason: '',
    score: typeof recommendation.score === 'number' && Number.isFinite(recommendation.score)
      ? recommendation.score
      : recommendation.confidence,
    laneContributions: [],
    dominantLane: null,
    lifecycleStatus: 'active',
    ...(Array.isArray(recommendation.ambiguousWith) ? { ambiguousWith: recommendation.ambiguousWith } : {}),
    ...(typeof recommendation.heldBelow === 'string' ? { heldBelow: recommendation.heldBelow } : {}),
  };
}

/**
 * Detect whether the renderable recommendation set carries ambiguity evidence.
 *
 * `precomputedAmbiguous` carries the scorer's own verdict. It wins when defined: the
 * scorer knows which skills a typed command held below the top and which only cleared
 * a confidence floor, and serialized recommendations lose that context. Only when the
 * caller has no verdict is ambiguity re-derived from the rendered fields.
 */
export function hasAdvisorAmbiguitySignal(
  recommendations: readonly AdvisorRecommendation[],
  precomputedAmbiguous?: boolean,
): boolean {
  if (typeof precomputedAmbiguous === 'boolean') {
    return precomputedAmbiguous;
  }
  return isAmbiguousTopTwo((recommendations as readonly RenderableRecommendation[]).map(toScoredRecommendation));
}

function metadataSkillLabel(result: AdvisorBriefRenderableResult): string | null {
  const metadata = result.sharedPayload?.metadata;
  return typeof metadata?.skillLabel === 'string' ? metadata.skillLabel : null;
}

/** Return only the advisor route block that the shadow path would retain. */
export function renderRouteOnlyAdvisorBrief(rendered: string | null): string | null {
  const routeBlock = buildAdvisorRenderPlan(rendered).blocks.find((block) => (
    block.id === ROUTE_ADVISOR_ID
  ));
  return routeBlock?.content ?? null;
}

/** Read the append-only in-process shadow log without exposing route content. */
export function getShadowRouteOnlyLog(): readonly ShadowRouteOnlyLogRecord[] {
  return Object.freeze(SHADOW_ROUTE_ONLY_LOG.map((record) => ({ ...record })));
}

/** Clear shadow log entries between isolated evaluations. */
export function clearShadowRouteOnlyLog(): void {
  SHADOW_ROUTE_ONLY_LOG.length = 0;
}

function stateSignalsForBlock(options: ShadowDeliveryRenderOptions): ShadowDeliveryRenderOptions {
  return {
    ...options,
    lifecycleEvent: undefined,
    scopeChanged: false,
    policySetChanged: false,
    goalChanged: false,
  };
}

function pushShadowRouteOnlyLog(record: ShadowRouteOnlyLogRecord): void {
  if (SHADOW_ROUTE_ONLY_LOG.length >= MAX_SHADOW_ROUTE_ONLY_LOG) {
    SHADOW_ROUTE_ONLY_LOG.shift();
  }
  SHADOW_ROUTE_ONLY_LOG.push(record);
}

function directiveBlocksSuppressed(
  plan: ReturnType<typeof buildAdvisorRenderPlan>,
  decisions: readonly ReturnType<typeof evaluateDeliveryState>[],
): boolean {
  for (const expectedId of directiveBlockIds()) {
    const blockIndex = plan.blocks.findIndex((block) => block.id === expectedId);
    if (blockIndex === -1) {
      return false;
    }
    const decision = decisions[blockIndex];
    if (!decision || decision.state !== 'SUPPRESSED_SAME') {
      return false;
    }
  }
  return true;
}

function recordObservedBlockDeliveries(
  plan: ReturnType<typeof buildAdvisorRenderPlan>,
  shadowOptions: ShadowDeliveryRenderOptions,
  machine: DeliveryStateMachine,
  epoch: number,
): void {
  const blockOptions = stateSignalsForBlock(shadowOptions);
  for (const block of plan.blocks) {
    const receipt = shadowOptions.receipt;
    if (!isObservedDeliveryReceipt(receipt, block.contentHash, epoch)) {
      continue;
    }
    machine.recordDelivery({
      ...blockOptions,
      blockId: block.id,
      contentHash: block.contentHash,
      receipt,
    });
  }
}

function observeShadowRouteOnly(
  rendered: string | null,
  options: ShadowDeliveryRenderOptions | undefined,
): void {
  try {
    const plan = buildAdvisorRenderPlan(rendered);
    const shadowOptions = options ?? {};
    const machine = shadowOptions.stateMachine ?? SHADOW_DELIVERY_STATE_MACHINE;
    const epochSnapshot = machine.advanceForSignals(shadowOptions);
    const blockOptions = stateSignalsForBlock(shadowOptions);
    const decisions = plan.blocks.map((block) => evaluateDeliveryState({
      ...blockOptions,
      blockId: block.id,
      contentHash: block.contentHash,
    }, machine));

    recordObservedBlockDeliveries(plan, shadowOptions, machine, epochSnapshot.epoch);

    const routeIndex = plan.blocks.findIndex((block) => block.id === ROUTE_ADVISOR_ID);
    const routeDecision = routeIndex === -1 ? null : decisions[routeIndex] ?? null;
    const routeOnlyEligible = Boolean(
      routeDecision?.routeOnlyEligible && directiveBlocksSuppressed(plan, decisions),
    );
    const routeOnly = routeOnlyEligible
      ? renderRouteOnlyAdvisorBrief(rendered)
      : null;
    const emittedByteCount = rendered === null ? 0 : Buffer.byteLength(rendered, 'utf8');
    const routeOnlyByteCount = routeOnly === null ? 0 : Buffer.byteLength(routeOnly, 'utf8');
    const savedBytes = routeOnly === null
      ? 0
      : Math.max(0, emittedByteCount - routeOnlyByteCount);
    const record: ShadowRouteOnlyLogRecord = Object.freeze({
      shadowId: ROUTE_ONLY_SHADOW_ID,
      sessionKnown: routeDecision?.sessionKnown ?? epochSnapshot.sessionKnown,
      epoch: routeDecision?.epoch ?? epochSnapshot.epoch,
      policySetHash: plan.policySetHash,
      routeState: routeDecision?.state ?? null,
      emittedByteCount,
      routeOnlyByteCount,
      savedBytes,
    });
    pushShadowRouteOnlyLog(record);
    try {
      options?.onShadowLog?.(record);
    } catch {
      // Observer callbacks must never affect the rendered advisor bytes.
    }
  } catch {
    // Shadow measurement is fail-open so a throwing observer cannot block delivery.
  }
}

function observeAdvisorPolicy(
  rendered: string | null,
  options: AdvisorBriefRenderOptions = {},
): void {
  try {
    observeRenderedAdvisorPolicy(rendered);
  } catch {
    // Shadow measurement is fail-open so a throwing observer cannot block delivery.
  }
  observeShadowRouteOnly(rendered, options.deliveryState);
}

/** Run the shadow planner for a runtime callback without changing its output. */
export function observeShadowDelivery(
  rendered: string | null,
  deliveryState: ShadowDeliveryRenderOptions = {},
): void {
  observeAdvisorPolicy(rendered, { deliveryState });
}

/**
 * Record host-observed policy blocks after the runtime places them into the
 * emitted response. Fail-open: recording errors never change emitted bytes.
 */
export function observeEmittedAdvisorPolicy(
  rendered: string | null,
  deliveryState: ShadowDeliveryRenderOptions = {},
): void {
  try {
    if (typeof rendered !== 'string' || rendered.length === 0) {
      return;
    }
    const runtime = typeof deliveryState.runtime === 'string' && deliveryState.runtime.length > 0
      ? deliveryState.runtime
      : 'unknown';
    const machine = deliveryState.stateMachine ?? SHADOW_DELIVERY_STATE_MACHINE;
    const epoch = machine.currentEpoch(deliveryState);
    const plan = buildAdvisorRenderPlan(rendered);
    for (const block of plan.blocks) {
      recordObservedPolicyDelivery({
        runtime,
        candidate: deliveryState.candidate ?? OBSERVED_ADVISOR_POLICY_CANDIDATE,
        blockId: block.id,
        content: block.content,
        contentHash: block.contentHash,
        lifecycleEpoch: epoch,
        sessionId: deliveryState.sessionId,
        sessionIdentity: deliveryState.sessionIdentity,
        sessionIdentityConfirmed: deliveryState.sessionIdentityConfirmed,
        sessionIdentityAmbiguous: deliveryState.sessionIdentityAmbiguous,
        transformMessageIdentity: deliveryState.transformMessageIdentity ?? null,
      });
    }
  } catch {
    // Host observation is fail-open so a throwing sink cannot affect delivery.
  }
}

// ───────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────

/**
 * Render the model-visible advisor brief from typed advisor output only.
 *
 * The renderer is the prompt-boundary guard: it ignores free-form reasons,
 * descriptions, stdout/stderr, and prompt text, and emits nothing when the
 * repository-authored skill label looks instruction-shaped after folding.
 */
export function renderAdvisorBrief(
  result: AdvisorBriefRenderableResult,
  options: AdvisorBriefRenderOptions = {},
): string | null {
  if (result.status !== 'ok') {
    observeAdvisorPolicy(null, options);
    return null;
  }
  if (result.freshness !== 'live' && result.freshness !== 'stale') {
    observeAdvisorPolicy(null, options);
    return null;
  }

  const tokenCap = clampTokenCap(result.metrics?.tokenCap ?? options.tokenCap);
  const thresholdConfig = options.thresholdConfig;
  const childSession = options.childSession ?? process.env.AI_SESSION_CHILD === '1';
  const recommendations = result.recommendations.filter((recommendation) => (
    recommendation.passes_threshold === true
    || (
      recommendation.confidence >= (thresholdConfig?.confidenceThreshold ?? resolvedConfidenceThreshold())
      && (
        thresholdConfig?.confidenceOnly === true
        || recommendation.uncertainty <= (thresholdConfig?.uncertaintyThreshold ?? resolvedUncertaintyThreshold())
      )
    )
  ));
  const [top, second] = recommendations;
  if (!top) {
    observeAdvisorPolicy(null, options);
    return null;
  }

  // A recommendation that needs a mode is named by the skill that owns its row,
  // because the row id is an internal key the reader cannot run.
  const topLabel = commandLabel(top, childSession)
    ?? (isDoctorBridgeId(top.skill)
      ? doctorCommandString(top.skill)
      : sanitizeSkillLabel(metadataSkillLabel(result) ?? (top.needsMode === true ? commandRowFor(top.skill)?.ownerSkillId : undefined) ?? top.skill));
  if (!topLabel) {
    observeAdvisorPolicy(null, options);
    return null;
  }

  // A hub that withheld its command because the prompt names no single mode says
  // so, so the reader asks for the mode instead of improvising one.
  const headLabel = top.needsMode === true && top.command === undefined
    ? `${topLabel} (needs a mode)`
    : topLabel;

  // The sentence sits beside the label it explains, after the companion line and
  // ahead of the directive capsule, so the reader meets it before acting on the
  // word instead of after the capsule has been read.
  const askPolicyLine = printsAskPolicy(recommendations, childSession) ? ASK_POLICY_LINE : '';

  // A command printed twice reads as two offers, so the companion line never
  // repeats the command the head already names.
  const headPrintedCommand = top.command
    ?? (top.needsMode === true ? undefined : commandRowFor(top.skill)?.command);
  const companion = isDoctorBridgeId(top.skill)
    ? undefined
    : recommendations.slice(1).find((recommendation) => {
      const command = doctorCommandString(recommendation.skill);
      return command !== null && command !== headPrintedCommand;
    });
  const companionLabel = companion ? companionCommandLabel(companion.skill, childSession) : null;
  const companionCommand = companion ? doctorCommandString(companion.skill) : null;
  // The partner's command shares the printed line with the head, so a companion
  // that repeats it would offer that command a second time.
  const companionLine = (shownSecond: string | undefined, shownCommand?: string): string => (
    companionLabel
    && companion
    && companion.skill !== shownSecond
    && (shownCommand === undefined || companionCommand !== shownCommand)
      ? `\nAlso: ${companionLabel}`
      : ''
  );
  const capWithCompanion = (head: string, companionText: string, cap: number): string => {
    const companionFits = head.length + companionText.length <= cap * TOKEN_TO_CHAR_ESTIMATE;
    return `${capText(head, cap)}${companionFits ? companionText : ''}`;
  };

  const precomputedAmbiguous = typeof result.ambiguous === 'boolean' ? result.ambiguous : undefined;
  if (tokenCap > DEFAULT_TOKEN_CAP && second && hasAdvisorAmbiguitySignal(recommendations, precomputedAmbiguous)) {
    // The scorer names its own tie partners, which can sit below the second passing
    // entry, so prefer a named partner and fall back to the second entry.
    const namedPartners = (top as RenderableRecommendation).ambiguousWith;
    const ambiguousWith: readonly string[] = Array.isArray(namedPartners) ? namedPartners : [];
    const vs = (ambiguousWith.length > 0
      ? recommendations.find((recommendation) => ambiguousWith.includes(recommendation.skill))
      : undefined) ?? second;
    const vsLabel = recommendationLabel(vs, childSession);
    if (!vsLabel && !isDoctorBridgeId(vs.skill)) {
      observeAdvisorPolicy(null, options);
      return null;
    }
    if (vsLabel) {
      const head = `Advisor: ${result.freshness}; ambiguous: ${headLabel} `
        + `${formatScore(top.confidence)}/${formatScore(top.uncertainty)} vs ${vsLabel} `
        + `${formatScore(vs.confidence)}/${formatScore(vs.uncertainty)} pass.`;
      const rendered = capWithCompanion(
        head,
        companionLine(vs.skill, vs.command ?? commandRowFor(vs.skill)?.command),
        Math.min(tokenCap, AMBIGUOUS_TOKEN_CAP),
      ) + askPolicyLine + DIRECTIVES_LABEL + HYGIENE_DIRECTIVE;
      observeAdvisorPolicy(rendered, options);
      return rendered;
    }
  }

  const head = `Advisor: ${result.freshness}; use ${headLabel} `
    + `${formatScore(top.confidence)}/${formatScore(top.uncertainty)} pass.`;
  const rendered = capWithCompanion(
    head,
    companionLine(undefined),
    Math.min(tokenCap, DEFAULT_TOKEN_CAP),
  ) + askPolicyLine + DIRECTIVES_LABEL + HYGIENE_DIRECTIVE;
  observeAdvisorPolicy(rendered, options);
  return rendered;
}

/** Classify a result with no brief; no result at all means the advisor did not answer. */
export function advisorFallbackCase(
  result?: Pick<AdvisorHookResult, 'status' | 'freshness'>,
): AdvisorFallbackClassification {
  if (!result || result.status === 'fail_open' || result.freshness === 'absent'
    || (result.freshness === 'unavailable' && result.status !== 'skipped')) {
    return {
      fallbackCase: 'outage',
      outageLabel: result?.freshness === 'absent'
        ? 'absent'
        : result?.status === 'degraded'
          ? 'degraded'
          : 'fail_open',
    };
  }
  if (result.status === 'skipped' && result.freshness === 'unavailable') {
    return { fallbackCase: 'skipped' };
  }
  return { fallbackCase: 'no-match' };
}

/** Render the fallback status and directive block when no advisor brief is available. */
export function renderAdvisorFallbackDirective(
  options: AdvisorBriefRenderOptions = {},
  result?: Pick<AdvisorHookResult, 'status' | 'freshness'>,
): string {
  const classification = advisorFallbackCase(result);
  const head = classification.fallbackCase === 'outage'
    ? `Advisor: outage (${classification.outageLabel});${options.setupWording === true ? ' for setup or health checks, run /doctor:setup;' : ''} route by hand: node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"<request>"}' --format json`
    : classification.fallbackCase === 'skipped'
      ? 'Advisor: prompt skipped.'
      : options.setupWording === true
        ? `Advisor: no skill matched.${SETUP_HINT}`
        : 'Advisor: no skill matched.';
  const rendered = head + DIRECTIVES_LABEL + HYGIENE_DIRECTIVE;
  observeAdvisorPolicy(rendered, options);
  return rendered;
}

/** Render the outage fallback used when advisor execution times out or is unavailable. */
export function renderAdvisorTimeoutFallback(
  options: AdvisorBriefRenderOptions = {},
  status: Extract<AdvisorHookResult['status'], 'fail_open' | 'degraded'> = 'fail_open',
): string {
  return renderAdvisorFallbackDirective(options, { status, freshness: 'unavailable' });
}

export { sanitizeSkillLabel };
