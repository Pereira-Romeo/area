import { Injectable, NotFoundException } from "@nestjs/common";
import { env } from "../config/env.js";
import { githubProvider } from "./providers/github.provider.js";
import type { OAuthProvider } from "./providers/oauth-provider.js";
import { googleProvider } from "./providers/google.provider.js";
import { outlookProvider } from "./providers/outlook.provider.js";

//the list of services users can connect. A provider without its credentials in the env is still listed, with enabled = false.
@Injectable()
export class OAuthProviderRegistry {
  private readonly providers = new Map<string, OAuthProvider>();

  constructor() {
    const all: OAuthProvider[] = [
      githubProvider({
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET
      }),
      googleProvider({
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET
      }),
      outlookProvider({
        clientId: env.OUTLOOK_CLIENT_ID,
        clientSecret: env.OUTLOOK_CLIENT_SECRET,
        tenant: env.OUTLOOK_TENANT
      })
      //add the next providers here
    ];
    for (const provider of all) this.providers.set(provider.id, provider);
  }

  list(): OAuthProvider[] {
    return [...this.providers.values()];
  }

  //returns the provider even when it is disabled: callers decide what a disabled provider means for them
  get(id: string): OAuthProvider {
    const provider = this.providers.get(id);
    if (!provider) throw new NotFoundException(`Unknown provider: ${id}`);
    return provider;
  }
}
