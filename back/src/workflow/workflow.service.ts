import { BadRequestException, Inject, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { and, desc, eq } from "drizzle-orm";
import { DRIZZLE, type Database } from "../db/db.module.js";
import { workflows } from "../db/schema.js";
import { createWorkflowInputSchema, WorkflowInput, type WorkflowDef } from "./workflowSchema.js";
import { validate } from "./workflowValidator.js";
import type { Catalogue } from "../sdk/catalogueSchema.js";
import { CATALOGUE } from "../catalogue/catalogue.controller.js";

@Injectable()
export class WorkflowsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(CATALOGUE) private readonly catalogue: Catalogue
  ) {}

  /** Shape check (Zod) then registry/reference check (validate). Throws HTTP errors. */
  private parseAndValidate(body: unknown): WorkflowInput {
    const parsed = createWorkflowInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        errors: parsed.error.issues.map(
          (i) => `${i.path.join(".") || "<root>"}: ${i.message}`
        )
      });
    }
    const errors = validate(parsed.data, this.catalogue);
    if (errors.length) throw new UnprocessableEntityException({ errors });
    return parsed.data;
  }

  async create(userId: number, body: unknown) {
    const wf = this.parseAndValidate(body);
    const [row] = await this.db
      .insert(workflows)
      .values({
        userId,
        name: wf.name,
        trigger: { ...wf.trigger, params: wf.trigger.params ?? {} },
        nodes: wf.nodes,
        enabled: false // always created disabled; enabling is explicit
      })
      .returning();
    return row;
  }

  list(userId: number) {
    return this.db
      .select()
      .from(workflows)
      .where(eq(workflows.userId, userId))
      .orderBy(desc(workflows.createdAt));
  }

  async get(userId: number, id: number) {
    const [row] = await this.db
      .select()
      .from(workflows)
      .where(and(eq(workflows.id, id), eq(workflows.userId, userId)));
    if (!row) throw new NotFoundException(`Workflow ${id} not found`);
    return row;
  }

  async update(userId: number, id: number, body: unknown) {
    await this.get(userId, id);
    const wf = this.parseAndValidate(body);
    const [row] = await this.db
      .update(workflows)
      .set({
        name: (body as { name: string }).name,
        trigger: { ...wf.trigger, params: wf.trigger.params ?? {} },
        nodes: wf.nodes,
        enabled: false,
        updatedAt: new Date()
      })
      .where(and(eq(workflows.id, id), eq(workflows.userId, userId)))
      .returning();
    return row;
  }

  async setEnabled(userId: number, id: number, enabled: boolean) {
    const row = await this.get(userId, id);
    if (enabled) {
      // Re-validate: the catalogue may have changed since the workflow was saved.
      const errors = validate(
        { trigger: row.trigger, nodes: row.nodes } as WorkflowInput,
        this.catalogue
      );
      if (errors.length) throw new UnprocessableEntityException({ errors });
      // Later: subscribe webhook / schedule poll
    } else {
      // Later: unsubscribe webhook / stop poll
    }
    const [updated] = await this.db
      .update(workflows)
      .set({ enabled, updatedAt: new Date() })
      .where(eq(workflows.id, id))
      .returning();
    return updated;
  }

  async remove(userId: number, id: number) {
    await this.setEnabled(userId, id, false).catch(() => undefined); // best-effort cleanup
    await this.db
      .delete(workflows)
      .where(and(eq(workflows.id, id), eq(workflows.userId, userId)));
  }
}
