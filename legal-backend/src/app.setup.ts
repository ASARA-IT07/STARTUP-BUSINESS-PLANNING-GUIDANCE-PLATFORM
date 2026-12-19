import type { INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

// Shared by the server and the tests, so both see the same addresses.
export function setUpApp(app: INestApplication) {
  app.setGlobalPrefix("api/legal", { exclude: ["health"] });
  app.enableShutdownHooks();
  // A long law is bigger than the 100 KB default.
  (app as NestExpressApplication).useBodyParser("json", { limit: "2mb" });
  const config = new DocumentBuilder()
    .setTitle("Nova Legal API")
    .setVersion("0.1.0")
    .addBearerAuth()
    .addSecurityRequirements("bearer")
    .build();
  SwaggerModule.setup("api/docs", app, () =>
    SwaggerModule.createDocument(app, config),
  );
}
