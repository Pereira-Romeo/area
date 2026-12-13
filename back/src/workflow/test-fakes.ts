import { z } from "zod";
import { defineService, type ServiceDef } from "../sdk/types.js";
import { Transient } from "../sdk/errors.js";

export interface FakeCall {
  reaction: string;
  params: unknown;
  key: string;
}

const str = (description: string) => ({ type: "string" as const, description });
const num = (description: string) => ({ type: "number" as const, description });
const bool = (description: string) => ({
  type: "boolean" as const,
  description
});

/** An in-memory service: one manual action and three reactions, with knobs to simulate failures. */
export function makeFakeService(auth: ServiceDef["auth"] = { type: "none" }) {
  const calls: FakeCall[] = [];
  const state = {
    failures: 0, // how many times `flaky` fails before it succeeds
    attempts: 0, // how many times `flaky` was called
    error: (): Error => new Transient("boom") // what `flaky` throws while failing
  };

  const service = defineService({
    id: "fake",
    name: "Fake",
    description: "Test service",
    auth,
    actions: [
      {
        id: "manual_start",
        name: "Start",
        description: "",
        kind: "manual",
        params: z.object({}),
        outputs: { title: str("Title"), count: num("Count") }
      }
    ],
    reactions: [
      {
        id: "echo",
        name: "Echo",
        description: "",
        params: z.object({ text: z.string() }),
        outputs: { text: str("Echoed text") },
        execute: async (_ctx, p, key) => {
          calls.push({ reaction: "echo", params: p, key });
          return { text: p.text };
        }
      },
      {
        id: "sink_number",
        name: "Sink number",
        description: "",
        params: z.object({ n: z.number() }),
        outputs: { n: num("The number") },
        execute: async (_ctx, p, key) => {
          calls.push({ reaction: "sink_number", params: p, key });
          return { n: p.n };
        }
      },
      {
        id: "flaky",
        name: "Flaky",
        description: "",
        params: z.object({}),
        outputs: { ok: bool("Always true") },
        execute: async (_ctx, p, key) => {
          calls.push({ reaction: "flaky", params: p, key });
          state.attempts++;
          if (state.attempts <= state.failures) throw state.error();
          return { ok: true };
        }
      }
    ]
  });

  return { service, calls, state };
}
