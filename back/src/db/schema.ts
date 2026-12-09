import { boolean, integer, snakeCase, timestamp, varchar } from "drizzle-orm/pg-core";

//on changing schema, don't forget to generate, in area/back/ run:
//npx drizzle-kit generate

//migration is automatic with db/migrate.ts

export const users = snakeCase.table("users", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar({ length: 255 }).notNull().default("Nameless"),
  email: varchar({ length: 255 }).notNull().unique(),
  password: varchar({ length: 128 }).notNull(),
  enabled: boolean().notNull().default(true), //Used if we add admin panel to de-activate account
  emailVerified: boolean().notNull().default(false),
  createdAt: timestamp().defaultNow().notNull()
});
