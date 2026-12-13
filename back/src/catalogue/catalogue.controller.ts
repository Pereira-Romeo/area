import { Controller, Get, Inject } from "@nestjs/common";
import type { Catalogue } from "../sdk/catalogueSchema.js";
import { Public } from "../auth/public.decorator.js";
import { registry } from "../openapi.js";
import { CatalogueSchema } from "../sdk/catalogueSchema.js";

export const CATALOGUE = Symbol("CATALOGUE");

@Controller("catalogue")
export class CatalogueController {
  constructor(@Inject(CATALOGUE) private readonly catalogue: Catalogue) {}

  @Public()
  @Get()
  get(): Catalogue {
    return this.catalogue;
  }
}

registry.registerPath({
  method: "get",
  path: "/catalogue",
  tags: ["Catalogue"],
  summary: "Get service catalogue",
  responses: {
    200: {
      description: "Service catalogue",
      content: {
        "application/json": {
          schema: CatalogueSchema
        }
      }
    }
  }
});
