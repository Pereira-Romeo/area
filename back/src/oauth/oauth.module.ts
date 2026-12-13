import { Module } from "@nestjs/common";
import { OAuthController } from "./oauth.controller.js";
import { OAuthProviderRegistry } from "./oauth-provider.registry.js";
import { OAuthService } from "./oauth.service.js";
import { TokenCipher } from "./token-cipher.js";

@Module({
  controllers: [OAuthController],
  providers: [OAuthService, OAuthProviderRegistry, TokenCipher],
  exports: [OAuthService]
})
export class OAuthModule {}
