// ───────────────────────────────────────────────────────────────
// MODULE: Skill Advisor Brief Producer
// ───────────────────────────────────────────────────────────────

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────
import { performance } from 'node:perf_hooks';
import {
  createSharedPayloadEnvelope,
  type AdvisorEnvelopeFreshness,
  type AdvisorEnvelopeStatus,
  type SharedPayloadEnvelope,
  type SharedPayloadSection,
  type SharedPayloadSourceRef,
  type SharedPayloadTrustState,
} from './shared/shared-payload.js';
import {
  getAdvisorFreshness,
  type AdvisorFreshnessResult,
} from './freshness.js';
import {
  advisorPromptCache,
  type AdvisorPromptCache,
  type AdvisorThresholds,
} from './prompt-cache.js';
import { onCacheInvalidation } from './freshness/cache-invalidation.js';
import { SKILL_ADVISOR_COMPAT_CONTRACT, resolvedConfidenceThreshold, resolvedUncertaintyThreshold } from './compat/contract.js';
import { shouldFireAdvisor, stripLeadingPastedReply } from './prompt-policy.js';
import {
  runAdvisorSubprocess,
  type AdvisorRecommendation,
  type AdvisorSubprocessErrorCode,
} from './subprocess.js';
import {
  classifyAdvisorException,
  classifyAdvisorFailure,
  type AdvisorErrorClass,
} from './error-diagnostics.js';
import {
  DIRECTIVES_LABEL,
  hasAdvisorAmbiguitySignal,
  renderAdvisorBrief,
  type AdvisorBriefRenderableResult,
} from './render.js';
import { commandRowFor, trackedCommandForOwner } from './command-attach.js';

// Wire prompt-cache invalidation to graph generation bumps.
// Module-init scope: registers exactly once per host process at first import.
onCacheInvalidation(() => {
  advisorPromptCache.clear();
});

// AdvisorRuntime now derives from the canonical tuple in
// advisor-runtime-values.ts. The local re-export keeps every existing
// consumer importing from this module path unchanged; the local import
// keeps the type usable inside this file's own interfaces.
import {
  ADVISOR_RUNTIME_VALUES,
  isAdvisorRuntime,
  type AdvisorRuntime,
} from './advisor-runtime-values.js';
import { ADVISOR_PROMPT_MAX_CHARS } from '../schemas/advisor-tool-schemas.js';
export {
  ADVISOR_RUNTIME_VALUES,
  isAdvisorRuntime,
  type AdvisorRuntime,
};

// ───────────────────────────────────────────────────────────────────
// 2. TYPE DEFINITIONS
// ───────────────────────────────────────────────────────────────────
export type AdvisorHookStatus = AdvisorEnvelopeStatus;
export type AdvisorHookFreshness = AdvisorEnvelopeFreshness;

export interface SkillAdvisorBriefOptions {
  readonly workspaceRoot: string;
  readonly runtime: AdvisorRuntime;
  readonly maxTokens?: number;
  readonly thresholdConfig?: AdvisorThresholds;
  readonly subprocessTimeoutMs?: number;
}

export interface AdvisorHookDiagnostics {
  readonly reason?: string;
  readonly errorCode?: AdvisorSubprocessErrorCode | 'UNCAUGHT_EXCEPTION' | 'ADVISOR_FRESHNESS_UNAVAILABLE';
  readonly errorClass?: AdvisorErrorClass;
  readonly errorMessage?: string;
  readonly policyReason?: string;
  readonly metalinguisticMention?: readonly string[];
  readonly skillNameSuppressions?: readonly string[];
  readonly staleReason?: string;
}

export interface AdvisorHookMetrics {
  readonly durationMs: number;
  readonly cacheHit: boolean;
  readonly subprocessInvoked: boolean;
  readonly retriesAttempted: number;
  readonly recommendationCount: number;
  readonly tokenCap: number;
  // True when the CLI's local scorer produced the answer rather than the daemon, which freshness alone cannot tell apart.
  readonly degraded?: boolean;
}

export interface AdvisorHookResult {
  readonly status: AdvisorHookStatus;
  readonly freshness: AdvisorHookFreshness;
  readonly brief: string | null;
  readonly recommendations: AdvisorRecommendation[];
  readonly diagnostics: AdvisorHookDiagnostics | null;
  readonly metrics: AdvisorHookMetrics;
  readonly generatedAt: string;
  readonly sharedPayload: SharedPayloadEnvelope | null;
}

interface CachedAdvisorHookResult extends AdvisorHookResult {
  readonly status: 'ok';
  readonly brief: string;
}

// ───────────────────────────────────────────────────────────────────
// 3. CONSTANTS
// ───────────────────────────────────────────────────────────────────
const DEFAULT_TOKEN_CAP = 80;
const HARD_TOKEN_CAP = 120;
export const DEFAULT_ADVISOR_CONFIDENCE_THRESHOLD = resolvedConfidenceThreshold();
export const DEFAULT_ADVISOR_UNCERTAINTY_THRESHOLD = resolvedUncertaintyThreshold();
const DEFAULT_METRICS: AdvisorHookMetrics = {
  durationMs: 0,
  cacheHit: false,
  subprocessInvoked: false,
  retriesAttempted: 0,
  recommendationCount: 0,
  tokenCap: DEFAULT_TOKEN_CAP,
};
// Ask is the one policy word a reader can take as an instruction to begin the
// work, so a brief that offers such a command says what the word asks for. It is
// short on purpose: an ask label is the longest label the renderer prints, and
// the sentence shares that label's head budget.
const ASK_POLICY_LINE = '\nAsk: offer the command, wait for the answer, never start it.';

// ───────────────────────────────────────────────────────────────────
// 4. HELPERS
// ───────────────────────────────────────────────────────────────────
export interface ResolvedAdvisorThresholdConfig {
  readonly confidenceThreshold: number;
  readonly uncertaintyThreshold: number;
  readonly confidenceOnly: boolean;
  readonly showRejections: boolean;
  readonly includeAttribution: boolean;
  readonly includeAbstainReasons: boolean;
}

function clampTokenCap(maxTokens: number | undefined, ambiguous: boolean): number {
  const requested = maxTokens ?? (ambiguous ? HARD_TOKEN_CAP : DEFAULT_TOKEN_CAP);
  return Math.min(Math.max(1, Math.floor(requested)), HARD_TOKEN_CAP);
}

export function resolveAdvisorThresholdConfig(
  thresholdConfig: AdvisorThresholds | undefined,
): ResolvedAdvisorThresholdConfig {
  return {
    confidenceThreshold: thresholdConfig?.confidenceThreshold ?? DEFAULT_ADVISOR_CONFIDENCE_THRESHOLD,
    uncertaintyThreshold: thresholdConfig?.uncertaintyThreshold ?? DEFAULT_ADVISOR_UNCERTAINTY_THRESHOLD,
    confidenceOnly: thresholdConfig?.confidenceOnly ?? false,
    showRejections: thresholdConfig?.showRejections ?? false,
    includeAttribution: thresholdConfig?.includeAttribution ?? false,
    includeAbstainReasons: thresholdConfig?.includeAbstainReasons ?? false,
  };
}

export function passingRecommendations(
  recommendations: readonly AdvisorRecommendation[],
  thresholdConfig: AdvisorThresholds | undefined,
): AdvisorRecommendation[] {
  const resolvedThresholds = resolveAdvisorThresholdConfig(thresholdConfig);
  return recommendations.filter((recommendation) => {
    if (recommendation.passes_threshold === true) {
      return true;
    }
    if (resolvedThresholds.confidenceOnly) {
      return recommendation.confidence >= resolvedThresholds.confidenceThreshold;
    }
    return recommendation.confidence >= resolvedThresholds.confidenceThreshold
      && recommendation.uncertainty <= resolvedThresholds.uncertaintyThreshold;
  });
}

// A subprocess row's command is text from the child, so the brief prints it only
// where the tracked table names that command for the row's own skill, and then
// with the table's policy and owner, as the CLI path prints them, so the two
// paths cannot tell the reader different things about one command. A row that
// fails that check keeps its skill and its confidence and loses the command, the
// policy and the owner, because a workflow the row's skill does not own is one
// the reader cannot run from there.
function ownedCommandRecommendation(recommendation: AdvisorRecommendation): AdvisorRecommendation {
  if (recommendation.command === undefined) return recommendation;
  const tracked = trackedCommandForOwner(recommendation.skill, recommendation.command);
  const { command: _command, policy: _policy, ownerSkillId: _ownerSkillId, ...rest } = recommendation;
  if (tracked === undefined) return rest;
  return { ...rest, command: tracked.command, policy: tracked.policy, ownerSkillId: tracked.ownerSkillId };
}

// The policy word printed beside a command comes from the row's own field, or from
// the generated row for its id, except where the hub withheld its mode and the row
// is therefore not printed at all. Reading the same two sources here keeps the ask
// line tied to the word the reader actually sees.
function printedPolicyWord(recommendation: AdvisorRecommendation): string | undefined {
  if (recommendation.policy !== undefined) {
    return recommendation.policy;
  }
  return recommendation.needsMode === true ? undefined : commandRowFor(recommendation.skill)?.policy;
}

// A dispatched child prints the parent-named marker in place of start and ask, so
// it never reads the word this line explains.
function offersAskPolicy(recommendations: readonly AdvisorRecommendation[]): boolean {
  if (process.env.AI_SESSION_CHILD === '1') {
    return false;
  }
  return recommendations.some((recommendation) => printedPolicyWord(recommendation) === 'ask');
}

// The sentence joins the route block ahead of the directives capsule, so it sits
// beside the label it explains and survives the route-only render that drops the
// capsule. The renderer carries the same sentence for the paths that render a
// brief themselves, so this step only fills in when that copy is absent.
function withAskPolicyLine(rendered: string): string {
  if (rendered.includes(ASK_POLICY_LINE)) {
    return rendered;
  }
  const labelIndex = rendered.indexOf(DIRECTIVES_LABEL);
  if (labelIndex === -1) {
    return `${rendered}${ASK_POLICY_LINE}`;
  }
  return `${rendered.slice(0, labelIndex)}${ASK_POLICY_LINE}${rendered.slice(labelIndex)}`;
}

function renderSharedBrief(
  recommendations: readonly AdvisorRecommendation[],
  freshness: AdvisorHookFreshness,
  tokenCap: number,
  thresholdConfig: AdvisorThresholds | undefined,
): string | null {
  const renderableResult: AdvisorBriefRenderableResult = {
    status: 'ok',
    freshness,
    recommendations,
    metrics: { tokenCap },
    sharedPayload: null,
  };
  const rendered = renderAdvisorBrief(renderableResult, {
    tokenCap,
    thresholdConfig,
  });
  if (rendered === null || !offersAskPolicy(recommendations)) {
    return rendered;
  }
  return withAskPolicyLine(rendered);
}

export function buildAdvisorHookResultFromRecommendations(args: {
  readonly startedAt?: number;
  readonly freshnessResult: AdvisorFreshnessResult;
  readonly recommendations: readonly AdvisorRecommendation[];
  // The scorer's own verdict; omitted when the caller has none, which re-derives it
  // from the recommendation set rather than assuming no ambiguity.
  readonly ambiguous?: boolean;
  readonly thresholdConfig?: AdvisorThresholds;
  readonly maxTokens?: number;
  readonly diagnostics?: AdvisorHookDiagnostics | null;
  readonly metrics?: Partial<AdvisorHookMetrics>;
}): AdvisorHookResult {
  const freshness = args.freshnessResult.state;
  if (freshness !== 'live' && freshness !== 'stale') {
    return result({
      startedAt: args.startedAt ?? performance.now(),
      status: freshness === 'absent' ? 'skipped' : 'degraded',
      freshness,
      brief: null,
      diagnostics: args.diagnostics ?? null,
      metrics: args.metrics,
      freshnessResult: args.freshnessResult,
    });
  }

  const filteredRecommendations = passingRecommendations(args.recommendations, args.thresholdConfig);
  const tokenCap = clampTokenCap(args.maxTokens, hasAdvisorAmbiguitySignal(filteredRecommendations, args.ambiguous));
  const brief = renderSharedBrief(
    filteredRecommendations,
    freshness,
    tokenCap,
    args.thresholdConfig,
  );
  return result({
    startedAt: args.startedAt ?? performance.now(),
    status: brief ? 'ok' : 'skipped',
    freshness,
    brief,
    recommendations: filteredRecommendations,
    diagnostics: args.diagnostics ?? null,
    metrics: {
      ...args.metrics,
      tokenCap,
    },
    freshnessResult: args.freshnessResult,
  });
}

function freshnessTrustState(freshness: AdvisorHookFreshness): SharedPayloadTrustState {
  switch (freshness) {
    case 'live':
      return 'live';
    case 'stale':
      return 'stale';
    case 'absent':
      return 'absent';
    case 'unavailable':
      return 'unavailable';
    default:
      return 'unavailable';
  }
}

function sourceRefsForFreshness(freshness: AdvisorFreshnessResult): SharedPayloadSourceRef[] {
  const refs: SharedPayloadSourceRef[] = [
    { kind: 'advisor-runtime' as const, path: '.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py' },
  ];
  for (const skillLabel of [...freshness.skillFingerprints.keys()].sort().slice(0, 8)) {
    refs.push({ kind: 'skill-inventory' as const, path: `.skilled/skills/${skillLabel}/SKILL.md` });
  }
  return refs;
}

function buildSharedPayload(args: {
  status: AdvisorHookStatus;
  freshness: AdvisorHookFreshness;
  renderedBrief: string | null;
  recommendations: readonly AdvisorRecommendation[];
  freshnessResult: AdvisorFreshnessResult;
  generatedAt: string;
}): SharedPayloadEnvelope | null {
  const top = args.recommendations[0] ?? null;
  const sections: SharedPayloadSection[] = args.renderedBrief
    ? [{
      key: 'advisor-brief',
      title: 'Advisor Brief',
      content: args.renderedBrief,
      source: 'advisor-runtime',
    }]
    : [];
  return createSharedPayloadEnvelope({
    kind: 'resume',
    sections,
    summary: args.renderedBrief ?? `Advisor ${args.status} (${args.freshness})`,
    metadata: {
      freshness: args.freshness,
      confidence: top?.confidence ?? 0,
      uncertainty: top?.uncertainty ?? 1,
      skillLabel: top?.skill ?? null,
      status: args.status,
    },
    provenance: {
      producer: 'advisor',
      sourceSurface: 'user-prompt-submit',
      trustState: freshnessTrustState(args.freshness),
      generatedAt: args.generatedAt,
      lastUpdated: args.freshnessResult.probedAt,
      sourceRefs: sourceRefsForFreshness(args.freshnessResult),
    },
  });
}

function deletedCachedSkills(
  cachedSkillLabels: readonly string[],
  freshness: AdvisorFreshnessResult,
): string[] {
  return cachedSkillLabels.filter((skillLabel) => !freshness.skillFingerprints.has(skillLabel));
}

function result(args: {
  startedAt: number;
  status: AdvisorHookStatus;
  freshness: AdvisorHookFreshness;
  brief: string | null;
  recommendations?: AdvisorRecommendation[];
  diagnostics?: AdvisorHookDiagnostics | null;
  metrics?: Partial<AdvisorHookMetrics>;
  freshnessResult: AdvisorFreshnessResult | null;
}): AdvisorHookResult {
  const generatedAt = new Date().toISOString();
  const recommendations = args.recommendations ?? [];
  const tokenCap = args.metrics?.tokenCap ?? DEFAULT_TOKEN_CAP;
  const metrics: AdvisorHookMetrics = {
    ...DEFAULT_METRICS,
    ...args.metrics,
    durationMs: Number((performance.now() - args.startedAt).toFixed(3)),
    recommendationCount: recommendations.length,
    tokenCap,
  };
  const sharedPayload = args.freshnessResult
    ? buildSharedPayload({
      status: args.status,
      freshness: args.freshness,
      renderedBrief: args.brief,
      recommendations,
      freshnessResult: args.freshnessResult,
      generatedAt,
    })
    : null;
  return {
    status: args.status,
    freshness: args.freshness,
    brief: args.brief,
    recommendations,
    diagnostics: args.diagnostics ?? null,
    metrics,
    generatedAt,
    sharedPayload,
  };
}

function nonLiveResult(args: {
  startedAt: number;
  freshness: AdvisorFreshnessResult;
  diagnostics: AdvisorHookDiagnostics | null;
}): AdvisorHookResult | null {
  if (args.freshness.state === 'absent') {
    return result({
      startedAt: args.startedAt,
      status: 'skipped',
      freshness: 'absent',
      brief: null,
      diagnostics: args.diagnostics,
      freshnessResult: args.freshness,
    });
  }
  if (args.freshness.state === 'unavailable') {
    return result({
      startedAt: args.startedAt,
      status: 'degraded',
      freshness: 'unavailable',
      brief: null,
      diagnostics: {
        ...args.diagnostics,
        errorCode: 'ADVISOR_FRESHNESS_UNAVAILABLE',
      },
      freshnessResult: args.freshness,
    });
  }
  return null;
}

function isCacheable(resultValue: AdvisorHookResult): resultValue is CachedAdvisorHookResult {
  return resultValue.status === 'ok' && resultValue.brief !== null && resultValue.recommendations.length > 0;
}

function restampCachedSharedPayload(
  sharedPayload: SharedPayloadEnvelope | null,
  generatedAt: string,
): SharedPayloadEnvelope | null {
  if (!sharedPayload) {
    return null;
  }
  return {
    ...sharedPayload,
    provenance: {
      ...sharedPayload.provenance,
      generatedAt,
    },
  };
}

/** Clear memoized advisor briefs for deterministic tests and session reset hooks. */
export function clearAdvisorBriefCacheForTests(): void {
  (advisorPromptCache as AdvisorPromptCache<unknown>).clear();
}

/** Return the skipped result when the prompt gate declines, or null when the advisor should run. */
export function skippedAdvisorResultFor(prompt: string): AdvisorHookResult | null {
  const startedAt = performance.now();
  // Decide on the task, not on a pasted earlier reply: a skill named only in the
  // paste would otherwise read as an explicit marker and fire the advisor.
  const policy = shouldFireAdvisor(stripLeadingPastedReply(prompt));
  if (policy.fire) return null;

  const baseDiagnostics: AdvisorHookDiagnostics | null = policy.metalinguisticMentions.length > 0
    ? {
      metalinguisticMention: policy.metalinguisticMentions,
      skillNameSuppressions: policy.metalinguisticMentions,
    }
    : null;

  return result({
    startedAt,
    status: 'skipped',
    freshness: 'unavailable',
    brief: null,
    diagnostics: {
      ...(baseDiagnostics ?? {}),
      policyReason: policy.reason,
    },
    freshnessResult: null,
  });
}

/**
 * Return the skipped result shown when a weak follow-up is held back against the
 * session's earlier route, so it renders like any other prompt the policy declines.
 */
export function skippedWeakFollowUpResult(): AdvisorHookResult {
  return result({
    startedAt: performance.now(),
    status: 'skipped',
    freshness: 'unavailable',
    brief: null,
    diagnostics: { policyReason: 'weak_follow_up_receipt' },
    freshnessResult: null,
  });
}

// ───────────────────────────────────────────────────────────────────
// 5. CORE LOGIC
// ───────────────────────────────────────────────────────────────────
/** Build the typed skill-advisor result consumed by all runtime hook renderers. */
export async function buildSkillAdvisorBrief(
  prompt: string,
  options: SkillAdvisorBriefOptions,
): Promise<AdvisorHookResult> {
  const startedAt = performance.now();
  try {
    const skipped = skippedAdvisorResultFor(prompt);
    if (skipped) return skipped;

    const policy = shouldFireAdvisor(prompt);
    // advisor_recommend refuses a longer prompt, so a longer one is routed on its head
    // instead of failing open as an outage. A pasted earlier reply is dropped before
    // the cut, so a long paste cannot push the task past it, and before the prompt is
    // folded to one line, which would hide a task marker that starts a line.
    const routedPrompt = shouldFireAdvisor(stripLeadingPastedReply(prompt)).canonicalPrompt
      .slice(0, ADVISOR_PROMPT_MAX_CHARS);
    const baseDiagnostics: AdvisorHookDiagnostics | null = policy.metalinguisticMentions.length > 0
      ? {
        metalinguisticMention: policy.metalinguisticMentions,
        skillNameSuppressions: policy.metalinguisticMentions,
      }
      : null;

    const freshness = getAdvisorFreshness(options.workspaceRoot);
    const nonLive = nonLiveResult({
      startedAt,
      freshness,
      diagnostics: baseDiagnostics
        ? {
          ...baseDiagnostics,
          staleReason: freshness.diagnostics?.reason,
          ...(freshness.diagnostics?.errorClass ? { errorClass: freshness.diagnostics.errorClass } : {}),
          ...(freshness.diagnostics?.errorMessage ? { errorMessage: freshness.diagnostics.errorMessage } : {}),
        }
        : freshness.diagnostics?.reason || freshness.diagnostics?.errorClass || freshness.diagnostics?.errorMessage
          ? {
            ...(freshness.diagnostics?.reason ? { staleReason: freshness.diagnostics.reason } : {}),
            ...(freshness.diagnostics?.errorClass ? { errorClass: freshness.diagnostics.errorClass } : {}),
            ...(freshness.diagnostics?.errorMessage ? { errorMessage: freshness.diagnostics.errorMessage } : {}),
          }
          : null,
    });
    if (nonLive) {
      return nonLive;
    }

    const cache = advisorPromptCache as AdvisorPromptCache<CachedAdvisorHookResult>;
    cache.invalidateSourceSignatureChange(freshness.sourceSignature);
    const cacheKey = cache.makeKey({
      canonicalPrompt: routedPrompt,
      sourceSignature: freshness.sourceSignature,
      runtime: options.runtime,
      maxTokens: options.maxTokens,
      thresholdConfig: options.thresholdConfig,
    });
    const cached = cache.get(cacheKey);
    if (cached) {
      const deletedSkills = deletedCachedSkills(cached.skillLabels, freshness);
      if (deletedSkills.length === 0) {
        const generatedAt = new Date().toISOString();
        return {
          ...cached.value,
          metrics: {
            ...cached.value.metrics,
            durationMs: Number((performance.now() - startedAt).toFixed(3)),
            cacheHit: true,
            subprocessInvoked: false,
          },
          generatedAt,
          sharedPayload: restampCachedSharedPayload(cached.value.sharedPayload, generatedAt),
        };
      }
      cache.invalidate(cacheKey);
    }

    const subprocess = await runAdvisorSubprocess(routedPrompt, {
      workspaceRoot: options.workspaceRoot,
      thresholdConfig: options.thresholdConfig,
      timeoutMs: options.subprocessTimeoutMs,
    });
    if (!subprocess.ok) {
      const failureDiagnostics = classifyAdvisorFailure(subprocess.errorCode, subprocess.stderr);
      return result({
        startedAt,
        status: 'fail_open',
        freshness: 'unavailable',
        brief: null,
        diagnostics: {
          ...(baseDiagnostics ?? {}),
          errorCode: subprocess.errorCode ?? 'NON_ZERO_EXIT',
          ...(failureDiagnostics ?? {}),
        },
        metrics: {
          subprocessInvoked: true,
          retriesAttempted: subprocess.retriesAttempted,
        },
        freshnessResult: freshness,
      });
    }

    const recommendations = passingRecommendations(subprocess.recommendations, options.thresholdConfig)
      .map(ownedCommandRecommendation);
    const tokenCap = clampTokenCap(options.maxTokens, hasAdvisorAmbiguitySignal(recommendations));
    const brief = renderSharedBrief(
      recommendations,
      freshness.state,
      tokenCap,
      options.thresholdConfig,
    );
    const okResult = result({
      startedAt,
      status: brief ? 'ok' : 'skipped',
      freshness: freshness.state,
      brief,
      recommendations,
      diagnostics: freshness.state === 'stale' || baseDiagnostics
        ? {
          ...(baseDiagnostics ?? {}),
          ...(freshness.state === 'stale' ? { staleReason: freshness.diagnostics?.reason ?? 'STALE_ADVISOR_FRESHNESS' } : {}),
        }
        : null,
      metrics: {
        subprocessInvoked: true,
        retriesAttempted: subprocess.retriesAttempted,
        tokenCap,
      },
      freshnessResult: freshness,
    });

    if (isCacheable(okResult)) {
      cache.set({
        key: cacheKey,
        sourceSignature: freshness.sourceSignature,
        value: okResult,
        // Only graph-backed labels may invalidate the entry later: a label that
        // is not in the fingerprint map now (command ids, registry entries) was
        // never a deletable graph entity, so caching it would poison every
        // future lookup with a false "deleted skill" miss.
        skillLabels: okResult.recommendations
          .filter((recommendation) => freshness.skillFingerprints.has(recommendation.skill))
          .map((recommendation) => recommendation.skill),
      });
    }

    return okResult;
  } catch (error: unknown) {
    return result({
      startedAt,
      status: 'fail_open',
      freshness: 'unavailable',
      brief: null,
      diagnostics: {
        errorCode: 'UNCAUGHT_EXCEPTION',
        ...classifyAdvisorException(error),
      },
      freshnessResult: null,
    });
  }
}
