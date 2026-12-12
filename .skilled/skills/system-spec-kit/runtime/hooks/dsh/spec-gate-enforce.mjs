// ───────────────────────────────────────────────────────────────────
// MODULE: Spec Gate Enforcement Adapter
// ───────────────────────────────────────────────────────────────────

import {
  resolveSessionKey,
  runEnforceGate,
} from '../lib/spec-gate/spec-gate-core.mjs';
import { loadDshLlm } from '../../../../../hooks/shared/dsh/dsh-llm.mjs';

const { env: runtimeEnv } = process;

export const ERROR_POLICY = 'fail-closed';

const GUARDED_TOOLS = new Set(['write', 'edit', 'apply_patch', 'bash']);

function filePathFrom(args) {
  for (const key of ['path', 'file_path', 'filePath']) {
    if (typeof args?.[key] === 'string' && args[key]) return args[key];
  }
  return undefined;
}

async function makeNotice(text) {
  const { createUserMessage } = await loadDshLlm();
  return createUserMessage({
    content: [{ type: 'text', text }],
    source: { kind: 'repo-guards' },
  });
}

function logFailure(ctx, error) {
  try {
    ctx.logger.error(`repo-guards spec-gate-enforce: ${String(error)}`);
  } catch {
    // A logging failure cannot change the deny decision.
  }
}

/**
 * Deny a write, edit, patch or bash call the shared spec gate blocks, and ask
 * before a write or edit while the gate is open and its notice is undelivered.
 * A packet the core binds on its own is announced on that call's result.
 *
 * @param {Object} ctx - dsh plugin context with `on` and `logger`.
 * @param {Object} [options] - Shared core, notice factory, environment and cwd for tests.
 */
export function registerSpecGateEnforce(ctx, {
  core = { resolveSessionKey, runEnforceGate },
  createNotice = makeNotice,
  env = runtimeEnv,
  cwd = process.cwd(),
} = {}) {
  // A detected packet binds without asking, so its one-line announcement rides
  // on the result of the call that bound it; the model can then correct it.
  const pendingBoundNotices = new Map();

  ctx.on('tools/pre-execute', async (exec, next) => {
    if (!GUARDED_TOOLS.has(exec.name)) return next();

    const projectDir = exec.agent?.session?.header?.cwd ?? cwd;
    let result;
    try {
      const sessionID = core.resolveSessionKey({ sessionId: exec.agent?.session?.id });
      result = core.runEnforceGate({
        tool: exec.name,
        filePath: filePathFrom(exec.arguments),
        toolInput: exec.arguments,
        sessionID,
        projectDir,
        env,
        runtimeKey: 'dsh',
      });
      if (result.decision === 'deny') {
        return { kind: 'deny', reason: result.detail || 'Blocked by the spec gate.' };
      }
      if (result.autoBound && result.detail) pendingBoundNotices.set(sessionID, result.detail);
      if ((exec.name === 'write' || exec.name === 'edit') && result.gateOpenUndelivered) {
        const verdict = { kind: 'ask', reason: result.detail || 'Choose a spec folder before this write.' };
        // The returned verdict is the delivery, so record it now or every later write asks again.
        result.observe?.();
        return verdict;
      }
    } catch (error) {
      logFailure(ctx, error);
      return { kind: 'deny', reason: 'Spec gate enforcement failed closed because the shared guard could not complete.' };
    }
    return next();
  });

  ctx.on('tools/post-execute', async (exec, result, next) => {
    const downstream = await next();
    try {
      const sessionID = core.resolveSessionKey({ sessionId: exec.agent?.session?.id });
      const detail = pendingBoundNotices.get(sessionID);
      if (!detail) return downstream;
      pendingBoundNotices.delete(sessionID);
      const notice = await createNotice(detail);
      return { ...downstream, additionalContexts: [...(downstream?.additionalContexts ?? []), notice] };
    } catch (error) {
      logFailure(ctx, error);
      return downstream;
    }
  });
}
