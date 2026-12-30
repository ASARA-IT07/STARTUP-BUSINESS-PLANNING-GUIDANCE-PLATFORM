import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { setUpApp } from "./app.setup.js";
import { ENV } from "./config/config.module.js";
import type { Env } from "./config/env.js";

const app = await NestFactory.create(AppModule);
setUpApp(app);
// HOST is this PC only unless set: the sign-in is still a stand-in.
const { PORT, HOST } = app.get<Env>(ENV);
await app.listen(PORT, HOST);
