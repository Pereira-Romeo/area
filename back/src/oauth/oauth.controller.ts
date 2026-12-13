import { Controller, Delete, Get, HttpCode, Param, Post, Query, Redirect } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator.js";
import type { AuthenticatedUser } from "../auth/current-user.decorator.js";
import { Public } from "../auth/public.decorator.js";
import { registry } from "../openapi.js";
import { OAuthService } from "./oauth.service.js";
import { providerListResponseSchema, providerParamsSchema, startResponseSchema } from "./oauth.schemas.js";

//connecting accounts on third party services. All routes need a logged in user except the callback (see below).
@Controller("oauth")
export class OAuthController {
  constructor(private readonly oauth: OAuthService) {}

  @Get("providers")
  listProviders(@CurrentUser() user: AuthenticatedUser) {
    return this.oauth.listProviders(user.id);
  }

  //the front calls this (with the user's token), then sends the browser (or the system browser on mobile) to authorizationUrl.
  //it is a POST returning the url because a browser redirect can't carry the Authorization header.
  @Post(":provider/start")
  @HttpCode(200)
  start(
    @Param("provider") provider: string,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.oauth.startConnection(user.id, provider);
  }

  //where the provider sends the browser back. It is a plain browser navigation: no Authorization header, so it is @Public.
  //the user is known from the single-use `state` created in start. The query is read leniently (providers add their own params)
  //and the answer is always a redirect to the front, never a JSON error, because a person is looking at this page.
  @Public()
  @Get(":provider/callback")
  @Redirect()
  async callback(
    @Param("provider") provider: string,
    @Query() query: Record<string, unknown>
  ) {
    const result = await this.oauth.completeConnection(provider, query);
    return { url: this.oauth.resultRedirectUrl(provider, result) };
  }

  @Delete(":provider")
  @HttpCode(204)
  disconnect(
    @Param("provider") provider: string,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.oauth.disconnect(user.id, provider);
  }
}

//---- OpenAPI documentation of the routes above (registered when this file is imported) ----

registry.registerPath({
  method: "get",
  path: "/oauth/providers",
  tags: ["oauth"],
  summary:
    "List the services the user can connect, and the state of each connection",
  responses: {
    200: {
      description: "Providers",
      content: { "application/json": { schema: providerListResponseSchema } }
    },
    401: { description: "Missing or invalid token" }
  }
});

registry.registerPath({
  method: "post",
  path: "/oauth/{provider}/start",
  tags: ["oauth"],
  summary:
    "Start connecting a service: returns where to send the user's browser",
  request: { params: providerParamsSchema },
  responses: {
    200: {
      description: "Authorization url",
      content: { "application/json": { schema: startResponseSchema } }
    },
    401: { description: "Missing or invalid token" },
    404: { description: "Unknown provider" },
    503: {
      description:
        "Provider known but not configured on this server (enabled = false)"
    }
  }
});

registry.registerPath({
  method: "get",
  path: "/oauth/{provider}/callback",
  tags: ["oauth"],
  summary: "Redirect target of the provider (not called by the front)",
  description:
    "Always answers 302 to the front with ?provider=...&status=ok|error[&reason=denied|invalid_state|provider_error|exchange_failed|account_failed|provider_disabled|account_already_linked|unsupported_purpose].",
  security: [], //public route: no token needed
  request: { params: providerParamsSchema },
  responses: {
    302: { description: "Redirect to the front" },
    404: { description: "Unknown provider" }
  }
});

registry.registerPath({
  method: "delete",
  path: "/oauth/{provider}",
  tags: ["oauth"],
  summary: "Forget the user's connection to a service",
  request: { params: providerParamsSchema },
  responses: {
    204: { description: "Disconnected" },
    401: { description: "Missing or invalid token" },
    404: { description: "No such connection" }
  }
});
