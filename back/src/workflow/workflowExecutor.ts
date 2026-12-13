import { Registry } from "../sdk/registry.js";
import { WorkflowEvent, ConnectorContext, ServiceDef } from "../sdk/types.js";
import { Check, WorkflowDef } from "./workflowSchema.js";
import { Outputs } from "../sdk/types.js";
import { ConnectorError, Permanent, RateLimited } from "../sdk/errors.js";
import { Node } from "./workflowSchema.js";

export type Scope = Record<string, Outputs>;

const WHOLE = /^\{\{\s*([\w.]+)\s*\}\}$/;
const PART = /\{\{\s*([\w.]+)\s*\}\}/g;

function lookup(path: string, scope: Scope): unknown {
  const v = path.split(".").reduce<any>((o, k) => o?.[k], scope);
  if (v === undefined) throw new Permanent(`Unresolved reference "${path}"`);
  return v;
}

export function resolve(value: unknown, scope: Scope): unknown {
  if (typeof value === "string") {
    const whole = value.match(WHOLE);
    if (whole) return lookup(whole[1], scope);
    return value.replace(PART, (_, p) => String(lookup(p, scope)));
  }
  if (Array.isArray(value)) return value.map((v) => resolve(v, scope));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, resolve(v, scope)])
    );
  return value;
}

export function evaluate(check: Check, scope: Scope): boolean {
  const left = String(lookup(check.ref, scope));
  const right = String(resolve(check.value, scope));
  switch (check.op) {
    case "eq":
      return left === right;
    case "neq":
      return left !== right;
    case "contains":
      return left.includes(right);
  }
}

export class WorkflowExecutor {
  constructor(
    private registry: Registry,
    private makeContext: (
      userId: number,
      auth: ServiceDef["auth"],
      signal: AbortSignal
    ) => Promise<ConnectorContext>
  ) {}

  async run(
    wf: WorkflowDef,
    event: WorkflowEvent,
    runId: string,
    signal: AbortSignal
  ) {
    const scope: Scope = { trigger: event.payload };
    const ctxs = new Map<string, Promise<ConnectorContext>>();
    const ctxFor = (serviceId: string) => {
      if (!ctxs.has(serviceId)) {
        const auth = this.registry.getService(serviceId)!.auth;
        ctxs.set(serviceId, this.makeContext(wf.userId, auth, signal));
      }
      return ctxs.get(serviceId)!;
    };
    await this.runSequence(wf.nodes, scope, ctxFor, runId, signal);
    return scope;
  }

  private async runSequence(
    nodes: Node[],
    scope: Scope,
    ctxFor: (serviceId: string) => Promise<ConnectorContext>,
    runId: string,
    signal: AbortSignal
  ) {
    for (const node of nodes) {
      if (node.type === "condition") {
        const branch = evaluate(node.check, scope) ? node.then : node.else;
        await this.runSequence(branch, scope, ctxFor, runId, signal);
        continue;
      }
      const reaction = this.registry.getReaction(node.service, node.reaction);
      if (!reaction)
        throw new Permanent(
          `Unknown reaction ${node.service}.${node.reaction}`
        );
      const parsed = reaction.params.safeParse(resolve(node.params, scope));
      if (!parsed.success)
        throw new Permanent(
          `Invalid params for ${node.id}: ${parsed.error.message}`
        );
      const ctx = await ctxFor(node.service);
      scope[node.id] = await this.withRetry(
        () => reaction.execute(ctx, parsed.data, `${runId}:${node.id}`),
        signal
      );
    }
  }

  private async withRetry<T>(
    fn: () => Promise<T>,
    signal: AbortSignal,
    max = 4
  ): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await fn();
      } catch (e) {
        if (!(e instanceof ConnectorError) || !e.retryable || attempt >= max)
          throw e;
        const delayMs =
          e instanceof RateLimited && e.retryAfterSec
            ? e.retryAfterSec * 1000
            : Math.min(30_000, 500 * 2 ** attempt);
        await sleep(delayMs, signal);
      }
    }
  }
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const onAbort = () => {
      clearTimeout(t);
      reject(signal.reason);
    };
    const t = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
