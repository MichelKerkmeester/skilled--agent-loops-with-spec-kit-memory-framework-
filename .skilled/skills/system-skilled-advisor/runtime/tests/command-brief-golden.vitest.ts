// ───────────────────────────────────────────────────────────────
// MODULE: Command Brief Golden Tests
// ───────────────────────────────────────────────────────────────

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAdvisorBrief } from '../lib/render.js';
import { buildAdvisorHookResultFromRecommendations } from '../lib/skill-advisor-brief.js';
import type { AdvisorFreshnessResult } from '../lib/freshness.js';
import { degradedRecommendations } from '../skill-advisor-cli.js';
import { resultFromCliData } from '../../hooks/lib/skill-advisor-cli-fallback.js';

const DIRECTIVES_LABEL = '\nDirectives:';
const ASK_POLICY_LINE = 'Ask: offer the command, wait for the answer, never start it.';
// The advisor portion is capped at 80 tokens and the renderer estimates four
// characters per token, so a longer head has already lost the command it offered.
const HEAD_CHARACTER_CAP = 320;

type AdvisorBriefResult = Parameters<typeof renderAdvisorBrief>[0];

interface RecommendationInput {
  readonly skill: string;
  readonly kind?: 'skill' | 'command';
  readonly command?: string;
  readonly policy?: 'run' | 'start' | 'ask';
  readonly ownerSkillId?: string;
  readonly needsMode?: boolean;
  readonly typed?: true;
  readonly confidence: number;
  readonly uncertainty: number;
}

interface HeadCase {
  readonly name: string;
  readonly recommendation: RecommendationInput;
  readonly expectedHead: string;
}

const HEAD_CASES: readonly HeadCase[] = [
  {
    name: 'a documentation request names the owning skill, the command and its policy',
    recommendation: {
      skill: 'sk-doc',
      kind: 'command',
      command: '/create:readme',
      policy: 'start',
      ownerSkillId: 'sk-doc',
      confidence: 0.95,
      uncertainty: 0.12,
    },
    expectedHead: 'Advisor: live; use sk-doc → /create:readme (start) 0.95/0.12 pass.',
  },
  {
    name: 'a research hub names the deep workflow it would start',
    recommendation: {
      skill: 'system-deep-loop',
      kind: 'command',
      command: '/deep:research',
      policy: 'ask',
      ownerSkillId: 'system-deep-loop',
      confidence: 0.82,
      uncertainty: 0.16,
    },
    expectedHead: `Advisor: live; use system-deep-loop → /deep:research (ask: A /deep:research:auto (Recommended), B /deep:research:confirm, C no loop) 0.82/0.16 pass.\n${ASK_POLICY_LINE}`,
  },
  {
    name: 'a design request names the chart mode',
    recommendation: {
      skill: 'sk-design',
      kind: 'command',
      command: '/design:chart',
      policy: 'start',
      ownerSkillId: 'sk-design',
      confidence: 0.9,
      uncertainty: 0.12,
    },
    expectedHead: 'Advisor: live; use sk-design → /design:chart (start) 0.90/0.12 pass.',
  },
  {
    name: 'a doctor bridge names the owning skill and the runnable subcommand',
    recommendation: {
      skill: 'command-doctor-git-hooks',
      kind: 'command',
      command: '/doctor:git hooks',
      policy: 'ask',
      ownerSkillId: 'system-skilled-doctor',
      confidence: 0.82,
      uncertainty: 0.12,
    },
    expectedHead: `Advisor: live; use system-skilled-doctor → /doctor:git hooks (ask) 0.82/0.12 pass.\n${ASK_POLICY_LINE}`,
  },
  {
    name: 'a memory save names the spec workflow',
    recommendation: {
      skill: 'system-spec-kit',
      kind: 'command',
      command: '/speckit:save',
      policy: 'start',
      ownerSkillId: 'system-spec-kit',
      confidence: 0.89,
      uncertainty: 0.12,
    },
    expectedHead: 'Advisor: live; use system-spec-kit → /speckit:save (start) 0.89/0.12 pass.',
  },
  {
    name: 'a prompt rewrite names the prompt skill',
    recommendation: {
      skill: 'sk-prompt',
      kind: 'command',
      command: '/prompt:improve',
      policy: 'start',
      ownerSkillId: 'sk-prompt',
      confidence: 0.89,
      uncertainty: 0.12,
    },
    expectedHead: 'Advisor: live; use sk-prompt → /prompt:improve (start) 0.89/0.12 pass.',
  },
  {
    name: 'a row id with no fields is filled from the generated command table',
    recommendation: {
      skill: 'command-create-readme',
      kind: 'command',
      confidence: 0.91,
      uncertainty: 0.11,
    },
    expectedHead: 'Advisor: live; use sk-doc → /create:readme (start) 0.91/0.11 pass.',
  },
  {
    name: 'an id with no row keeps the plain skill head',
    recommendation: {
      skill: 'sk-review',
      confidence: 0.61,
      uncertainty: 0.28,
    },
    expectedHead: 'Advisor: live; use sk-review 0.61/0.28 pass.',
  },
  {
    name: 'a command with no known policy drops the parenthesis',
    recommendation: {
      skill: 'command-doctor-review-gate',
      kind: 'command',
      command: '/doctor:review gate',
      ownerSkillId: 'sk-code',
      confidence: 0.77,
      uncertainty: 0.2,
    },
    expectedHead: 'Advisor: live; use sk-code → /doctor:review gate 0.77/0.20 pass.',
  },
  {
    name: 'a hub that needs a mode says so instead of naming a command',
    recommendation: {
      skill: 'system-deep-loop',
      needsMode: true,
      confidence: 0.82,
      uncertainty: 0.2,
    },
    expectedHead: 'Advisor: live; use system-deep-loop (needs a mode) 0.82/0.20 pass.',
  },
  {
    name: 'a command on the hub wins over the mode flag',
    recommendation: {
      skill: 'system-deep-loop',
      kind: 'command',
      command: '/deep:review',
      policy: 'ask',
      ownerSkillId: 'system-deep-loop',
      needsMode: true,
      confidence: 0.82,
      uncertainty: 0.16,
    },
    expectedHead: `Advisor: live; use system-deep-loop → /deep:review (ask: A /deep:review:auto (Recommended), B /deep:review:confirm, C no loop) 0.82/0.16 pass.\n${ASK_POLICY_LINE}`,
  },
  {
    name: 'a typed deep-loop command with a mode suffix prints no offer options',
    recommendation: {
      skill: 'system-deep-loop',
      kind: 'command',
      command: '/deep:review',
      policy: 'ask',
      ownerSkillId: 'system-deep-loop',
      typed: true,
      confidence: 0.94,
      uncertainty: 0.12,
    },
    expectedHead: `Advisor: live; use system-deep-loop → /deep:review (ask) 0.94/0.12 pass.\n${ASK_POLICY_LINE}`,
  },
  {
    name: 'a typed research command prints no offer options',
    recommendation: {
      skill: 'system-deep-loop',
      kind: 'command',
      command: '/deep:research',
      policy: 'ask',
      ownerSkillId: 'system-deep-loop',
      typed: true,
      confidence: 0.84,
      uncertainty: 0.12,
    },
    expectedHead: `Advisor: live; use system-deep-loop → /deep:research (ask) 0.84/0.12 pass.\n${ASK_POLICY_LINE}`,
  },
];

// Every recommendation is marked as passing so each case isolates the head form
// instead of threshold filtering.
function advisorResult(recommendation: RecommendationInput): AdvisorBriefResult {
  return {
    status: 'ok',
    freshness: 'live',
    recommendations: [{ ...recommendation, passes_threshold: true }],
    metrics: { tokenCap: 80 },
  };
}

// The ambiguous branch renders only above the default token cap, so the two-sided
// case carries its own wider-capped result instead of the single-entry helper.
const AMBIGUOUS_COMMAND_RESULT: AdvisorBriefResult = {
  status: 'ok',
  freshness: 'live',
  recommendations: [
    {
      skill: 'command-doctor-git-hooks',
      kind: 'command',
      confidence: 0.82,
      uncertainty: 0.12,
      passes_threshold: true,
    },
    {
      skill: 'command-speckit-save',
      kind: 'command',
      confidence: 0.89,
      uncertainty: 0.12,
      passes_threshold: true,
    },
  ],
  ambiguous: true,
  metrics: { tokenCap: 120 },
};

function headOf(rendered: string | null): string {
  if (rendered === null) {
    throw new Error('expected a rendered brief');
  }
  return rendered.split(DIRECTIVES_LABEL)[0];
}

describe('command brief golden heads', () => {
  // The expected heads are the interactive ones, so a run inside a dispatched
  // child must not turn them into the child form.
  beforeEach(() => {
    vi.stubEnv('AI_SESSION_CHILD', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(HEAD_CASES)('renders $name', ({ recommendation, expectedHead }) => {
    const head = headOf(renderAdvisorBrief(advisorResult(recommendation)));

    expect(head).toBe(expectedHead);
    expect(head.length).toBeLessThanOrEqual(HEAD_CHARACTER_CAP);
    expect(head).not.toContain('command-');
  });

  // A generated row can name a command the hub withheld because the prompt names
  // no single mode, so the marker wins over the row instead of printing a command
  // the reader never asked for.
  it('renders needs a mode even when the id has a command row', () => {
    const head = headOf(renderAdvisorBrief(advisorResult({
      skill: 'command-create-agent',
      needsMode: true,
      confidence: 0.95,
      uncertainty: 0.12,
    })));

    expect(head).toContain('use sk-doc (needs a mode)');
    expect(head).not.toContain('command-');
    expect(head).not.toContain('/create:agent');
  });

  // A dispatched child must not start or offer the loop, so it keeps the
  // parent-named marker and never sees the options it could act on.
  it('renders a deep-loop command in a child session without the offer options', () => {
    const head = headOf(renderAdvisorBrief(
      advisorResult(HEAD_CASES[1].recommendation),
      { childSession: true },
    ));

    expect(head).toBe('Advisor: live; use system-deep-loop → /deep:research (parent-named only) 0.82/0.16 pass.');
    expect(head).not.toContain('A /deep:research:auto');
  });

  // The offer options make the head longer, and the diagnosis companion is the
  // line a stuck run needs, so both must still fit the default cap.
  it('keeps the doctor companion beside a deep-loop offer at the default cap', () => {
    const rendered = renderAdvisorBrief({
      status: 'ok',
      freshness: 'live',
      recommendations: [
        { ...HEAD_CASES[1].recommendation, command: '/deep:review', passes_threshold: true },
        { skill: 'command-doctor-deep-loop', kind: 'command', confidence: 0.8, uncertainty: 0.2, passes_threshold: true },
      ],
      metrics: { tokenCap: 80 },
    });

    expect(headOf(rendered)).toContain('/deep:review (ask: A /deep:review:auto (Recommended), B /deep:review:confirm, C no loop)');
    expect(headOf(rendered)).toContain('\nAlso: /doctor:deep-loop');
  });

  // An ambiguous head renders each side through the same label, so the deep-loop
  // side keeps its offer options beside the partner it ties with.
  it('keeps the deep-loop offer options under an ambiguous head', () => {
    const head = headOf(renderAdvisorBrief({
      status: 'ok',
      freshness: 'live',
      recommendations: [
        { ...HEAD_CASES[1].recommendation, command: '/deep:review', confidence: 0.95, uncertainty: 0.16, passes_threshold: true },
        { skill: 'sk-code', confidence: 0.9, uncertainty: 0.12, passes_threshold: true },
      ],
      ambiguous: true,
      metrics: { tokenCap: 120 },
    }));

    expect(head).toBe(`Advisor: live; ambiguous: system-deep-loop → /deep:review (ask: A /deep:review:auto (Recommended), B /deep:review:confirm, C no loop) 0.95/0.16 vs sk-code 0.90/0.12 pass.\n${ASK_POLICY_LINE}`);
  });

  it('renders both command labels under an ambiguous head', () => {
    const head = headOf(renderAdvisorBrief(AMBIGUOUS_COMMAND_RESULT));

    expect(head.startsWith('Advisor: live; ambiguous: system-skilled-doctor → /doctor:git hooks (ask)')).toBe(true);
    expect(head).toContain(' vs system-spec-kit → /speckit:save (start)');
    expect(head.length).toBeLessThanOrEqual(HEAD_CHARACTER_CAP);
    expect(head).not.toContain('command-');
  });

  // The local scorer answers when the daemon is down, and its rows reach the
  // head through the same CLI normalizer the hook uses. A deep command the prompt
  // typed must lose its offer options there too, while one it did not type keeps
  // them, so both sides run the real degraded producer and the real normalizer.
  describe('degraded local-scorer path', () => {
    function degradedHead(skill: string, prompt: string): string {
      const result = resultFromCliData({
        data: {
          freshness: 'stale',
          recommendations: degradedRecommendations(
            [{ skill, confidence: 0.94, uncertainty: 0.12, passes_threshold: true }],
            prompt,
          ),
        } as never,
        options: { maxTokens: 80 } as never,
        startedAt: 0,
        now: () => 1,
      });
      return headOf(renderAdvisorBrief({ ...result, metrics: { tokenCap: 80 } }));
    }

    it('prints a typed deep command plainly', () => {
      const head = degradedHead('command-spec-kit-deep-review', '/deep:review:confirm the auth module');

      expect(head).toContain('/deep:review (ask)');
      expect(head).not.toContain('A /deep:review:auto');
    });

    // The degraded producer keeps a command row only when the prompt typed it,
    // so an untyped deep row arrives as its owner skill. A command row that does
    // reach the normalizer without the typed marker must still offer the modes,
    // or the fix would have hidden the choice from every degraded deep row.
    it('keeps the offer options on a degraded deep row that is not marked typed', () => {
      const untyped = degradedRecommendations(
        [{ skill: 'command-spec-kit-deep-review', confidence: 0.94, uncertainty: 0.12, passes_threshold: true }],
        'review the auth module for regressions',
      );
      expect(untyped).toMatchObject([{ skillId: 'system-deep-loop', kind: 'skill' }]);
      expect(untyped[0]).not.toHaveProperty('typed');

      const result = resultFromCliData({
        data: {
          freshness: 'stale',
          recommendations: [{
            skillId: 'command-spec-kit-deep-review',
            kind: 'command',
            command: '/deep:review',
            policy: 'ask',
            ownerSkillId: 'system-deep-loop',
            confidence: 0.94,
            uncertainty: 0.12,
          }],
        } as never,
        options: { maxTokens: 80 } as never,
        startedAt: 0,
        now: () => 1,
      });
      const head = headOf(renderAdvisorBrief({ ...result, metrics: { tokenCap: 80 } }));

      expect(head).toContain('/deep:review (ask: A /deep:review:auto (Recommended), B /deep:review:confirm, C no loop)');
    });
  });
});

// Each hook resolves a brief and then renders it here, so the renderer is the
// path most sessions read. The bare word ask was taken as a start signal by a
// live run, which then drafted work nobody had asked for.
describe('ask policy in the rendered brief', () => {
  function renderedBrief(recommendation: RecommendationInput): string {
    const rendered = renderAdvisorBrief(advisorResult(recommendation));
    if (rendered === null) {
      throw new Error('expected a rendered brief');
    }
    return rendered;
  }

  beforeEach(() => {
    vi.stubEnv('AI_SESSION_CHILD', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('says what ask asks for under the head it prints', () => {
    const brief = renderedBrief({
      skill: 'system-deep-loop',
      kind: 'command',
      command: '/deep:loop',
      policy: 'ask',
      ownerSkillId: 'system-deep-loop',
      confidence: 0.82,
      uncertainty: 0.12,
    });
    const askIndex = brief.indexOf(ASK_POLICY_LINE);

    expect(brief).toContain('system-deep-loop → /deep:loop (ask)');
    expect(askIndex).toBeGreaterThan(brief.indexOf('(ask)'));
    // The sentence sits beside the word it explains, ahead of the capsule, and
    // the whole head with it stays inside the default budget.
    expect(askIndex).toBeLessThan(brief.indexOf(DIRECTIVES_LABEL));
    expect(brief.slice(askIndex + ASK_POLICY_LINE.length).startsWith(DIRECTIVES_LABEL)).toBe(true);
    expect(headOf(brief).length).toBeLessThanOrEqual(HEAD_CHARACTER_CAP);
  });

  it('prints the sentence once', () => {
    const brief = renderedBrief(HEAD_CASES[1].recommendation);

    expect(brief.split(ASK_POLICY_LINE)).toHaveLength(2);
  });

  // A companion line prints the command's own policy word, so a companion that
  // asks is an offer the sentence has to explain as well.
  it('carries the sentence for a companion command that asks', () => {
    const rendered = renderAdvisorBrief({
      status: 'ok',
      freshness: 'live',
      recommendations: [
        { skill: 'sk-git', kind: 'skill', confidence: 0.82, uncertainty: 0.2, passes_threshold: true },
        { skill: 'command-doctor-update', kind: 'command', confidence: 0.82, uncertainty: 0.22, passes_threshold: true },
      ],
      metrics: { tokenCap: 80 },
    }) ?? '';

    expect(rendered).toContain('\nAlso: /doctor:update (ask)');
    expect(rendered).toContain(ASK_POLICY_LINE);
    expect(rendered.slice(rendered.indexOf(ASK_POLICY_LINE) + ASK_POLICY_LINE.length).startsWith(DIRECTIVES_LABEL)).toBe(true);
  });

  it('says nothing about ask for a command it may start', () => {
    expect(renderedBrief(HEAD_CASES[0].recommendation)).not.toContain(ASK_POLICY_LINE);
  });

  it('says nothing when the hub withheld its mode', () => {
    expect(renderedBrief(HEAD_CASES[9].recommendation)).not.toContain(ASK_POLICY_LINE);
  });

  it('says nothing in a child session that prints the parent-named marker', () => {
    vi.stubEnv('AI_SESSION_CHILD', '1');

    const brief = renderedBrief(HEAD_CASES[1].recommendation);

    expect(brief).toContain('(parent-named only)');
    expect(brief).not.toContain(ASK_POLICY_LINE);
  });
});

// The producer is the path a consumer reads a finished brief from, so the ask
// policy is pinned there as well as on the renderer. The same live run that
// read ask as a start signal is the reason both paths carry the sentence.
describe('ask policy in the produced brief', () => {
  const LIVE_FRESHNESS: AdvisorFreshnessResult = {
    state: 'live',
    generation: 1,
    sourceSignature: 'sig-live',
    skillFingerprints: new Map([['sk-code', {
      skillMdMtime: 1,
      skillMdSize: 10,
      skillMdHash: 'hash-code',
      graphMetaMtime: 1,
      graphMetaHash: 'graph-code',
    }]]),
    fallbackMode: 'sqlite',
    probedAt: '2026-12-12T10:00:00.000Z',
    diagnostics: null,
  };

  function producedBrief(recommendation: RecommendationInput): string {
    const produced = buildAdvisorHookResultFromRecommendations({
      freshnessResult: LIVE_FRESHNESS,
      recommendations: [{ ...recommendation, passes_threshold: true }],
    });
    if (produced.brief === null) {
      throw new Error('expected a produced brief');
    }
    return produced.brief;
  }

  beforeEach(() => {
    vi.stubEnv('AI_SESSION_CHILD', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('says what ask asks for when the brief offers the deep loop', () => {
    const brief = producedBrief({
      skill: 'system-deep-loop',
      kind: 'command',
      command: '/deep:loop',
      policy: 'ask',
      ownerSkillId: 'system-deep-loop',
      confidence: 0.82,
      uncertainty: 0.12,
    });
    const askIndex = brief.indexOf(ASK_POLICY_LINE);

    expect(brief).toContain('system-deep-loop → /deep:loop (ask)');
    expect(askIndex).toBeGreaterThan(brief.indexOf('(ask)'));
    // The sentence sits ahead of the directive capsule, beside the word it
    // explains, and the whole head with it stays inside the default budget.
    expect(askIndex).toBeLessThan(brief.indexOf(DIRECTIVES_LABEL));
    expect(headOf(brief).length).toBeLessThanOrEqual(HEAD_CHARACTER_CAP);
    expect(brief.slice(askIndex + ASK_POLICY_LINE.length).startsWith(DIRECTIVES_LABEL)).toBe(true);
  });

  it('reads the ask policy from the command row when the row arrives as an id', () => {
    const brief = producedBrief({
      skill: 'command-doctor-git-hooks',
      kind: 'command',
      confidence: 0.82,
      uncertainty: 0.12,
    });

    expect(brief).toContain('/doctor:git hooks (ask)');
    expect(brief).toContain(ASK_POLICY_LINE);
  });

  // The offer options are the longest label the renderer prints, so the sentence
  // must fit beside them at the same cap rather than under it.
  it('keeps the sentence inside the cap beside the deep-loop offer options', () => {
    const brief = producedBrief(HEAD_CASES[1].recommendation);

    expect(brief).toContain(ASK_POLICY_LINE);
    expect(headOf(brief).length).toBeLessThanOrEqual(HEAD_CHARACTER_CAP);
  });

  // The renderer already carries the sentence, so the producer must not add a
  // second copy beside the label the first one explains.
  it('carries one copy of the sentence the renderer also prints', () => {
    const brief = producedBrief(HEAD_CASES[1].recommendation);

    expect(brief.split(ASK_POLICY_LINE)).toHaveLength(2);
  });

  it('says nothing about ask for a command it may start', () => {
    const brief = producedBrief({
      skill: 'sk-doc',
      kind: 'command',
      command: '/create:readme',
      policy: 'start',
      ownerSkillId: 'sk-doc',
      confidence: 0.95,
      uncertainty: 0.12,
    });

    expect(brief).toContain('/create:readme (start)');
    expect(brief).not.toContain(ASK_POLICY_LINE);
  });

  // A hub that withheld its command prints no policy word, so there is no word to
  // explain and the sentence would describe a label the reader never got.
  it('says nothing when the hub withheld its mode', () => {
    const brief = producedBrief({
      skill: 'system-deep-loop',
      needsMode: true,
      confidence: 0.82,
      uncertainty: 0.2,
    });

    expect(brief).toContain('(needs a mode)');
    expect(brief).not.toContain(ASK_POLICY_LINE);
  });

  // A dispatched child reads the parent-named marker instead of the ask word, so
  // the sentence would explain a policy the child was never offered.
  it('says nothing in a child session that prints the parent-named marker', () => {
    vi.stubEnv('AI_SESSION_CHILD', '1');
    const brief = producedBrief({
      skill: 'system-deep-loop',
      kind: 'command',
      command: '/deep:loop',
      policy: 'ask',
      ownerSkillId: 'system-deep-loop',
      confidence: 0.82,
      uncertainty: 0.12,
    });

    expect(brief).toContain('(parent-named only)');
    expect(brief).not.toContain(ASK_POLICY_LINE);
  });
});
