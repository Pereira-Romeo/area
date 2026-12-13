import { Check } from "./workflowSchema.js";
import { Permanent } from "../sdk/errors.js";
import { Outputs } from "../sdk/types.js";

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
