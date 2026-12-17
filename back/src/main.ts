import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { setupDocs } from "./openapi.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  setupDocs(app);
  app.enableShutdownHooks();
  await app.listen(3000);
}
await bootstrap();
