import { extendZodWithOpenApi, OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import type { INestApplication } from "@nestjs/common";
import { SwaggerModule } from "@nestjs/swagger";
import type { OpenAPIObject } from "@nestjs/swagger";
import { apiReference } from "@scalar/nestjs-api-reference";
import { z } from "zod";

extendZodWithOpenApi(z);

//controllers register their routes here, at the bottom of their own file
export const registry = new OpenAPIRegistry();

registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT"
});

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: { title: "AREA API", version: "0.0.1" },
    security: [{ bearerAuth: [] }]
  });
}

//docs: /docs/scalar (default, /docs redirects here), /docs/swagger.
export function setupDocs(app: INestApplication) {
  const document = buildOpenApiDocument();
  SwaggerModule.setup(
    "docs/swagger",
    app,
    document as unknown as OpenAPIObject
  );
  app.use("/docs/scalar", apiReference({ content: document }));
  app
    .getHttpAdapter()
    .get("/docs", (_req: unknown, res: { redirect: (url: string) => void }) =>
      res.redirect("/docs/scalar")
    );
}
