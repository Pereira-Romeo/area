// Workflow engine: pure logic. Knows nothing about queues, HTTP or the database (only the two interfaces below).
import { Node, Workflow } from '../validator.js';

export class MissingValue extends Error { constructor(public key: string) { super(`missing value: ${key}`); } }
export class TransientError extends Error {}

/** The outside world (Gmail, Drive...). `key` = `${runId}:${nodeId}`, usable as idempotency key. */
export interface Effects { perform(service: string, reaction: string, params: Record<string, any>, key: string): Promise<Record<string, any>>; }
/** Persists each finished step, so a retried run resumes instead of replaying. */
export interface StepStore {
  getStep(runId: string, nodeId: string): Promise<Record<string, any> | undefined>;
  saveStep(runId: string, nodeId: string, output: Record<string, any>): Promise<void>;
}
export interface StepResult { nodeId: string; status: 'ok' | 'resumed'; output: Record<string, any> }
export interface RunResult { status: 'succeeded' | 'failed'; branch?: 'then' | 'else'; steps: StepResult[]; error?: string }

const TEMPLATE = /\{\{\s*([A-Za-z_]\w*)\.([A-Za-z_]\w*)\s*\}\}/g;
type Ctx = Record<string, Record<string, any>>;

/** Replaces {{ node.key }} by data. One pass, no eval: substituted values are never re-scanned. */
export function substitute(v: any, ctx: Ctx): any {
  if (typeof v === 'string') return v.replace(TEMPLATE, (_, n, k) => {
    const x = ctx[n]?.[k];
    if (x === undefined || x === null) throw new MissingValue(`${n}.${k}`);
    return String(x);
  });
  if (Array.isArray(v)) return v.map((x) => substitute(x, ctx));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, substitute(x, ctx)]));
  return v;
}

function test(c: { ref: string; op: string; value: any }, ctx: Ctx): boolean {
  const [n, k] = c.ref.split('.');
  const v = ctx[n]?.[k];
  if (v === undefined || v === null) throw new MissingValue(c.ref);
  const a = String(v), b = String(c.value);
  return c.op === 'eq' ? a === b : c.op === 'neq' ? a !== b : a.includes(b);
}

/**
 * Failure semantics (documented decision):
 *  - MissingValue (permanent): the run ends `failed`, nothing after it runs, no retry, no rollback of finished steps.
 *  - any other error (transient): thrown to the runner, which retries with backoff. Finished steps are NOT replayed.
 */
export async function runWorkflow(wf: Workflow, payload: Record<string, any>, runId: string, deps: { effects: Effects; store: StepStore }): Promise<RunResult> {
  const ctx: Ctx = { trigger: payload };
  const steps: StepResult[] = [];
  const exec = async (n: Node) => {
    let out = await deps.store.getStep(runId, n.id);
    let status: StepResult['status'] = 'resumed';
    if (!out) {
      const params = substitute(n.params ?? {}, ctx);
      out = await deps.effects.perform(n.service, n.reaction, params, `${runId}:${n.id}`);
      await deps.store.saveStep(runId, n.id, out);
      status = 'ok';
    }
    ctx[n.id] = out;
    steps.push({ nodeId: n.id, status, output: out });
  };
  try {
    for (const n of wf.chain) await exec(n);
    let branch: 'then' | 'else' | undefined;
    if (wf.condition) {
      branch = test(wf.condition.check, ctx) ? 'then' : 'else';
      for (const n of wf.condition[branch]) await exec(n);
    }
    return { status: 'succeeded', branch, steps };
  } catch (e) {
    if (e instanceof MissingValue) return { status: 'failed', steps, error: e.message };
    throw e;
  }
}
