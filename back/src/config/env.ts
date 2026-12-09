import { z } from "zod";

//schema to verify backend variables
const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(86400) //def: one day
});

export const env = envSchema.parse(process.env);
