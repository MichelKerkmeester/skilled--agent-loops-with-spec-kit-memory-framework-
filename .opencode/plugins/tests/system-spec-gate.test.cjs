// ╔══════════════════════════════════════════════════════════════════════════╗
// ║ COMPONENT: system-spec-gate Regression Tests                                 ║
// ╠══════════════════════════════════════════════════════════════════════════╣
// ║ PURPOSE: Pin the OpenCode adapter's kill-switch ordering contract --      ║
// ║          SYSTEM_SPEC_GATE_DISABLED=1 must be checked BEFORE                  ║
// ║          experimental.chat.system.transform reads or mutates `output`    ║
// ║          at all, so the kill-switch is a genuine full no-op rather than  ║
// ║          a no-question no-op that still normalizes output.system. Also   ║
// ║          pins that the hook still behaves normally (relay the deferral)  ║
// ║          when the kill-switch is off. Hermetic: no live OpenCode         ║
// ║          session required.                                               ║
// ╚══════════════════════════════════════════════════════════════════════════╝
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');

const DISABLED_ENV = 'SYSTEM_SPEC_GATE_DISABLED';
const pluginUrl = pathToFileURL(path.join(__dirname, '..', 'system-spec-gate.js')).href;
const coreUrl = pathToFileURL(path.join(
  __dirname,
  '..',
  '..',
  'skills',
  'system-spec-kit',
  'runtime',
  'hooks',
  'lib',
  'spec-gate',
  'spec-gate-core.mjs',
)).href;

function loadPlugin() {
  return import(pluginUrl);
}

function loadCore() {
  return import(coreUrl);
}

function makeProjectDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'system-spec-gate-test-'));
}

async function withEnv(key, value, fn) {
  const previous = process.env[key];
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
  try {
    return await fn();
  } finally {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  }
}

test('kill switch is a full no-op: chat.system.transform never reads or mutates output before checking SYSTEM_SPEC_GATE_DISABLED', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    await withEnv(DISABLED_ENV, '1', async () => {
      const hooks = await MkSpecGatePlugin.factory({ directory: projectDir });

      // output.system starts as a non-array sentinel. If the kill switch were
      // checked AFTER the normalize line (the pre-fix ordering), this would
      // be silently coerced to [] even though the plugin is fully disabled.
      const output = { system: 'not-an-array-sentinel' };
      await hooks['experimental.chat.system.transform']({ prompt: 'fix the login bug' }, output);

      assert.equal(
        output.system,
        'not-an-array-sentinel',
        'a disabled plugin must not touch output.system at all',
      );
    });
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

test('kill switch is a full no-op even when output is missing/malformed', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    await withEnv(DISABLED_ENV, '1', async () => {
      const hooks = await MkSpecGatePlugin.factory({ directory: projectDir });
      // Must not throw even though `output` is undefined -- the disabled
      // check returns before the `!output` guard ever runs.
      await assert.doesNotReject(
        hooks['experimental.chat.system.transform']({ prompt: 'fix the login bug' }, undefined),
      );
    });
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

test('kill switch off: chat.system.transform still normalizes output.system and relays the one-shot deferral', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    await withEnv(DISABLED_ENV, undefined, () => withEnv('AI_SESSION_CHILD', undefined, async () => {
      const hooks = await MkSpecGatePlugin.factory({ directory: projectDir });

      const output = {};
      await hooks['experimental.chat.system.transform']({ prompt: 'fix the login bug' }, output);

      const guardCore = await loadCore();
      assert.ok(Array.isArray(output.system), 'output.system must be normalized to an array when the plugin is enabled');
      assert.deepEqual(
        output.system,
        [guardCore.GATE_3_DEFERRED_INSTRUCTION],
        'the turn-time menu is gone; the one-shot deferral instruction is what reaches system context',
      );
    }));
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// The real chat.system.transform input is `{ sessionID?, model }` -- no prompt
// field ever exists on it. extractPrompt(input) alone can never find a prompt
// in production, so the gate could never open on OpenCode. A best-effort fetch
// of the session's last user message via ctx.client supplies the missing
// prompt.
// ─────────────────────────────────────────────────────────────────────────────

test('P1 fix: a ctx.client stub returning a Gate-3-triggering user message opens the gate on the OpenCode classify surface', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    const sessionID = 'client-fallback-session';
    const ctx = {
      directory: projectDir,
      client: {
        session: {
          messages: async ({ path: p, query }) => {
            assert.equal(p.id, sessionID, 'must query messages for the resolved session ID');
            assert.equal(query.directory, projectDir);
            return {
              data: [
                { info: { role: 'user' }, parts: [{ type: 'text', text: 'fix the login bug' }] },
              ],
            };
          },
        },
      },
    };
    await withEnv('AI_SESSION_CHILD', undefined, async () => {
      const hooks = await MkSpecGatePlugin.factory(ctx);

      // No `prompt` field anywhere on input -- matches the real typed shape
      // `{ sessionID?, model }`. If extractPrompt(input) were the only prompt
      // source (the pre-fix bug), output.system would stay empty.
      const output = {};
      await hooks['experimental.chat.system.transform']({ sessionID, model: { id: 'stub' } }, output);

      const guardCore = await loadCore();
      assert.ok(Array.isArray(output.system));
      assert.deepEqual(
        output.system,
        [guardCore.GATE_3_DEFERRED_INSTRUCTION],
        'the ctx.client fallback must surface the last user message and open the gate, relaying the deferral',
      );
    });
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

test('P1 fix: a ctx.client throw fails OPEN -- no question injected, no throw propagates', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    const ctx = {
      directory: projectDir,
      client: {
        session: {
          messages: async () => { throw new Error('transport unavailable'); },
        },
      },
    };
    const hooks = await MkSpecGatePlugin.factory(ctx);

    const output = {};
    await assert.doesNotReject(
      hooks['experimental.chat.system.transform']({ sessionID: 'client-throw-session' }, output),
    );
    assert.ok(Array.isArray(output.system));
    assert.equal(
      output.system.length,
      0,
      'a ctx.client throw must resolve to "no prompt found": no question injected, gate stays closed (allow)',
    );
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

test('P1 fix: no real session (no sessionID on input) never attempts the ctx.client fetch and stays closed', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    let called = false;
    const ctx = {
      directory: projectDir,
      client: { session: { messages: async () => { called = true; return { data: [] }; } } },
    };
    const hooks = await MkSpecGatePlugin.factory(ctx);

    const output = {};
    await hooks['experimental.chat.system.transform']({}, output);

    assert.equal(called, false, 'without a real session ID there is nothing to query -- the fallback must not fire');
    assert.deepEqual(output.system, []);
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// classify and enforce must key a missing sessionID under the SAME fallback.
// Neither hook input below carries a sessionID at all.
// ─────────────────────────────────────────────────────────────────────────────

test('P2 fix: classify and enforce key an absent sessionID under the same fallback -- enforce sees what classify opened', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    await withEnv('AI_SESSION_CHILD', undefined, async () => {
      await withEnv('SYSTEM_SPEC_GATE_ENFORCE', '1', async () => {
        const hooks = await MkSpecGatePlugin.factory({ directory: projectDir });

        // No sessionID anywhere on this input -- exercises the no-session
        // fallback on the classify surface. Uses the `prompt` field directly
        // (not the ctx.client fallback) since a no-session turn correctly never
        // attempts a ctx.client fetch (see the "never attempts the ctx.client
        // fetch" test above) -- this test isolates the session-key fallback
        // itself, independent of the ctx.client fallback.
        const output = {};
        await hooks['experimental.chat.system.transform']({ prompt: 'fix the login bug' }, output);
        const guardCore = await loadCore();
        assert.deepEqual(
          output.system,
          [guardCore.GATE_3_DEFERRED_INSTRUCTION],
          'classify must open the gate for the no-session turn, relaying the deferral',
        );

        fs.mkdirSync(path.join(projectDir, 'src'), { recursive: true });
        fs.writeFileSync(path.join(projectDir, 'src', 'login.ts'), '// placeholder\n');

        // No sessionID on this input either. If classify and enforce resolved
        // the missing session to two different fallback strings, enforce would
        // read a never-opened state here and allow instead of deny.
        await assert.rejects(
          hooks['tool.execute.before']({ tool: 'write' }, { args: { filePath: 'src/login.ts' } }),
          /system-spec-gate:/,
          'enforce must see the same no-session gate state classify opened, and deny',
        );
      });
    });
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Lifecycle events key on the same no-session fallback as classify. A delete
// with no session id must evict the state file classify wrote for the unknown
// session, not a separate key nothing else ever writes.
// ─────────────────────────────────────────────────────────────────────────────

test('session.deleted without a session id evicts the unknown-session gate state classify wrote', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const guardCore = await loadCore();
  const projectDir = makeProjectDir();
  try {
    await withEnv('AI_SESSION_CHILD', undefined, () => withEnv(DISABLED_ENV, undefined, async () => {
      const hooks = await MkSpecGatePlugin.factory({ directory: projectDir });
      const { stateDir } = guardCore.resolveGuardPaths(projectDir);
      const unknownStatePath = path.join(stateDir, `${guardCore.sessionStateKey(guardCore.UNKNOWN_SESSION_ID)}.json`);

      // No sessionID on this input, so classify keys the opened gate under the
      // shared unknown-session token.
      await hooks['experimental.chat.system.transform']({ prompt: 'fix the login bug' }, {});
      assert.ok(fs.existsSync(unknownStatePath), 'classify must open the gate under the unknown-session state file');

      await hooks.event({ type: 'session.deleted' });
      assert.equal(
        fs.existsSync(unknownStatePath),
        false,
        'a delete with no session id must evict the unknown-session state file',
      );

      // An empty id is the same missing-session case, so it must land on the
      // same file instead of a second, empty-string key.
      await hooks['experimental.chat.system.transform']({ prompt: 'implement the export pipeline' }, {});
      assert.ok(fs.existsSync(unknownStatePath), 'classify must reopen the gate under the unknown-session state file');

      await hooks.event({ type: 'session.deleted', properties: { sessionID: '' } });
      assert.equal(
        fs.existsSync(unknownStatePath),
        false,
        'an empty session id on a delete must evict the same unknown-session state file',
      );
    }));
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// The enforce-unset contract: SYSTEM_SPEC_GATE_ENFORCE unset never denies a
// Write/Edit through the real OpenCode adapter surface, even once classify
// opens the gate from the session's last user message via ctx.client.
// ─────────────────────────────────────────────────────────────────────────────

test('SYSTEM_SPEC_GATE_ENFORCE unset: no Write/Edit is ever denied through the OpenCode adapter, even after classify opens the gate', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    await withEnv('SYSTEM_SPEC_GATE_ENFORCE', undefined, () => withEnv('AI_SESSION_CHILD', undefined, async () => {
      const sessionID = 'enforce-unset-session';
      const ctx = {
        directory: projectDir,
        client: {
          session: {
            messages: async () => ({
              data: [
                { info: { role: 'user' }, parts: [{ type: 'text', text: 'implement the export pipeline' }] },
              ],
            }),
          },
        },
      };
      const hooks = await MkSpecGatePlugin.factory(ctx);

      await hooks['experimental.chat.system.transform']({ sessionID }, {});

      fs.mkdirSync(path.join(projectDir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(projectDir, 'src', 'login.ts'), '// placeholder\n');

      for (const tool of ['write', 'edit']) {
        await assert.doesNotReject(
          hooks['tool.execute.before']({ tool, sessionID }, { args: { filePath: 'src/login.ts' } }),
          `${tool} must never deny while SYSTEM_SPEC_GATE_ENFORCE is unset`,
        );
      }
    }));
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// One structured telemetry line per open-gate mutation event, written via the
// shared appendWarningLog/formatSpecGateEvent core helpers.
// ─────────────────────────────────────────────────────────────────────────────

function warningLogPath(projectDir) {
  return path.join(projectDir, '.skilled', 'skills', '.state', 'spec-gate', 'spec-gate-warnings.log');
}

test('WS1 telemetry: a source-file Write with an open gate writes exactly one parseable session|tool|path|decision line', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    await withEnv('AI_SESSION_CHILD', undefined, () => withEnv(
      'SYSTEM_SPEC_GATE_ENFORCE',
      undefined,
      async () => {
        const sessionID = 'telemetry-session';
        const hooks = await MkSpecGatePlugin.factory({ directory: projectDir });

        await hooks['experimental.chat.system.transform']({ prompt: 'implement the export pipeline', sessionID }, {});

        fs.mkdirSync(path.join(projectDir, 'src'), { recursive: true });
        fs.writeFileSync(path.join(projectDir, 'src', 'login.ts'), '// placeholder\n');

        await hooks['tool.execute.before']({ tool: 'write', sessionID }, { args: { filePath: 'src/login.ts' } });

        const logPath = warningLogPath(projectDir);
        assert.ok(fs.existsSync(logPath), 'a structured telemetry line must be written for an open-gate mutation event');
        const lines = fs.readFileSync(logPath, 'utf8').split('\n').filter(Boolean);
        assert.equal(lines.length, 1, 'exactly one line per mutation event');
        assert.ok(lines[0].includes('[system-spec-gate]'));
        const [, payload] = lines[0].split('[system-spec-gate] ');
        const fields = payload.split(' | ');
        assert.equal(fields.length, 5);
        assert.equal(fields[0], 'opencode');
        assert.equal(fields[1], sessionID);
        assert.equal(fields[2], 'write');
        assert.equal(fields[3], 'src/login.ts');
        // enforce is unset, so the decision resolves to advise, but wouldDeny is
        // true underneath -- the telemetry line surfaces the would-deny signal.
        assert.equal(fields[4], 'would-deny');
      },
    ));
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

test('WS1 telemetry: SYSTEM_SPEC_GATE_DISABLED=1 writes no telemetry line at all', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const projectDir = makeProjectDir();
  try {
    await withEnv(DISABLED_ENV, '1', async () => {
      const sessionID = 'telemetry-disabled-session';
      const hooks = await MkSpecGatePlugin.factory({ directory: projectDir });

      await hooks['experimental.chat.system.transform']({ prompt: 'implement the export pipeline', sessionID }, {});

      fs.mkdirSync(path.join(projectDir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(projectDir, 'src', 'login.ts'), '// placeholder\n');

      await hooks['tool.execute.before']({ tool: 'write', sessionID }, { args: { filePath: 'src/login.ts' } });

      assert.equal(fs.existsSync(warningLogPath(projectDir)), false, 'the kill-switch must produce no telemetry at all');
    });
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// A dispatched/child session (AI_SESSION_CHILD=1) is a complete Gate-3 no-op
// through the OpenCode adapter, even with enforce on.
// ─────────────────────────────────────────────────────────────────────────────

test('WS4: AI_SESSION_CHILD=1 never opens, advises, logs, or denies through the OpenCode adapter', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const guardCore = await import(pathToFileURL(path.join(
    __dirname,
    '..',
    '..',
    'skills',
    'system-spec-kit',
    'runtime',
    'hooks',
    'lib',
    'spec-gate',
    'spec-gate-core.mjs',
  )).href);
  const projectDir = makeProjectDir();
  try {
    await withEnv('SYSTEM_SPEC_GATE_ENFORCE', '1', async () => {
      await withEnv('AI_SESSION_CHILD', '1', async () => {
        const sessionID = 'child-session';
        const hooks = await MkSpecGatePlugin.factory({ directory: projectDir });
        const { stateDir } = guardCore.resolveGuardPaths(projectDir);
        const statePath = path.join(stateDir, `${guardCore.sessionStateKey(sessionID)}.json`);
        const warningLogPath = path.join(stateDir, 'spec-gate-warnings.log');

        const output = {};
        await hooks['experimental.chat.system.transform'](
          { prompt: 'implement the export pipeline', sessionID },
          output,
        );
        assert.deepEqual(output.system, [], 'a child must not receive the Gate-3 question');
        assert.equal(fs.existsSync(statePath), false, 'classify must not create child gate state');

        assert.equal(
          guardCore.writeGateStateAtomic(stateDir, sessionID, { status: 'open', askedAtMs: 1 }),
          true,
        );

        fs.mkdirSync(path.join(projectDir, 'src'), { recursive: true });
        fs.writeFileSync(path.join(projectDir, 'src', 'login.ts'), '// placeholder\n');

        await assert.doesNotReject(
          hooks['tool.execute.before']({ tool: 'write', sessionID }, { args: { filePath: 'src/login.ts' } }),
          'a dispatched/child session must remain a complete allow no-op',
        );
        assert.equal(fs.existsSync(warningLogPath), false, 'a child must not emit gate telemetry');
      });
    });
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
  }
});

test('a detected packet binding is announced on the output of the call that bound it', async () => {
  const { default: MkSpecGatePlugin } = await loadPlugin();
  const core = await loadCore();
  const { execFileSync } = require('node:child_process');
  const projectDir = makeProjectDir();
  const mainDir = makeProjectDir();
  try {
    await withEnv('SYSTEM_SPEC_GATE_ENFORCE', undefined, () => withEnv('AI_SESSION_CHILD', undefined, async () => {
      // Detection runs only in a linked worktree, so the project is one.
      const mainGit = (args) => execFileSync('git', args, { cwd: mainDir, stdio: 'ignore' });
      mainGit(['init', '-q', '-b', 'main']);
      fs.mkdirSync(path.join(mainDir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(mainDir, 'src', 'login.ts'), '// placeholder\n');
      mainGit(['add', '-f', '--', '.']);
      mainGit(['-c', 'user.name=Spec Gate Tests', '-c', 'user.email=spec-gate-tests@example.invalid',
        '-c', 'commit.gpgsign=false', 'commit', '-qm', 'init']);
      mainGit(['worktree', 'add', '-q', projectDir, '-b', 'test-wt']);
      const git = (args) => execFileSync('git', args, { cwd: projectDir, stdio: 'ignore' });
      const packet = path.join(projectDir, 'specs', '001-only');
      fs.mkdirSync(packet, { recursive: true });
      fs.writeFileSync(path.join(packet, 'spec.md'), '# Test Spec\n\n| **Status** | Active |\n');
      fs.writeFileSync(path.join(packet, 'description.json'), '{}\n');
      fs.writeFileSync(path.join(packet, 'graph-metadata.json'), '{}\n');
      // A packet changed after the gate opened never binds, so this one predates it.
      const before = new Date(Date.now() - 60_000);
      fs.utimesSync(path.join(packet, 'spec.md'), before, before);
      git(['add', '-f', '--', 'specs']);

      const sessionID = 'bound-notice-session';
      core.classifyIntent({ prompt: 'implement the export pipeline', sessionID, projectDir });
      const hooks = await MkSpecGatePlugin.factory({ directory: projectDir });
      await hooks['tool.execute.before']({ tool: 'write', sessionID }, { args: { filePath: 'src/login.ts' } });
      const output = { output: 'File written.' };
      await hooks['tool.execute.after']({ tool: 'write', sessionID }, output);
      assert.match(output.output, /^File written\.\nSPEC GATE: bound this session to specs\/001-only/);
      const later = { output: 'File written.' };
      await hooks['tool.execute.after']({ tool: 'write', sessionID }, later);
      assert.equal(later.output, 'File written.');
    }));
  } finally {
    fs.rmSync(projectDir, { recursive: true, force: true });
    fs.rmSync(mainDir, { recursive: true, force: true });
  }
});
