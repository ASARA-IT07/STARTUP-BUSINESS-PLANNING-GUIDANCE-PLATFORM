import { Global, Module } from '@nestjs/common';
import { loadEnv } from './env.js';

/** Inject the checked settings with @Inject(ENV). */
export const ENV = Symbol('ENV');

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: loadEnv }],
  exports: [ENV],
})
export class ConfigModule {}
