import { WorkflowExecutor } from "./workflowExecutor.js"; // adjust path
import { Registry } from "../sdk/registry.js";
import { Permanent, RateLimited, Transient } from "../sdk/errors.js";
import type { ConnectorContext, Outputs, ServiceDef, WorkflowEvent } from "../sdk/types.js";
import type { Node, WorkflowDef } from "./workflowSchema.js";
import { makeFakeService } from "./test-fakes.js";

const wfOf = (nodes: Node[]): WorkflowDef =>
  ({
    id: 1,
    userId: 7,
    enabled: true,
    name: "test",
    trigger: { service: "fake", action: "manual_start", params: {} },
    nodes
  }) as WorkflowDef;

const echo = (id: string, text: string): Node => ({
  id,
  type: "reaction",
  service: "fake",
  reaction: "echo",
  params: { text }
});
const flaky = (id: string): Node => ({
  id,
  type: "reaction",
  service: "fake",
  reaction: "flaky",
  params: {}
});
const event = (payload: Outputs): WorkflowEvent => ({ id: "e1", payload });

function setup() {
  const fake = makeFakeService();
  const makeContext = vi.fn(
    async (
      userId: number,
      _auth: ServiceDef["auth"],
      signal: AbortSignal
    ): Promise<ConnectorContext> => ({
      userId,
      signal,
      http: { fetch: vi.fn() as any }
    })
  );
  const executor = new WorkflowExecutor(
    new Registry([fake.service]),
    makeContext
  );
  const run = (
    nodes: Node[],
    payload: Outputs = {},
    signal = new AbortController().signal
  ) => executor.run(wfOf(nodes), event(payload), "run1", signal);
  return { fake, executor, makeContext, run };
}

describe("WorkflowExecutor: sequencing and templates", () => {
  it("runs nodes in order and feeds outputs into later params", async () => {
    const { run } = setup();
    const scope = await run(
      [echo("s1", "Hi {{trigger.title}}"), echo("s2", "{{s1.text}}!")],
      { title: "Bob" }
    );
    expect(scope.s1).toEqual({ text: "Hi Bob" });
    expect(scope.s2).toEqual({ text: "Hi Bob!" });
    expect(Object.keys(scope)).toEqual(["trigger", "s1", "s2"]); // execution order
  });

  it("passes real types through whole references (number stays number)", async () => {
    const { run, fake } = setup();
    await run(
      [
        {
          id: "s1",
          type: "reaction",
          service: "fake",
          reaction: "sink_number",
          params: { n: "{{trigger.count}}" }
        }
      ],
      { count: 42 }
    );
    expect(fake.calls[0].params).toEqual({ n: 42 });
  });

  it("uses runId:nodeId as the idempotency key", async () => {
    const { run, fake } = setup();
    await run([echo("s1", "a"), echo("s2", "b")]);
    expect(fake.calls.map((c) => c.key)).toEqual(["run1:s1", "run1:s2"]);
  });

  it("creates one context per service, with that service's auth", async () => {
    const { run, makeContext } = setup();
    const signal = new AbortController().signal;
    await run([echo("s1", "a"), echo("s2", "b")], {}, signal);
    expect(makeContext).toHaveBeenCalledTimes(1);
    expect(makeContext).toHaveBeenCalledWith(7, { type: "none" }, signal);
  });
});

describe("WorkflowExecutor: conditions", () => {
  const cond = (then: Node[], other: Node[]): Node => ({
    id: "c1",
    type: "condition",
    check: { ref: "trigger.title", op: "eq", value: "hello" },
    then,
    else: other
  });

  it("runs only the then-branch when the check passes", async () => {
    const { run } = setup();
    const scope = await run([cond([echo("t1", "yes")], [echo("e1", "no")])], {
      title: "hello"
    });
    expect(scope).toHaveProperty("t1");
    expect(scope).not.toHaveProperty("e1");
  });

  it("runs only the else-branch when the check fails", async () => {
    const { run } = setup();
    const scope = await run([cond([echo("t1", "yes")], [echo("e1", "no")])], {
      title: "other"
    });
    expect(scope).toHaveProperty("e1");
    expect(scope).not.toHaveProperty("t1");
  });

  it("lets a branch use outputs from before the condition", async () => {
    const { run } = setup();
    const scope = await run(
      [echo("s1", "x"), cond([echo("t1", "{{s1.text}}!")], [])],
      { title: "hello" }
    );
    expect(scope.t1).toEqual({ text: "x!" });
  });
});

describe("WorkflowExecutor: permanent failures", () => {
  it("throws Permanent for an unknown reaction", async () => {
    const { run } = setup();
    await expect(
      run([
        {
          id: "s1",
          type: "reaction",
          service: "fake",
          reaction: "nope",
          params: {}
        }
      ])
    ).rejects.toBeInstanceOf(Permanent);
  });

  it("throws Permanent for params that fail the Zod schema, without executing", async () => {
    const { run, fake } = setup();
    await expect(
      run([
        {
          id: "s1",
          type: "reaction",
          service: "fake",
          reaction: "echo",
          params: { text: 123 }
        }
      ])
    ).rejects.toBeInstanceOf(Permanent);
    expect(fake.calls).toHaveLength(0);
  });

  it("throws Permanent for an unresolved reference, without executing", async () => {
    const { run, fake } = setup();
    await expect(
      run([echo("s1", "{{trigger.missing}}")])
    ).rejects.toBeInstanceOf(Permanent);
    expect(fake.calls).toHaveLength(0);
  });
});

describe("WorkflowExecutor: retries (fake timers)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("retries Transient errors until success, with a stable idempotency key", async () => {
    const { run, fake } = setup();
    fake.state.failures = 2;
    const p = run([flaky("s1")]);
    await vi.advanceTimersByTimeAsync(10_000);
    const scope = await p;
    expect(fake.state.attempts).toBe(3);
    expect(scope.s1).toEqual({ ok: true });
    expect(fake.calls.map((c) => c.key)).toEqual([
      "run1:s1",
      "run1:s1",
      "run1:s1"
    ]);
  });

  it("gives up after 4 attempts", async () => {
    const { run, fake } = setup();
    fake.state.failures = 99;
    const assertion = expect(run([flaky("s1")])).rejects.toBeInstanceOf(
      Transient
    );
    await vi.advanceTimersByTimeAsync(60_000);
    await assertion;
    expect(fake.state.attempts).toBe(4);
  });

  it("does not retry Permanent errors", async () => {
    const { run, fake } = setup();
    fake.state.failures = 99;
    fake.state.error = () => new Permanent("nope");
    await expect(run([flaky("s1")])).rejects.toBeInstanceOf(Permanent);
    expect(fake.state.attempts).toBe(1);
  });

  it("waits for retryAfterSec on RateLimited", async () => {
    const { run, fake } = setup();
    fake.state.failures = 1;
    fake.state.error = () => new RateLimited("slow down", 5);
    const p = run([flaky("s1")]);
    await vi.advanceTimersByTimeAsync(4_999);
    expect(fake.state.attempts).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    await p;
    expect(fake.state.attempts).toBe(2);
  });

  it("stops waiting when the signal aborts mid-retry", async () => {
    const { run, fake } = setup();
    fake.state.failures = 99;
    const controller = new AbortController();
    const assertion = expect(
      run([flaky("s1")], {}, controller.signal)
    ).rejects.toThrow("stop");
    await vi.advanceTimersByTimeAsync(100);
    controller.abort(new Error("stop"));
    await assertion;
    expect(fake.state.attempts).toBe(1);
  });

  it("does not hang when the signal is already aborted", async () => {
    const { run, fake } = setup();
    fake.state.failures = 1;
    const controller = new AbortController();
    controller.abort(new Error("stop"));
    await expect(run([flaky("s1")], {}, controller.signal)).rejects.toThrow(
      "stop"
    );
  });
});
