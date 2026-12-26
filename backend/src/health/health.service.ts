import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";
import { Redis } from "ioredis";
import pg from "pg";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";

export type State = "up" | "down";

export interface Health {
  status: "ok" | "error";
  database: State;
  redis: State;
}

const TIMEOUT_MS = 2000;

@Injectable()
export class HealthService implements OnModuleDestroy {
  private readonly pool: pg.Pool;
  private readonly redis: Redis;

  constructor(@Inject(ENV) env: Env) {
    this.pool = new pg.Pool({
      connectionString: env.DATABASE_URL,
      connectionTimeoutMillis: TIMEOUT_MS,
      query_timeout: TIMEOUT_MS,
      max: 2,
    });
    this.redis = new Redis(env.REDIS_URL, {
      connectTimeout: TIMEOUT_MS,
      commandTimeout: TIMEOUT_MS,
      maxRetriesPerRequest: 1,
    });
    // Without these, a stopped container would crash the server.
    this.pool.on("error", () => {});
    this.redis.on("error", () => {});
  }

  async check(): Promise<Health> {
    const [database, redis] = await Promise.all([
      this.probe(() => this.pool.query("SELECT 1")),
      this.probe(() => this.redis.ping()),
    ]);
    const ok = database === "up" && redis === "up";
    return { status: ok ? "ok" : "error", database, redis };
  }

  async onModuleDestroy() {
    this.redis.disconnect();
    await this.pool.end();
  }

  private probe(call: () => Promise<unknown>): Promise<State> {
    return call().then(
      () => "up" as const,
      () => "down" as const,
    );
  }
}
