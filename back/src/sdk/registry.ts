import type { ActionDef, ReactionDef, ServiceDef } from "./types.js";
import { z } from "zod";
import { FormattedValidationIssue, formatZodIssues, serviceDefSchema } from "./registrySchema.js";

export class RegistryError extends Error {
  readonly issues: FormattedValidationIssue[];
  constructor(issues: FormattedValidationIssue[]) {
    super(`one or more invalid service definitions`);
    this.issues = issues;
  }
}

export class Registry {
  private readonly services = new Map<string, ServiceDef>();

  constructor(services: ServiceDef[]) {
    const issues: FormattedValidationIssue[] = [];
    for (const [i, s] of services.entries()) {
      const currissues = this.check(s);
      if (currissues.length === 0) {
        if (this.services.has(s.id))
          issues.push({
            code: `custom`,
            message: `duplicate service id: ${s.id}`,
            path: `services.${i}`
          });
        this.services.set(s.id, s);
      } else issues.push(...currissues);
    }
    if (issues.length !== 0) throw new RegistryError(issues);
  }

  list(): ServiceDef[] {
    return [...this.services.values()];
  }
  getService(id: string): ServiceDef | undefined {
    return this.services.get(id);
  }
  getAction(serviceId: string, id: string): ActionDef | undefined {
    return this.services.get(serviceId)?.actions.find((a) => a.id === id);
  }
  getReaction(serviceId: string, id: string): ReactionDef | undefined {
    return this.services.get(serviceId)?.reactions.find((r) => r.id === id);
  }

  private check(s: ServiceDef): FormattedValidationIssue[] {
    try {
      serviceDefSchema.parse(s);
    } catch (e) {
      if (e instanceof z.ZodError) return formatZodIssues(e, s.id);
    }
    return [];
  }
}
