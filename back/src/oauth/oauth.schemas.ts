import { z } from "zod";

export const providerParamsSchema = z.object({
  provider: z.string().describe("provider id, ex: github")
});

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
