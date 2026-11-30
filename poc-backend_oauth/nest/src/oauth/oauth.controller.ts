import { Controller, Get, Param, Query, Req, Res } from '@nestjs/common';
import { OAuthService } from './oauth.service.js';

// PoC: the user comes from ?user=. In the real API the app opens the system browser (no Authorization header possible),
// so /start must take a short-lived one-time token minted by an authenticated endpoint.
@Controller('oauth')
export class OAuthController {
  constructor(private readonly svc: OAuthService) {}

  @Get('connections')
  connections(@Query('user') user = '1') { return this.svc.list(Number(user)); }

  @Get(':provider/start')
  async start(@Param('provider') provider: string, @Query('user') user = '1', @Res() res: any) {
    res.redirect(302, await this.svc.startAuthorization(Number(user), provider));
  }

  // Server-side callback, then deep-link back to the web/mobile app: the redirect_uri registered at the provider
  // never depends on the server address the mobile user typed in.
  @Get(':provider/callback')
  async callback(@Param('provider') provider: string, @Req() req: any, @Res() res: any) {
    const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    try {
      await this.svc.handleCallback(provider, q);
      res.redirect(302, this.svc.appRedirect({ status: 'ok', provider }));
    } catch (e: any) {
      res.redirect(302, this.svc.appRedirect({ status: 'error', provider, reason: e.code ?? 'callback_failed' }));
    }
  }
}
