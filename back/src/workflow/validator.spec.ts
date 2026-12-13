import { validate } from "./workflowValidator.js";
import { buildCatalogue } from "../sdk/catalogue.js";
import { Registry } from "../sdk/registry.js";
import type { Node } from "./workflowSchema.js";
import { makeFakeService } from "./test-fakes.js";

const catalogue = buildCatalogue(new Registry([makeFakeService().service]));

type Wf = Parameters<typeof validate>[0];
const wf = (
  nodes: Node[],
  trigger = { service: "fake", action: "manual_start", params: {} }
) => ({ name: "t", trigger, nodes }) as unknown as Wf;

const echo = (id: string, text: string): Node => ({
  id,
  type: "reaction",
  service: "fake",
  reaction: "echo",
  params: { text }
});
const cond = (then: Node[], other: Node[], ref = "trigger.title"): Node => ({
  id: "c1",
  type: "condition",
  check: { ref, op: "eq", value: "x" },
  then,
  else: other
});

const has = (errors: string[], fragment: string) =>
  expect(errors).toEqual(
    expect.arrayContaining([expect.stringContaining(fragment)])
  );

describe("validate", () => {
  it("accepts a valid workflow with references and a condition", () => {
    const errors = validate(
      wf([
        echo("s1", "{{trigger.title}}"),
        cond(
          [echo("t1", "{{s1.text}}")],
          [echo("e1", "{{trigger.title}}")],
          "s1.text"
        )
      ]),
      catalogue
    );
    expect(errors).toEqual([]);
  });

  it("rejects an unknown trigger action and an unknown reaction", () => {
    has(
      validate(
        wf([], { service: "fake", action: "nope", params: {} }),
        catalogue
      ),
      "unknown action fake.nope"
    );
    has(
      validate(
        wf([
          {
            id: "s1",
            type: "reaction",
            service: "fake",
            reaction: "nope",
            params: {}
          }
        ]),
        catalogue
      ),
      "unknown reaction fake.nope"
    );
  });

  it("rejects references to unknown nodes or unpublished keys", () => {
    has(
      validate(wf([echo("s1", "{{s9.text}}")]), catalogue),
      `'s9' is not an earlier node`
    );
    has(
      validate(wf([echo("s1", "{{trigger.zzz}}")]), catalogue),
      `does not publish 'zzz'`
    );
  });

  it("rejects malformed references", () => {
    has(
      validate(wf([echo("s1", "{{trigger}}")]), catalogue),
      "malformed reference"
    );
  });

  it("rejects duplicate node ids, including inside branches", () => {
    has(
      validate(wf([echo("s1", "a"), echo("s1", "b")]), catalogue),
      "duplicate id"
    );
    has(
      validate(wf([echo("s1", "a"), cond([echo("s1", "b")], [])]), catalogue),
      "duplicate id"
    );
  });

  it("rejects a node that references its own output", () => {
    has(
      validate(wf([echo("s1", "{{s1.text}}")]), catalogue),
      `'s1' is not an earlier node`
    );
  });

  it("rejects references across branches", () => {
    has(
      validate(
        wf([cond([echo("t1", "a")], [echo("e1", "{{t1.text}}")])]),
        catalogue
      ),
      `'t1' is not an earlier node`
    );
  });

  it("rejects references to a branch node from after the condition", () => {
    has(
      validate(
        wf([cond([echo("t1", "a")], []), echo("s2", "{{t1.text}}")]),
        catalogue
      ),
      `'t1' is not an earlier node`
    );
  });

  it("validates the condition check reference", () => {
    has(
      validate(wf([cond([], [], "s9.text")]), catalogue),
      `'s9' is not an earlier node`
    );
  });
});
