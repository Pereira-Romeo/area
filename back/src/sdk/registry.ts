import type { ActionDef, ReactionDef, ServiceDef } from './types.js';
import { z } from 'zod';
import { serviceDefSchema } from './registrySchema.js';
import { $ZodIssue } from 'zod/v4/core';

export class RegistryError extends Error { }

export class Registry {
  private readonly services = new Map<string, ServiceDef>();

  constructor(services: ServiceDef[]) {
    const issues: string[] = [];
    for (const s of services) {
      this.check(s).forEach((val) => {issues.push(JSON.stringify(val))});
      if (this.services.has(s.id)) issues.push(`duplicate service id: ${s.id}`);
      this.services.set(s.id, s);
    }
    if (issues.length !== 0) {
      issues.forEach((val) => {console.log(val)})
      throw new RegistryError(`One or more errors occurred when validating services. Please fix them before retrying.`);
    }
  }

  list(): ServiceDef[] { return [...this.services.values()]; }
  getService(id: string): ServiceDef | undefined { return this.services.get(id); }
  getAction(serviceId: string, id: string): ActionDef | undefined {
    return this.services.get(serviceId)?.actions.find((a) => a.id === id);
  }
  getReaction(serviceId: string, id: string): ReactionDef | undefined {
    return this.services.get(serviceId)?.reactions.find((r) => r.id === id);
  }

  private check(s: ServiceDef): $ZodIssue[] {
    try {
      serviceDefSchema.parse(s)
    } catch (e) {
      if (e instanceof z.ZodError)
        return e.issues;
    }
    return [];
  };
}
