import { Inject, Injectable, Logger, NotFoundException, OnApplicationShutdown } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { DRIZZLE, type Database } from "../db/db.module.js";
import { workflowRuns, workflows } from "../db/schema.js";
import { WorkflowsService } from "./workflow.service.js";
import type { WorkflowExecutor } from "./workflowExecutor.js";
import type { WorkflowDef } from "./workflowSchema.js";
import type { Outputs, WorkflowEvent } from "../sdk/types.js";

export const EXECUTOR = Symbol("EXECUTOR");

@Injectable()
export class WorkflowRunnerService implements OnApplicationShutdown {
  private readonly log = new Logger(WorkflowRunnerService.name);
  private readonly inFlight = new Map<string, AbortController>();

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(EXECUTOR) private readonly executor: WorkflowExecutor,
    private readonly workflows: WorkflowsService
  ) {}

  /**
   * Inserts the run row, then executes in the background.
   * Returns the run id immediately so the HTTP request never waits on third-party APIs.
   * This is also the function a future poll/webhook trigger will call (with a real event).
   */
  async startRun(
    userId: number,
    workflowId: number,
    event: WorkflowEvent
  ): Promise<string> {
    const row = await this.workflows.get(userId, workflowId); // ownership check + 404

    const [run] = await this.db
      .insert(workflowRuns)
      .values({
        workflowId,
        eventId: event.id,
        status: "running",
        startedAt: new Date()
      })
      .onConflictDoNothing() // unique (workflowId, eventId) → duplicate events are ignored
      .returning({ id: workflowRuns.id });
    if (!run)
      throw new Error(
        `Event ${event.id} already processed for workflow ${workflowId}`
      );

    const wf = {
      id: row.id,
      userId: row.userId,
      enabled: row.enabled,
      trigger: row.trigger,
      nodes: row.nodes
    } as WorkflowDef;

    void this.execute(wf, event, run.id); // fire and forget; execute() never throws
    return run.id;
  }

  async startManualRun(userId: number, workflowId: number, payload: Outputs) {
    return this.startRun(userId, workflowId, { id: randomUUID(), payload });
  }

  private async execute(wf: WorkflowDef, event: WorkflowEvent, runId: string) {
    const controller = new AbortController();
    this.inFlight.set(runId, controller);
    try {
      const scope = await this.executor.run(
        wf,
        event,
        runId,
        controller.signal
      );
      await this.finish(runId, {
        status: "succeeded",
        steps: Object.entries(scope).map(([id, outputs]) => ({ id, outputs })) // execution order, trigger first
      });
    } catch (e) {
      const err = e as Error;
      await this.finish(runId, {
        status: "failed",
        error: `${err.constructor.name}: ${err.message}`
      }).catch((dbErr) =>
        this.log.error(`Could not record failure of run ${runId}`, dbErr)
      );
      // Later: if (e instanceof ReauthRequired) → flag the connection + disable the workflow here.
    } finally {
      this.inFlight.delete(runId);
    }
  }

  private finish(
    runId: string,
    patch: Partial<typeof workflowRuns.$inferInsert>
  ) {
    return this.db
      .update(workflowRuns)
      .set({ ...patch, finishedAt: new Date() })
      .where(eq(workflowRuns.id, runId));
  }

  async getRun(userId: number, runId: string) {
    const [row] = await this.db
      .select({ run: workflowRuns })
      .from(workflowRuns)
      .innerJoin(workflows, eq(workflows.id, workflowRuns.workflowId))
      .where(and(eq(workflowRuns.id, runId), eq(workflows.userId, userId)));
    if (!row) throw new NotFoundException(`Run ${runId} not found`);
    return row.run;
  }

  async listUserRuns(userId: number, limit = 50, offset = 0) {
    return this.db
      .select({
        id: workflowRuns.id,
        workflowId: workflowRuns.workflowId,
        workflowName: workflows.name,
        status: workflowRuns.status,
        error: workflowRuns.error,
        startedAt: workflowRuns.startedAt,
        finishedAt: workflowRuns.finishedAt
        // `steps` is left out on purpose: it can be large, so the list stays light
      })
      .from(workflowRuns)
      .innerJoin(workflows, eq(workflows.id, workflowRuns.workflowId))
      .where(eq(workflows.userId, userId))
      .orderBy(sql`${workflowRuns.startedAt} desc nulls last`)
      .limit(limit)
      .offset(offset);
  }

  async listRuns(userId: number, workflowId: number) {
    await this.workflows.get(userId, workflowId); // ownership check
    return this.db
      .select()
      .from(workflowRuns)
      .where(eq(workflowRuns.workflowId, workflowId))
      .orderBy(desc(workflowRuns.startedAt))
      .limit(50);
  }

  /** Abort in-flight runs; each one's catch block above records it as failed. */
  onApplicationShutdown() {
    for (const c of this.inFlight.values())
      c.abort(new Error("Server shutting down"));
  }
}
