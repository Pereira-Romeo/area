import { Body, Controller, Delete, HttpCode, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { registry } from "../openapi.js";
import { AuthService } from "./auth.service.js";
import { loginResponseSchema, loginSchema, signUpSchema, userResponseSchema } from "./auth.schemas.js";
import type { LoginBody, SignUpBody } from "./auth.schemas.js";
import { Public } from "./public.decorator.js";
import { CurrentUser, type AuthenticatedUser } from "./current-user.decorator.js";
import { BackupService } from "../backup/backup.service.js";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly backups: BackupService
  ) {}

  @Public()
  @Post("sign_up")
  signUp(@Body(new ZodValidationPipe(signUpSchema)) body: SignUpBody) {
    return this.auth.signUp(body);
  }

  //POST answers 201 by default, a login creates nothing so we answer 200
  @Public()
  @Post("login")
  @HttpCode(200)
  login(@Body(new ZodValidationPipe(loginSchema)) body: LoginBody) {
    return this.auth.login(body);
  }

  //removes the account and everything it owns, from the database and from every backup
  @Delete("me")
  @HttpCode(204)
  async deleteAccount(@CurrentUser() user: AuthenticatedUser) {
    await this.backups.deleteUser(user.id);
  }
}

//---- OpenAPI documentation of the routes above (registered when this file is imported) ----

const json = <
  T extends
    | typeof signUpSchema
    | typeof loginSchema
    | typeof userResponseSchema
    | typeof loginResponseSchema
>(
  schema: T
) => ({ "application/json": { schema } });

registry.registerPath({
  method: "post",
  path: "/auth/sign_up",
  tags: ["auth"],
  summary: "Create an account",
  security: [],
  request: { body: { required: true, content: json(signUpSchema) } },
  responses: {
    201: { description: "Account created", content: json(userResponseSchema) },
    400: { description: "Invalid body (bad field, or unknown field)" },
    409: { description: "Email already in use" }
  }
});

registry.registerPath({
  method: "post",
  path: "/auth/login",
  tags: ["auth"],
  summary: "Log in with an email and a password",
  security: [],
  request: { body: { required: true, content: json(loginSchema) } },
  responses: {
    200: { description: "Logged in", content: json(loginResponseSchema) },
    400: { description: "Invalid body (bad field, or unknown field)" },
    401: { description: "Invalid credentials" },
    403: { description: "Account disabled or email not verified" }
  }
});

registry.registerPath({
  method: "delete",
  path: "/auth/me",
  tags: ["auth"],
  summary: "Delete the logged in account and all its data, backups included",
  responses: {
    204: { description: "Account deleted" },
    401: { description: "Missing or invalid token" },
    403: { description: "Account disabled" }
  }
});
