import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { UsersService } from "../users/users.service.js";
import { IS_PUBLIC_KEY } from "./public.decorator.js";
import type { AuthenticatedRequest } from "./current-user.decorator.js";

//a guard decides whether a request may reach the route handler. This one is registered globally (see AuthModule).
//1. routes marked @Public() are let through
//2. otherwise it needs "Authorization: Bearer <jwt>" with a valid signature that hasn't expired
//3. the account is then loaded from the database: it must still exist and be enabled.
//   (a token stays cryptographically valid until it expires, so this is what makes disabling an account take effect immediately)
//on success the user is available to handlers through @CurrentUser().
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UsersService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()]
    );
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request);
    if (!token) throw new UnauthorizedException("Missing bearer token");

    let userId: number;
    try {
      const payload = await this.jwt.verifyAsync<{ sub?: unknown }>(token);
      userId = Number(payload.sub);
    } catch {
      throw new UnauthorizedException("Invalid or expired token");
    }
    if (!Number.isInteger(userId)) {
      throw new UnauthorizedException("Invalid or expired token");
    }

    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException("Invalid or expired token");
    if (!user.enabled) throw new ForbiddenException("Account disabled");

    request.user = { id: user.id };
    return true;
  }

  private extractBearerToken(
    request: AuthenticatedRequest
  ): string | undefined {
    const [type, token] = request.headers.authorization?.split(" ") ?? [];
    return type === "Bearer" && token ? token : undefined;
  }
}
