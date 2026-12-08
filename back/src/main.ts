import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { runMigrations } from './db/migrate.js';

async function bootstrap() {
  //stay up to date with latest generated schema
  await runMigrations();

  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
