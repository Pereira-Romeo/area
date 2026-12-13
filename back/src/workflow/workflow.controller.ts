import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Put, Req } from "@nestjs/common";
import { WorkflowsService } from "./workflow.service.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import type { AuthenticatedUser } from "../auth/current-user.decorator.js";
import { createWorkflowInputSchema, setWorkflowEnabledInputSchema, updateWorkflowInputSchema, workflowDefSchema, workflowIdParamSchema, WorkflowInput, type WorkflowDef } from "./workflowSchema.js";
import { z } from "zod";
import { registry } from "../openapi.js";

@Controller("workflows")
export class WorkflowsController {
  constructor(private readonly workflows: WorkflowsService) {}

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    return this.workflows.create(user.id, body);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.workflows.list(user.id);
  }

  @Get(":id")
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseIntPipe) id: number
  ) {
    return this.workflows.get(user.id, id);
  }

  @Put(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: unknown
  ) {
    return this.workflows.update(user.id, id, body);
  }

  @Patch(":id/enabled")
  setEnabled(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseIntPipe) id: number,
    @Body("enabled") enabled: boolean
  ) {
    return this.workflows.setEnabled(user.id, id, enabled);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseIntPipe) id: number
  ) {
    return this.workflows.remove(user.id, id);
  }
}

registry.registerPath({
  method: "post",
  path: "/workflows",
  tags: ["Workflows"],
  summary: "Create a workflow",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: createWorkflowInputSchema } }
    }
  },
  responses: {
    201: {
      description: "Workflow created",
      content: { "application/json": { schema: workflowDefSchema } }
    },
    400: {
      description:
        "Invalid workflow payload or unknown service/action/reaction reference"
    },
    401: { description: "Unauthorized" }
  }
});

registry.registerPath({
  method: "get",
  path: "/workflows",
  tags: ["Workflows"],
  summary: "List workflows for the authenticated user",
  responses: {
    200: {
      description: "Array of workflows owned by the current user",
      content: { "application/json": { schema: z.array(workflowDefSchema) } }
    },
    401: { description: "Unauthorized" }
  }
});

registry.registerPath({
  method: "get",
  path: "/workflows/{id}",
  tags: ["Workflows"],
  summary: "Get a workflow by ID",
  request: { params: workflowIdParamSchema },
  responses: {
    200: {
      description: "Workflow details",
      content: { "application/json": { schema: workflowDefSchema } }
    },
    400: { description: "Invalid ID (non-integer)" },
    401: { description: "Unauthorized" },
    404: { description: "Workflow not found" }
  }
});

registry.registerPath({
  method: "put",
  path: "/workflows/{id}",
  tags: ["Workflows"],
  summary: "Replace/update a workflow by ID",
  request: {
    params: workflowIdParamSchema,
    body: {
      required: true,
      content: { "application/json": { schema: updateWorkflowInputSchema } }
    }
  },
  responses: {
    200: {
      description: "Updated workflow",
      content: { "application/json": { schema: workflowDefSchema } }
    },
    400: { description: "Invalid ID or invalid workflow payload" },
    401: { description: "Unauthorized" },
    404: { description: "Workflow not found" }
  }
});

registry.registerPath({
  method: "patch",
  path: "/workflows/{id}/enabled",
  tags: ["Workflows"],
  summary: "Enable or disable a workflow",
  request: {
    params: workflowIdParamSchema,
    body: {
      required: true,
      content: { "application/json": { schema: setWorkflowEnabledInputSchema } }
    }
  },
  responses: {
    200: {
      description: "Updated workflow state",
      content: { "application/json": { schema: workflowDefSchema } }
    },
    400: { description: "Invalid ID or invalid boolean body" },
    401: { description: "Unauthorized" },
    404: { description: "Workflow not found" }
  }
});

registry.registerPath({
  method: "delete",
  path: "/workflows/{id}",
  tags: ["Workflows"],
  summary: "Delete a workflow by ID",
  request: { params: workflowIdParamSchema },
  responses: {
    204: { description: "Workflow deleted (no content)" },
    400: { description: "Invalid ID (non-integer)" },
    401: { description: "Unauthorized" },
    404: { description: "Workflow not found" }
  }
});
