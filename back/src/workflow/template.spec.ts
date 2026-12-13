import { evaluate, resolve, type Scope } from "./workflowExecutor.js"; // adjust: wherever resolve/evaluate live
import { Permanent } from "../sdk/errors.js";

const scope: Scope = {
  trigger: { title: "Hello", count: 42, flag: true },
  s1: { id: "abc" }
};

describe("resolve", () => {
  it("keeps the real type when the value is exactly one reference", () => {
    expect(resolve("{{trigger.count}}", scope)).toBe(42);
    expect(resolve("{{trigger.flag}}", scope)).toBe(true);
  });

  it("tolerates whitespace inside the braces", () => {
    expect(resolve("{{ trigger.title }}", scope)).toBe("Hello");
  });

  it("interpolates references inside a longer string", () => {
    expect(resolve("Re: {{trigger.title}} ({{s1.id}})", scope)).toBe(
      "Re: Hello (abc)"
    );
    expect(resolve("n={{trigger.count}}", scope)).toBe("n=42");
  });

  it("walks nested objects and arrays and leaves other values alone", () => {
    expect(
      resolve(
        { a: ["{{s1.id}}", { b: "{{trigger.title}}" }], c: 5, d: null },
        scope
      )
    ).toEqual({ a: ["abc", { b: "Hello" }], c: 5, d: null });
  });

  it("leaves strings without a template untouched", () => {
    expect(resolve("plain text", scope)).toBe("plain text");
    expect(resolve("{ not a template }", scope)).toBe("{ not a template }");
  });

  it("throws Permanent on an unresolved reference", () => {
    expect(() => resolve("{{trigger.nope}}", scope)).toThrow(Permanent);
    expect(() => resolve("{{s9.id}}", scope)).toThrow(Permanent);
    expect(() => resolve("x {{s9.id}} y", scope)).toThrow(Permanent);
  });
});

describe("evaluate", () => {
  it("supports eq, neq and contains", () => {
    expect(
      evaluate({ ref: "trigger.title", op: "eq", value: "Hello" }, scope)
    ).toBe(true);
    expect(
      evaluate({ ref: "trigger.title", op: "eq", value: "Bye" }, scope)
    ).toBe(false);
    expect(
      evaluate({ ref: "trigger.title", op: "neq", value: "Bye" }, scope)
    ).toBe(true);
    expect(
      evaluate({ ref: "trigger.title", op: "contains", value: "ell" }, scope)
    ).toBe(true);
  });

  it('compares as strings, so 42 equals "42"', () => {
    expect(
      evaluate({ ref: "trigger.count", op: "eq", value: "42" }, scope)
    ).toBe(true);
    expect(evaluate({ ref: "trigger.count", op: "eq", value: 42 }, scope)).toBe(
      true
    );
  });

  it("resolves templates inside the compared value", () => {
    expect(
      evaluate({ ref: "s1.id", op: "eq", value: "{{s1.id}}" }, scope)
    ).toBe(true);
  });

  it("throws Permanent when the ref does not exist", () => {
    expect(() =>
      evaluate({ ref: "trigger.nope", op: "eq", value: "x" }, scope)
    ).toThrow(Permanent);
  });
});
