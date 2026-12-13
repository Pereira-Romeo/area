import { boolean, integer, snakeCase, timestamp, varchar, text, unique, jsonb, serial, uuid } from "drizzle-orm/pg-core";
import type { Node, WorkflowDef } from "../workflow/workflowSchema.js";
import { Outputs } from "../sdk/types.js";

//on changing schema, don't forget to generate, in area/back/ run:
//npx drizzle-kit generate

//migration is automatic inside the DbModule init

export const users = snakeCase.table("users", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar({ length: 255 }).notNull().default("Nameless"),
  email: varchar({ length: 255 }).unique(),
  password: varchar({ length: 128 }),
  enabled: boolean().notNull().default(true), //Used if we add admin panel to de-activate account
  emailVerified: boolean().notNull().default(true),
  createdAt: timestamp().defaultNow().notNull()
});

//a user's link to an account on an outside service (github, steam, ...). One per (user, provider).
//what it holds depends on kind:
//  oauth2  -> encrypted tokens (+ expiry, scopes): used to call the service's API for the user
//  oidc    -> an identity (issuer + subject); tokens only if the provider gave some
//  openid2 -> an identity only (ex: steam id), no secret at all
//credentials are stored encrypted (see oauth/token-cipher.ts), never in clear text.
export const connections = snakeCase.table(
  "connections",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: varchar({ length: 64 }).notNull(), //id of the provider, ex: "github"
    kind: varchar({ length: 16 })
      .$type<"oauth2" | "oidc" | "openid2">()
      .notNull(),
    externalId: varchar({ length: 255 }).notNull(), //the user's id on the provider (github id, steam id, oidc "sub"...)
    displayName: varchar({ length: 255 }).notNull(), //shown to the user, ex: github login
    accessToken: text(), //encrypted. null for identity-only connections (opendid2)
    refreshToken: text(), //encrypted, null when the provider doesn't give one
    expiresAt: timestamp({ withTimezone: true }), //null when there is no token or it doesn't expire (github OAuth apps)
    scopes: text().notNull().default(""), //space separated
    //needs_reconnect: the provider refused our refresh token, workflows using it must pause until the user reconnects
    status: varchar({ length: 32 })
      .$type<"active" | "needs_reconnect">()
      .notNull()
      .default("active"),
    lastError: text(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull()
  },
  (table) => [
    unique().on(table.userId, table.provider), //a user connects a provider once
    unique().on(table.provider, table.externalId) //an outside account belongs to a single AREA user
  ]
);

//a connection attempt in progress (between "start" and "callback"). Single use, short lived.
//kept in the database (not memory) so it survives restarts and works with several backend instances.
export const connectionStates = snakeCase.table("connection_states", {
  state: varchar({ length: 128 }).primaryKey(), //random value sent to the provider and returned on callback
  //link: a logged in user attaches an account. login: nobody is logged in yet (userId is null), the callback finds or creates the user.
  purpose: varchar({ length: 16 })
    .$type<"link" | "login">()
    .notNull()
    .default("link"),
  userId: integer().references(() => users.id, { onDelete: "cascade" }), //null for purpose = login
  provider: varchar({ length: 64 }).notNull(),
  codeVerifier: text().notNull(), //PKCE secret, never leaves the backend
  nonce: text(), //OIDC only: must come back inside the ID token, proves the token was issued for this attempt
  expiresAt: timestamp({ withTimezone: true }).notNull()
});

export const workflows = snakeCase.table("workflows", {
  id: serial("id").primaryKey(),
  userId: integer()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  enabled: boolean("enabled").notNull().default(false),
  trigger: jsonb("trigger").$type<WorkflowDef["trigger"]>().notNull(),
  nodes: jsonb("nodes").$type<Node[]>().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

export const workflowRuns = snakeCase.table(
  "workflow_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workflowId: integer("workflow_id")
      .notNull()
      .references(() => workflows.id, { onDelete: "cascade" }),
    eventId: text("event_id").notNull(),
    status: text("status", {
      enum: ["queued", "running", "succeeded", "failed"]
    }).notNull(),
    error: text("error"),
    steps: jsonb("steps").$type<{ id: string; outputs: Outputs }[]>(),
    startedAt: timestamp("started_at"),
    finishedAt: timestamp("finished_at")
  },
  (t) => [unique("workflow_runs_workflow_event_uq").on(t.workflowId, t.eventId)] // dedupe
);

export type WorkflowRow = typeof workflows.$inferSelect;
export type WorkflowRunRow = typeof workflowRuns.$inferSelect;
