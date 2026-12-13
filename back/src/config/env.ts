import { z } from "zod";

//schema to verify backend variables

//an empty value (ex: "GITHUB_CLIENT_ID=" in the .env) counts as not set
const optionalString = z.preprocess(
  (v) => (v === "" ? undefined : v),
  z.string().optional()
);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),

  //--------------- JWT guard ------------------------------------//
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(86400), //def: one day

  //--------------- OAuth setup ----------------------------------//
  //32 bytes in hex (64 characters), encrypts third party tokens in the database. Generate: openssl rand -hex 32
  OAUTH_TOKEN_ENCRYPTION_KEY: z
    .string()
    .regex(
      /^[0-9a-fA-F]{64}$/,
      "must be 64 hex characters (32 bytes), generate with: openssl rand -hex 32"
    ),
  //public address of this backend, as reachable by the user's browser. The callback registered at each provider is <this>/oauth/<provider>/callback (e.g.: https://localhost:8080/oauth/github/callback)
  OAUTH_REDIRECT_BASE_URL: z.url().default("http://localhost:8080"),
  //where the browser is sent after a connection attempt (the front adds ?provider=...&status=ok|error&reason=...)
  OAUTH_RESULT_REDIRECT_URL: z
    .url()
    .default("http://localhost:5173/connections"),

  //--------------- Providers ------------------------------------//
  //a provider is only enabled when both of its values are set
  GITHUB_CLIENT_ID: optionalString,
  GITHUB_CLIENT_SECRET: optionalString,

  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,

  OUTLOOK_CLIENT_ID: optionalString,
  OUTLOOK_CLIENT_SECRET: optionalString,
  //who can sign in: common (work, school and personal accounts), organizations, consumers, or a directory (tenant) id. Default common.
  OUTLOOK_TENANT: optionalString
});

export const env = envSchema.parse(process.env);
