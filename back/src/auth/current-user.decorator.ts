import { createParamDecorator } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

export type AuthenticatedUser = { id: number };
export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

//gives a route handler the user the AuthGuard authenticated: handler(@CurrentUser() user: AuthenticatedUser)
//only usable on routes that are not @Public()
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser | undefined =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user
);
