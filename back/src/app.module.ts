import { Module } from "@nestjs/common";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { DbModule } from "./db/db.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { CatalogueModule } from "./catalogue/catalogue.module.js";
import { OAuthModule } from "./oauth/oauth.module.js";
import { WorkflowsModule } from "./workflow/workflow.module.js";

@Module({
  imports: [
    DbModule,
    AuthModule,
    CatalogueModule,
    OAuthModule,
    WorkflowsModule
  ],
  controllers: [AppController],
  providers: [AppService]
})
export class AppModule {}
