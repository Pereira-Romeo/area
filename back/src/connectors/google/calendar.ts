import { createHash } from "node:crypto";
import { z } from "zod";
import { defineService } from "../../sdk/types.js";
import { assertOk } from "../../sdk/errors.js";

const CALENDAR =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const JSON_HEADERS = { "Content-Type": "application/json" };

export const googleCalendar = defineService({
  id: "google_calendar",
  name: "Google Calendar",
  description: "Create events in a Google Calendar",
  auth: {
    type: "oauth2",
    provider: "google",
    scopes: ["https://www.googleapis.com/auth/calendar.events"]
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
      id: "create_event",
      name: "Create a Calendar event",
      description:
        "Adds an event to the primary calendar of the connected Google account",
      params: z
        .object({
          summary: z.string().min(1).max(1024).describe("Title of the event"),
          start: z.iso
            .datetime({ offset: true })
            .describe("Start, ex: 2026-12-24T18:00:00+01:00"),
          end: z.iso
            .datetime({ offset: true })
            .describe("End, must be after the start"),
          description: z.string().max(8192).optional(),
          location: z.string().max(1024).optional()
        })
        .refine((p) => Date.parse(p.end) > Date.parse(p.start), {
          message: "end must be after start",
          path: ["end"]
        }),
      outputs: {
        id: { type: "string", description: "Id of the event" },
        url: { type: "string", description: "Web address of the event" }
      },
      execute: async (ctx, params, idempotencyKey) => {
        //google lets the caller choose the event id (lowercase hex is allowed). Derived from the key, a retried
        //run asks for the same id: google answers 409 instead of creating a second event.
        const id = createHash("sha256").update(idempotencyKey).digest("hex");
        const res = await ctx.http.fetch(CALENDAR, {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({
            id,
            summary: params.summary,
            description: params.description,
            location: params.location,
            start: { dateTime: params.start },
            end: { dateTime: params.end }
          })
        });
        //already created by an earlier attempt of this same step: return that event
        const done =
          res.status === 409
            ? await assertOk(await ctx.http.fetch(`${CALENDAR}/${id}`))
            : await assertOk(res);
        const event = (await done.json()) as { id: string; htmlLink: string };
        return { id: event.id, url: event.htmlLink };
      }
    }
  ]
});
