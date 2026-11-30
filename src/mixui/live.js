// Phase 03.2 · the turn loop of "Intention & Mix" for a connected model.
//
// PREPARED, NOT RUN WITH A MODEL IN THIS PHASE. It is reached only when the page's provider is live, which needs the local
// server to have been switched on by its owner (AI_LIVE_ENABLED=true and a key in the server's own environment). That has not
// happened: every run of this file so far used a scripted TEST FIXTURE in the local harness (?harness=fixture on 127.0.0.1),
// which is labelled "Test fixture · not AI" wherever its output is shown.
//
//   your words + a summary of the scope ─▶ local server ─▶ reply with tool calls ─▶ the page answers each call from the real
//   session (src/mix/tools.js, the same operations the buttons use) ─▶ next round            at most MAX_ROUNDS rounds
//
// What a tool call can do here: read; hand in complete mixes (they appear as proposals, checked by the engine, not kept);
// prepare a PREVIEW of a change. Nothing in this file applies a change, keeps a mix or accepts a statement: those stay with
// the user's Apply, Add to palette and Accept. The page sends no key, no model name, no tool list and no system text; the
// server declares the tools of the step from its own allowlist (tools/ai_backend/tool_schemas.json, step "mix").
import { runMixTool, MODEL_TOOLS, summaryForModel, MixError } from '../mix/index.js';
import { AiError } from '../design/provider.js';

export const MIX_MAX_ROUNDS = 4;             // rounds of one turn (the local server enforces its own cap as well)
export const MIX_MAX_CALLS_PER_REPLY = 12;   // tool calls answered from one reply; the rest are reported as not run
export const MIX_MAX_RESULT_CHARS = 40000;   // one tool result sent back
export const MIX_MAX_ROUND_CHARS = 56000;    // all results of one round together: the local server accepts a body of 64 KB by default
const NAMES = new Set(MODEL_TOOLS.map((t) => t.name)), PROPOSE = new Set(MODEL_TOOLS.filter((t) => t.kind === 'propose').map((t) => t.name));

// What travels with the first round: the target of the bar and the scope summary the engine already builds for a model.
// No plant knowledge, no palette contents, no other session data: a model asks for those with the reading tools.
export function mixContextForModel(session) {
  const t = session.target(), ctx = session.context(), m = t.mixId ? session.mix(t.mixId) : null;
  return { schema: 'planting-intelligence/mix-turn-context', step: 'mix', target: { level: t.level, mixId: t.mixId || null, memberId: t.memberId || null, revision: m ? m.revision : null },
    scope: ctx.ok ? summaryForModel(ctx) : { unavailable: true, reason: 'no bed in the scope' }, palette: session.palette.map((id) => { const x = session.mix(id); return { mixId: id, name: x.name, revision: x.revision, readiness: x.validation ? x.validation.readiness : null }; }),
    proposalsShown: session.proposals.map((x) => ({ mixId: x.id, name: x.name })) };
}

// One turn. Returns what happened; throws AiError when nothing could be sent or the rounds ran out. The session is changed
// only by what the tools themselves do (an interpretation taken, proposals shown): never a kept mix, never an applied edit.
// A turn that stops early may already have shown proposals: the error carries what happened so far (`partial`), so that the
// page never says "nothing happened" over mixes that are on the board.
export async function runMixTurn({ provider, session, text, sessionId, turnId }) {
  const out = { rounds: 0, stop: null, message: null, calls: [], rejected: [], proposalsTaken: false, previews: [], fixture: provider.describe().backend === 'fixture' };
  let body = { sessionId, turnId, step: 'mix', text, context: mixContextForModel(session) };
  try { return await rounds(); } catch (e) { e.partial = out; throw e; }
  async function rounds() { for (let round = 1; ; round++) {
    if (round > MIX_MAX_ROUNDS) throw new AiError('ROUND_LIMIT', `The turn was stopped after ${MIX_MAX_ROUNDS} rounds without a final answer.`);
    const reply = await provider.send(body); out.rounds = round; out.stop = reply.stop; if (reply.message) out.message = String(reply.message).slice(0, 1200);
    for (const r of reply.rejectedCalls || []) out.rejected.push({ name: r.name, code: r.code, by: 'server' });
    if (reply.stop === 'refusal') throw new AiError('REFUSED', out.message || 'The model declined this request.');
    if (reply.stop === 'max_tokens') throw new AiError('TRUNCATED', 'The answer was cut off before it was complete.');
    if (reply.stop !== 'tool_use') return out;
    const results = []; let left = MIX_MAX_ROUND_CHARS;
    for (const [i, c] of reply.toolCalls.entries()) {
      let ok = true, content;
      if (i >= MIX_MAX_CALLS_PER_REPLY) { ok = false; content = { error: { code: 'TOO_MANY_CALLS', message: `at most ${MIX_MAX_CALLS_PER_REPLY} tool calls are answered from one reply` } }; }
      else if (!NAMES.has(c.name)) { ok = false; content = { error: { code: 'NO_TOOL', message: 'this step has no tool with that name' } }; }   // the page checks again, whatever the server let through
      else {
        try {
          content = await runMixTool(session, c.name, c.arguments || {});
          const size = JSON.stringify(content).length, big = size > MIX_MAX_RESULT_CHARS || size > left;
          if (c.name === 'submitMixProposal') { out.proposalsTaken = true; if (big) content = { taken: true, kept: false, proposals: session.proposals.map((m) => ({ mixId: m.id, name: m.name })), note: 'the full answer was left out for size; read a mix with readMix' }; }   // the mixes ARE shown: never report that as a failure
          else if (big) { ok = false; content = { error: { code: 'RESULT_TOO_LARGE', message: size > MIX_MAX_RESULT_CHARS ? 'the result is too large; ask for something narrower' : 'the results of this round are too large together; ask for this one again in the next round' } }; }
          else if (PROPOSE.has(c.name) && c.name !== 'submitInterpretation' && content && content.ok !== false) {
            // a preview the user can look at and apply or discard: the turn the tool built, or the edit as it was asked for
            const a = c.arguments || {}, turn = content.turn || (c.name === 'previewMixEdit' ? { mixId: a.mixId, edit: a.edit, expectRevision: a.expectRevision ?? null } : null);
            if (turn) out.previews.push({ tool: c.name, turn: { ...turn, label: turn.label || c.name } });
          }
        } catch (e) { if (!(e instanceof MixError)) throw e; ok = false; content = { error: { code: e.code, message: e.message } }; }
      }
      if (!ok) out.rejected.push({ name: c.name, code: content.error.code, by: 'page' });
      left -= JSON.stringify(content).length; out.calls.push({ name: c.name, ok }); results.push({ toolUseId: c.id || null, name: c.name, ok, content });
    }
    body = { sessionId, turnId, step: 'mix', toolResults: results };
  } }
}
