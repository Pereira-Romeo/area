import { z } from "zod";
import { defineService } from "../../sdk/types.js";
import { assertOk } from "../../sdk/errors.js";

const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";
const JSON_HEADERS = { "Content-Type": "application/json" };

//builds the RFC 5322 message gmail expects. Everything that is not ascii is base64 encoded, so any text is safe.
//"to" is a validated email (no line breaks), "subject" is encoded: a header can't be injected through either.
function rawEmail(to: string, subject: string, body: string): string {
  const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
  const lines = [
    `To: ${to}`,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(body).replace(/(.{76})/g, "$1\r\n")
  ];
  return Buffer.from(lines.join("\r\n"), "utf8").toString("base64url");
}

export const gmail = defineService({
  id: "gmail",
  name: "Gmail",
  description: "Send emails with a Gmail account",
  auth: {
    type: "oauth2",
    provider: "google",
    scopes: ["https://www.googleapis.com/auth/gmail.send"]
  },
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
      description: "Sends a plain text email from the connected Gmail account",
      params: z.object({
        to: z.email().describe("Recipient address"),
        subject: z.string().min(1).max(998),
        body: z.string().max(100000)
      }),
      outputs: {
        id: { type: "string", description: "Id of the sent message" },
        threadId: { type: "string", description: "Id of its conversation" }
      },
      execute: async (ctx, params) => {
        const res = await assertOk(
          await ctx.http.fetch(`${GMAIL}/messages/send`, {
            method: "POST",
            headers: JSON_HEADERS,
            body: JSON.stringify({
              raw: rawEmail(params.to, params.subject, params.body)
            })
          })
        );
        const sent = (await res.json()) as { id: string; threadId: string };
        return { id: sent.id, threadId: sent.threadId };
      }
    }
  ]
});
