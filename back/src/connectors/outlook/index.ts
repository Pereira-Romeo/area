import { z } from "zod";
import { defineService } from "../../sdk/types.js";
import { assertOk } from "../../sdk/errors.js";

export const outlook = defineService({
  id: "outlook",
  name: "Outlook",
  description: "Outlook mail (Microsoft Graph)",
  auth: { type: "oauth2", provider: "outlook", scopes: ["Mail.Send"] },
  actions: [
    {
      id: "manual",
      name: "Manual trigger",
      description: "Starts the workflow by hand",
      kind: "manual",
      params: z.object({}),
      outputs: {}
    }
  ],
  reactions: [
    {
      id: "send_email",
      name: "Send an email",
      description:
        "Sends a plain text email from the connected Outlook account",
      params: z.object({
        to: z.email().describe("Recipient address"),
        subject: z.string().min(1).max(255),
        body: z.string().max(100000)
      }),
      outputs: {},
      execute: async (ctx, params) => {
        //graph answers 202 with no body when the mail is accepted
        await assertOk(
          await ctx.http.fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: {
                subject: params.subject,
                body: { contentType: "Text", content: params.body },
                toRecipients: [{ emailAddress: { address: params.to } }]
              },
              saveToSentItems: true
            })
          })
        );
        return {};
      }
    }
  ]
});
