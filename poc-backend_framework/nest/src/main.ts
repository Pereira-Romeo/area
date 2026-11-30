import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import { AllExceptionsFilter } from './errors.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('AREA').setVersion('0.1').build());
  app.useGlobalFilters(new AllExceptionsFilter(doc.paths));
  SwaggerModule.setup('docs', app, doc); // browsable UI at /docs, JSON at /docs-json
  await app.listen(3000);
}
bootstrap();
