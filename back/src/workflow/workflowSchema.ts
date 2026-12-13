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
