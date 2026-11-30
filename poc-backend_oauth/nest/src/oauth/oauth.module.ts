import { Module } from '@nestjs/common';
import { OAuthController } from './oauth.controller.js';
import { OAuthConfig, OAuthService } from './oauth.service.js';

export function oauthConfigFromEnv(): OAuthConfig {
  const e = process.env;
  return {
    appRedirect: e.APP_REDIRECT ?? 'area://oauth',
    providers: e.OAUTH_GOOGLE_CLIENT_ID ? { google: {
      issuer: 'https://accounts.google.com', clientId: e.OAUTH_GOOGLE_CLIENT_ID, clientSecret: e.OAUTH_GOOGLE_CLIENT_SECRET,
      scope: e.OAUTH_GOOGLE_SCOPE ?? 'https://www.googleapis.com/auth/gmail.readonly',
      callbackUrl: e.OAUTH_GOOGLE_CALLBACK ?? 'http://localhost:3000/oauth/google/callback',
    } } : {},
  };
}
@Module({ controllers: [OAuthController], providers: [{ provide: OAuthService, useFactory: () => new OAuthService(oauthConfigFromEnv()) }], exports: [OAuthService] })
export class OAuthModule {}
