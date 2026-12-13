import { z } from "zod";

const ID = /^[a-z][a-z0-9_]*$/;

const nonEmptyStr = z.string().trim().min(1);
const validId = nonEmptyStr.regex(ID);
const fnSchema = z.custom<(...args: any[]) => any>(
  (val) => typeof val === "function",
  { message: "Expected a function" }
);
const zodSchemaLike = z.custom<z.ZodType<any>>(
  (val) =>
    Boolean(
      val &&
      typeof val === "object" &&
      "safeParse" in val &&
      typeof (val as any).safeParse === "function"
    ),
  { message: "Expected a Zod schema for params" }
);

const outputFieldSchema = z.object({
  type: z.enum(["string", "number", "boolean"]),
  description: nonEmptyStr
});

const actionBaseSchema = z.object({
  id: validId,
  name: nonEmptyStr,
  description: z.string(),
  params: zodSchemaLike,
  outputs: z.record(z.string(), outputFieldSchema)
});

const actionVariantSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("poll"),
    intervalSec: z.number().finite().positive(),
    poll: fnSchema
  }),
  z.object({
    kind: z.literal("webhook"),
    subscribe: fnSchema,
    unsubscribe: fnSchema,
    verify: fnSchema,
    parse: fnSchema
  }),
  z.object({ kind: z.literal("cron") }),
  z.object({ kind: z.literal("manual") })
]);

const actionDefSchema = z.intersection(actionBaseSchema, actionVariantSchema);

const reactionDefSchema = z.object({
  id: validId,
  name: nonEmptyStr,
  description: z.string(),
  params: zodSchemaLike,
  outputs: z.record(z.string(), outputFieldSchema),
  execute: fnSchema
});

const authSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("none") }),
  z.object({
    type: z.literal("oauth2"),
    provider: nonEmptyStr,
    scopes: z.array(nonEmptyStr)
  })
]);

export const serviceDefSchema = z
  .object({
    id: validId,
    name: nonEmptyStr,
    description: z.string(),
    auth: authSchema,
    actions: z.array(actionDefSchema),
    reactions: z.array(reactionDefSchema)
  })
  .superRefine((service, ctx) => {
    const actionIds = new Set<string>();
    service.actions.forEach((a, i) => {
      if (actionIds.has(a.id)) {
        ctx.addIssue({
          code: "custom",
          message: `Duplicate action id "${a.id}" in service "${service.id}"`,
          path: ["actions", i, "id"]
        });
      }
      actionIds.add(a.id);
    });

    const reactionIds = new Set<string>();
    service.reactions.forEach((r, i) => {
      if (reactionIds.has(r.id)) {
        ctx.addIssue({
          code: "custom",
          message: `Duplicate reaction id "${r.id}" in service "${service.id}"`,
          path: ["reactions", i, "id"]
        });
      }
      reactionIds.add(r.id);
    });
  });

export interface FormattedValidationIssue {
  path: string;
  message: string;
  code: string;
}

export function formatZodIssues(
  error: z.ZodError,
  prefix?: string
): FormattedValidationIssue[] {
  return error.issues.map((issue) => {
    const basePath = issue.path.length > 0 ? issue.path.join(".") : "<root>";
    return {
      path: prefix ? `${prefix}.${basePath}` : basePath,
      message: issue.message,
      code: issue.code
    };
  });
}
