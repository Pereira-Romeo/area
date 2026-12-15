import { BadRequestException, Body, Controller, DefaultValuePipe, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { z } from "zod";
import { WorkflowRunnerService } from "./workflowRunner.service.js";
import { type AuthenticatedUser, CurrentUser } from "../auth/current-user.decorator.js";
import { registry } from "../openapi.js";
import { listUserRunsQuerySchema, manualRunPayloadSchema, payloadSchema, runIdParamSchema, startRunResponseSchema, userRunSummarySchema, workflowIdParamSchema, workflowRunSchema } from "./workflowSchema.js";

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

  @Get("runs")
  listAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query("limit", new DefaultValuePipe(50), ParseIntPipe) limit: number,
    @Query("offset", new DefaultValuePipe(0), ParseIntPipe) offset: number
  ) {
    return this.runner.listUserRuns(
      user.id,
      Math.min(Math.max(limit, 1), 100),
      Math.max(offset, 0)
    );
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

registry.registerPath({
  method: "post",
  path: "/workflows/{id}/run",
  tags: ["Runs"],
  summary: "Start a manual workflow run",
  request: {
    params: workflowIdParamSchema,
    body: {
      required: false,
      content: {
        "application/json": { schema: manualRunPayloadSchema }
      }
    }
  },
  responses: {
    202: {
      description: "Manual run accepted and queued/started",
      content: { "application/json": { schema: startRunResponseSchema } }
    },
    400: {
      description:
        "Invalid workflow ID or invalid payload (non-flat or unsupported value type)"
    },
    401: { description: "Unauthorized" },
    404: { description: "Workflow not found" }
  }
});

registry.registerPath({
  method: "get",
  path: "/runs",
  tags: ["Runs"],
  summary: "List recent runs across all workflows for the current user",
  description:
    "Returns lightweight run summaries ordered by startedAt descending (nulls last). Excludes step execution details.",
  request: {
    query: listUserRunsQuerySchema
  },
  responses: {
    200: {
      description: "Paginated list of user workflow run summaries",
      content: {
        "application/json": {
          schema: z.array(userRunSummarySchema)
        }
      }
    },
    400: { description: "Invalid query parameters (limit or offset)" },
    401: { description: "Unauthorized" }
  }
});

registry.registerPath({
  method: "get",
  path: "/workflows/{id}/runs",
  tags: ["Runs"],
  summary: "List runs for a workflow",
  request: { params: workflowIdParamSchema },
  responses: {
    200: {
      description: "Runs associated with the workflow",
      content: { "application/json": { schema: z.array(workflowRunSchema) } }
    },
    400: { description: "Invalid workflow ID" },
    401: { description: "Unauthorized" },
    404: { description: "Workflow not found" }
  }
});

registry.registerPath({
  method: "get",
  path: "/runs/{runId}",
  tags: ["Runs"],
  summary: "Get details for a specific workflow run",
  request: { params: runIdParamSchema },
  responses: {
    200: {
      description: "Workflow run details",
      content: { "application/json": { schema: workflowRunSchema } }
    },
    400: { description: "Invalid runId (must be a valid UUID)" },
    401: { description: "Unauthorized" },
    404: { description: "Run not found" }
  }
});
