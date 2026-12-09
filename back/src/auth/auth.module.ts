import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { env } from "../config/env.js";
import { UsersModule } from "../users/users.module.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { PasswordHasher } from "./password-hasher.js";

@Module({
  imports: [
    UsersModule,
    JwtModule.register({
      secret: env.JWT_SECRET,
      signOptions: { algorithm: "HS256", expiresIn: env.JWT_EXPIRES_IN_SECONDS }
    })
  ],
  controllers: [AuthController],
  providers: [AuthService, PasswordHasher]
})
export class AuthModule {}
