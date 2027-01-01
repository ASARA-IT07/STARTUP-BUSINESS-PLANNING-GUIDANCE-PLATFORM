import { Inject, Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import { Redis } from "ioredis";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";

@Injectable()
export class ProviderCacheService implements OnModuleDestroy {
  private readonly logger = new Logger(ProviderCacheService.name);
  private readonly client: Redis;

  constructor(@Inject(ENV) env: Env) {
    this.client = new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1, retryStrategy: () => null });
    this.client.on("error", (error: Error) => this.logger.debug(`Provider cache unavailable: ${error.message}`));
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      return value ? JSON.parse(value) as T : null;
    } catch { return null; }
  }

  async set(key: string, value: unknown): Promise<void> {
    try { await this.client.set(key, JSON.stringify(value), "EX", 300); } catch { /* PostgreSQL remains authoritative. */ }
  }

  async onModuleDestroy() { await this.client.quit().catch(() => undefined); }
}
