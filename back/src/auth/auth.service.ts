import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { env } from "../config/env.js";
import { UsersService } from "../users/users.service.js";
import { PasswordHasher } from "./password-hasher.js";
import type { LoginBody, LoginResponse, SignUpBody } from "./auth.schemas.js";

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly hasher: PasswordHasher,
    private readonly jwt: JwtService
  ) {}

  async signUp(body: SignUpBody) {
    const user = await this.users.create({
      name: body.name,
      email: body.email.toLowerCase(),
      passwordHash: await this.hasher.hash(body.password)
    });
    if (!user) throw new ConflictException("Email already in use");
    return user;
  }

  async login(body: LoginBody): Promise<LoginResponse> {
    const user = await this.users.findByEmail(body.email.toLowerCase());

    //same work and same error whether the email exists or not, prevent user enumeration.
    //an account without a password (created through an outside login) can't log in this way: it counts as "not found" too.
    if (!user || user.password === null) {
      await this.hasher.verifyAgainstDummy(body.password);
      throw new UnauthorizedException("Invalid credentials");
    }
    if (!(await this.hasher.verify(user.password, body.password))) {
      throw new UnauthorizedException("Invalid credentials");
    }

    if (!user.enabled) throw new ForbiddenException("Account disabled");
    if (!user.emailVerified) throw new ForbiddenException("Email not verified");

    return this.issueToken(user.id);
  }

  private async issueToken(userId: number): Promise<LoginResponse> {
    return {
      accessToken: await this.jwt.signAsync({ sub: String(userId) }),
      tokenType: "Bearer",
      expiresIn: env.JWT_EXPIRES_IN_SECONDS
    };
  }
}
