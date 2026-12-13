import { Module } from "@nestjs/common";
import { WorkflowsController } from "./workflow.controller.js";
import { WorkflowsService } from "./workflow.service.js";
import { CatalogueModule } from "../catalogue/catalogue.module.js";
import { RunsController } from "./workflowRunner.controller.js";
import { EXECUTOR, WorkflowRunnerService } from "./workflowRunner.service.js";
import { OAuthService } from "../oauth/oauth.service.js";
import { Registry } from "../sdk/registry.js";
import { WorkflowExecutor } from "./workflowExecutor.js";
import { makeContextFactory } from "./contextFactory.js";
import { OAuthModule } from "../oauth/oauth.module.js";

@Module({
  imports: [CatalogueModule, OAuthModule],
  controllers: [WorkflowsController, RunsController],
  providers: [
    WorkflowsService,
    WorkflowRunnerService,
    {
      provide: EXECUTOR,
      inject: [Registry, OAuthService],
      useFactory: (registry: Registry, oauth: OAuthService) =>
        new WorkflowExecutor(registry, makeContextFactory(oauth))
    }
  ]
})
export class WorkflowsModule {}
