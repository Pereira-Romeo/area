import { Controller, Get, Inject } from "@nestjs/common";
import type { Catalogue } from "../sdk/catalogue.js";

export const CATALOGUE = Symbol("CATALOGUE");

@Controller("catalogue")
export class CatalogueController {
  constructor(@Inject(CATALOGUE) private readonly catalogue: Catalogue) {}

  @Get()
  get(): Catalogue {
    return this.catalogue;
  }
}
