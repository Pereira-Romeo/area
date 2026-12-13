import { z } from "zod";

export const providerParamsSchema = z.object({
  provider: z.string().describe("provider id, ex: github")
});

export const startBodySchema = z
  .strictObject({
    services: z
      .array(z.string())
      .max(20)
      .optional()
      .describe(
        "the COMPLETE list of service ids the user wants active on this provider (the ticked checkboxes): their permissions are asked on the consent screen, and the ones not listed are not asked. Without it only the provider's basic scopes are asked."
      )
  })
  .optional();

export const startResponseSchema = z.object({
  authorizationUrl: z.url().describe("send the user's browser here")
});

export const providerListResponseSchema = z.array(
  z.object({
    id: z.string(),
    displayName: z.string(),
    kind: z
      .enum(["oauth2", "oidc", "openid2"])
      .describe("how the account is linked"),
    enabled: z
      .boolean()
      .describe(
        "false when the server has no credentials for it: show it greyed out, start would answer 503"
      ),
    scopes: z
      .array(z.string())
      .describe("requested when connecting, can be empty"),
    services: z
      .array(
        z.object({
          id: z.string().describe("service id, as in /catalogue"),
          name: z.string(),
          description: z.string(),
          scopes: z
            .array(z.string())
            .describe("the permissions this service needs"),
          active: z
            .boolean()
            .describe(
              "true when the user is connected and granted every permission of this service: the checkbox state"
            )
        })
      )
      .describe(
        "the services built on this provider. To change which ones are active, send the full wanted list of ids to POST /oauth/{provider}/start"
      ),
    connection: z
      .object({
        accountName: z.string(),
        status: z.enum(["active", "needs_reconnect"]),
        scopes: z.string().describe("granted, space separated"),
        connectedAt: z.string()
      })
      .nullable()
      .describe("null when the user hasn't connected this provider")
  })
);
