import { Module } from "@nestjs/common";
import { Registry } from "../sdk/registry.js";
import { buildCatalogue } from "../sdk/catalogue.js";
import { connectors } from "../connectors/index.js";
import { CatalogueController, CATALOGUE } from "./catalogue.controller.js";

@Module({
  controllers: [CatalogueController],
  providers: [
    { provide: Registry, useFactory: () => new Registry(connectors) },
    {
      provide: CATALOGUE,
      useFactory: (r: Registry) => buildCatalogue(r),
      inject: [Registry]
    }
  ],
  exports: [Registry, CATALOGUE]
})
export class CatalogueModule {}
