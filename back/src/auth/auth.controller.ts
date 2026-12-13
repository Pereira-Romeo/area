import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { registry } from "../openapi.js";
import { AuthService } from "./auth.service.js";
import { loginResponseSchema, loginSchema, signUpSchema, userResponseSchema } from "./auth.schemas.js";
import type { LoginBody, SignUpBody } from "./auth.schemas.js";
import { Public } from "./public.decorator.js";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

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
