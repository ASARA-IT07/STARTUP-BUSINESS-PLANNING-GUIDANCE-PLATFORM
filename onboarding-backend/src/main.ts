import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

const app = await NestFactory.create(AppModule);
const { PORT, FRONTEND_ORIGINS } = app.get<Env>(ENV);

// Lets the frontend (http://localhost:3000) call this server from the browser.
app.enableCors({ origin: FRONTEND_ORIGINS, credentials: true });
app.enableShutdownHooks();

// 127.0.0.1: reachable from this PC only while there is no real sign-in yet.
await app.listen(PORT, '127.0.0.1');
console.log(`Onboarding backend on http://127.0.0.1:${PORT}`);
