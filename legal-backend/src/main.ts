import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { setUpApp } from "./app.setup.js";
import { ENV } from "./config/config.module.js";
import type { Env } from "./config/env.js";

const app = await NestFactory.create(AppModule);
setUpApp(app);
// This PC only: the sign-in is still a stand-in.
await app.listen(app.get<Env>(ENV).PORT, "127.0.0.1");
