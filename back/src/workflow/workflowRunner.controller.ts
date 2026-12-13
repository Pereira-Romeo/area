import { BadRequestException, Body, Controller, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Req } from "@nestjs/common";
import { z } from "zod";
import { WorkflowRunnerService } from "./workflowRunner.service.js";
import { type AuthenticatedUser, CurrentUser } from "../auth/current-user.decorator.js";

type AuthedReq = { user: { id: number } };

// Manual payloads must match the Outputs type: flat record of string | number | boolean.
const payloadSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean()])
);

@Controller()
export class RunsController {
  constructor(private readonly runner: WorkflowRunnerService) {}

  @Post("workflows/:id/run")
  @HttpCode(202)
  async run(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown
  ) {
    const parsed = payloadSchema.safeParse(body ?? {});
    if (!parsed.success)
      throw new BadRequestException({
        errors: parsed.error.issues.map((i) => i.message)
      });
    const runId = await this.runner.startManualRun(user.id, id, parsed.data);
    return { runId };
  }

  @Get("workflows/:id/runs")
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseIntPipe) id: number
  ) {
    return this.runner.listRuns(user.id, id);
  }

  @Get("runs/:runId")
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param("runId", ParseUUIDPipe) runId: string
  ) {
    return this.runner.getRun(user.id, runId);
  }
}
