import { z } from "zod";
import { createInsertSchema } from "drizzle-orm/zod";
import { users } from "../db/schema.js";

//printable ASCII only, with a few basic rules of complexity
export const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[\x20-\x7E]+$/, "Only printable ASCII characters are allowed")
  .regex(/[a-z]/, "Needs atleast one lowercase letter")
  .regex(/[A-Z]/, "Needs atleast one uppercase letter")
  .regex(/[0-9]/, "Needs atleast one number")
  .regex(/[^A-Za-z0-9\s]/, "Needs atleast one special character");

const signUpBase = createInsertSchema(users, {
  name: z.string().trim().min(3).max(255),
  email: z.email().max(255),
  password: passwordSchema
}).pick({ name: true, email: true, password: true });

//strictObject: any field that isn't listed is refused (400)
export const signUpSchema = z.strictObject(signUpBase.shape);

export const loginSchema = z.strictObject({
  email: z.email().max(255),
  password: z.string().min(8).max(128)
});

export const userResponseSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  email: z.email()
});

export const loginResponseSchema = z.object({
  accessToken: z.string(),
  tokenType: z.literal("Bearer"),
  expiresIn: z.number().int().describe("seconds")
});

export type SignUpBody = z.infer<typeof signUpSchema>;
export type LoginBody = z.infer<typeof loginSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
