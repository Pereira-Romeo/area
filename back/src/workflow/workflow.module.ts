import { Module } from "@nestjs/common";
import { WorkflowsController } from "./workflow.controller.js";
import { WorkflowsService } from "./workflow.service.js";
import { CatalogueModule } from "../catalogue/catalogue.module.js";

@Module({
  imports: [CatalogueModule],
  controllers: [WorkflowsController],
  providers: [
    WorkflowsService,
  ],
})
export class WorkflowsModule { }