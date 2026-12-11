import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { env } from "../config/env.js";
import { UsersModule } from "../users/users.module.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { PasswordHasher } from "./password-hasher.js";
import { AuthGuard } from "./auth.guard.js";
import { APP_GUARD } from "@nestjs/core";

@Module({
  imports: [
    UsersModule,
    JwtModule.register({
      secret: env.JWT_SECRET,
      signOptions: {
        algorithm: "HS256",
        expiresIn: env.JWT_EXPIRES_IN_SECONDS
      },
      verifyOptions: { algorithms: ["HS256"] } //only accept the algorithm we sign with
    })
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordHasher,
    { provide: APP_GUARD, useClass: AuthGuard }
  ]
})
export class AuthModule {}
