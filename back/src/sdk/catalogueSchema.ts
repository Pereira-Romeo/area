import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { registry } from "../openapi.js";

extendZodWithOpenApi(z);

const OutputFieldSchema = z
  .object({
    type: z.enum(["string", "number", "boolean"]),
    description: z.string()
  })
  .openapi("OutputField");

const AuthSchema = z
  .discriminatedUnion("type", [
    z.object({
      type: z.literal("none")
    }),
    z.object({
      type: z.literal("oauth2"),
      provider: z.string(),
      scopes: z.array(z.string())
    })
  ])
  .openapi("CatalogueAuth");

const CatalogueActionSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    kind: z.enum(["poll", "webhook", "cron", "manual"]),
    intervalSec: z.number().optional(),
    params: z.record(z.string(), z.unknown()),
    outputs: z.record(z.string(), OutputFieldSchema)
  })
  .openapi("CatalogueAction");

const CatalogueReactionSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    params: z.record(z.string(), z.unknown()),
    outputs: z.record(z.string(), OutputFieldSchema)
  })
  .openapi("CatalogueReaction");

const CatalogueServiceSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    auth: AuthSchema,
    actions: z.array(CatalogueActionSchema),
    reactions: z.array(CatalogueReactionSchema)
  })
  .openapi("CatalogueService");

export const CatalogueSchema = z
  .object({
    version: z.literal(1),
    services: z.array(CatalogueServiceSchema)
  })
  .openapi("Catalogue");

export type CatalogueAction = z.infer<typeof CatalogueActionSchema>;
export type CatalogueReaction = z.infer<typeof CatalogueReactionSchema>;
export type CatalogueService = z.infer<typeof CatalogueServiceSchema>;
export type Catalogue = z.infer<typeof CatalogueSchema>;
