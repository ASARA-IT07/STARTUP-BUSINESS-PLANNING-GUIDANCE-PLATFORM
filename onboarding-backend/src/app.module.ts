import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AuthenticationModule } from '@nestjs/authentication';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { ENV, ConfigModule } from './config/config.module.js';
import type { Env } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';
import { MeModule } from './me/me.module.js';
import { OnboardingModule } from './onboarding/onboarding.module.js';

// The root module. Every route needs a valid sign-in token unless it is marked @Public().
@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    AuthenticationModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        accessToken: { key: env.JWT_SECRET, ttl: env.JWT_TTL },
        // No refresh tokens yet: they need their own table. Users sign in again after JWT_TTL.
        refreshToken: false,
      }),
    }),
    // Used by the auth routes: 10 requests a minute per IP.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    AuthModule,
    OnboardingModule,
    MeModule,
  ],
  controllers: [HealthController],
  providers: [
    // Checks request bodies against their Zod schema (@Body({ schema })): a bad body is a 400.
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}
