import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

export const checkSchema = z
  .object({
    ref: z.string().min(1),
    op: z.enum(["eq", "neq", "contains"]),
    value: z.unknown()
  })
  .openapi("Check");

export type Check = z.infer<typeof checkSchema>;

export type Node =
  | {
      id: string;
      type: "reaction";
      service: string;
      reaction: string;
      params: Record<string, unknown>;
    }
  | {
      id: string;
      type: "condition";
      check: Check;
      then: Node[];
      else: Node[];
    };

export const nodeSchema: z.ZodType<Node> = z
  .lazy(() =>
    z.discriminatedUnion("type", [
      z.object({
        id: z.string().min(1),
        type: z.literal("reaction"),
        service: z.string().min(1),
        reaction: z.string().min(1),
        params: z.record(z.string(), z.unknown())
      }),
      z.object({
        id: z.string().min(1),
        type: z.literal("condition"),
        check: checkSchema,
        // oxlint-disable-next-line unicorn/no-thenable -- "then" is the if/else branch of a condition node, not a Promise
        then: z.array(nodeSchema),
        else: z.array(nodeSchema)
      })
    ])
  )
  .openapi("Node");

export const workflowTriggerSchema = z
  .object({
    service: z.string().min(1),
    action: z.string().min(1),
    params: z.record(z.string(), z.unknown())
  })
  .openapi("Trigger");

export const createWorkflowInputSchema = z
  .object({
    name: z.string().min(1),
    trigger: workflowTriggerSchema,
    nodes: z.array(nodeSchema)
  })
  .openapi("CreateWorkflow");

export type WorkflowInput = z.infer<typeof createWorkflowInputSchema>;

export const workflowDefSchema = z
  .object({
    id: z.number().int(),
    userId: z.number().int(),
    enabled: z.boolean(),
    trigger: workflowTriggerSchema,
    nodes: z.array(nodeSchema)
  })
  .openapi("Workflow");

export const updateWorkflowInputSchema = z
  .object({
    name: z.string().min(1),
    trigger: workflowTriggerSchema,
    nodes: z.array(nodeSchema)
  })
  .openapi("UpdateWorkflow");

export const setWorkflowEnabledInputSchema = z
  .object({
    enabled: z.boolean().openapi({ example: false })
  })
  .openapi("SetWorkflowEnabled");

export const workflowIdParamSchema = z.object({
  id: z.coerce.number().int().openapi({ example: 1 })
});

export type WorkflowDef = WorkflowInput & {
  id: number;
  userId: number;
  enabled: boolean;
};

// Manual payloads must match the Outputs type: flat record of string | number | boolean.
export const payloadSchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .openapi("Payload");

export const manualRunPayloadSchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .openapi({
    description:
      "Flat record of string, number, or boolean values matching trigger outputs.",
    example: { title: "Urgent ticket", count: 3, dryRun: false }
  })
  .openapi("ManualRunPayload");

export const startRunResponseSchema = z
  .object({
    runId: z
      .string()
      .uuid()
      .openapi({ example: "550e8400-e29b-41d4-a716-446655440000" })
  })
  .openapi("StartRunResponse");

export const workflowRunSchema = z
  .object({
    id: z
      .string()
      .uuid()
      .openapi({ example: "550e8400-e29b-41d4-a716-446655440000" }),
    workflowId: z.number().int().openapi({ example: 42 }),
    status: z
      .enum(["queued", "running", "completed", "failed"])
      .openapi({ example: "running" }),
    payload: manualRunPayloadSchema,
    startedAt: z
      .string()
      .datetime()
      .nullable()
      .optional()
      .openapi({ example: "2026-12-13T20:00:00.000Z" }),
    finishedAt: z
      .string()
      .datetime()
      .nullable()
      .optional()
      .openapi({ example: "2026-12-13T20:00:02.000Z" }),
    error: z.string().nullable().optional().openapi({ example: null })
  })
  .openapi("WorkflowRun");

export const runIdParamSchema = z
  .object({
    runId: z
      .string()
      .uuid()
      .openapi({ example: "550e8400-e29b-41d4-a716-446655440000" })
  })
  .openapi("RunIdParam");

export const userRunSummarySchema = z
  .object({
    id: z
      .string()
      .uuid()
      .openapi({ example: "550e8400-e29b-41d4-a716-446655440000" }),
    workflowId: z.number().int().openapi({ example: 42 }),
    workflowName: z.string().openapi({ example: "Issue to Slack alert" }),
    status: z
      .enum(["queued", "running", "completed", "failed"])
      .openapi({ example: "completed" }),
    error: z.string().nullable().openapi({ example: null }),
    startedAt: z
      .string()
      .datetime()
      .nullable()
      .openapi({ example: "2026-12-13T20:00:00.000Z" }),
    finishedAt: z
      .string()
      .datetime()
      .nullable()
      .openapi({ example: "2026-12-13T20:00:02.000Z" })
  })
  .openapi("UserRunSummary");

export const listUserRunsQuerySchema = z
  .object({
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(200)
      .optional()
      .openapi({ description: "Max runs to return (default 50)", example: 50 }),
    offset: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .openapi({
        description: "Number of runs to skip (default 0)",
        example: 0
      })
  })
  .openapi("ListUserRuns");
