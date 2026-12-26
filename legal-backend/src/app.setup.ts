import type { INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { ENV } from "./config/config.module.js";
import type { Env } from "./config/env.js";

// What the browser is told about every answer. The server sends data, never
// pages, so nothing may be run, framed or kept. The API description page is the
// one real page, and needs its own scripts and styles.
function securityHeaders(
  req: { path: string },
  res: { setHeader(name: string, value: string): void },
  next: () => void,
) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  if (!req.path.startsWith("/api/docs"))
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; frame-ancestors 'none'",
    );
  next();
}

// Shared by the server and the tests, so both see the same addresses.
export function setUpApp(app: INestApplication) {
  // Legal adds its own "legal" after it (see legal.module.ts).
  app.setGlobalPrefix("api", { exclude: ["health"] });
  app.enableShutdownHooks();
  // Do not say which software answers.
  (app as NestExpressApplication).disable("x-powered-by");
  app.use(securityHeaders);
  // The frontend runs on another port. Only its addresses are allowed, and no
  // cookies are used: every call carries its own token.
  const origins = app.get<Env>(ENV).FRONTEND_ORIGINS.split(",");
  app.enableCors({ origin: origins.map((o) => o.trim()) });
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
