import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
  type OnModuleDestroy,
} from "@nestjs/common";
import { Redis } from "ioredis";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";

// Counts each person's questions in Redis, so a model's bill cannot run away.
@Injectable()
export class RateLimit implements OnModuleDestroy {
  private readonly redis: Redis;
  private readonly prefix: string;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.redis = new Redis(env.REDIS_URL, {
      connectTimeout: 2000,
      commandTimeout: 2000,
      maxRetriesPerRequest: 1,
    });
    // Without this, a stopped container would crash the server.
    this.redis.on("error", () => {});
    // Named after the database, so tests never use up your own allowance.
    this.prefix = `legal:ask:${new URL(env.DATABASE_URL).pathname.slice(1)}`;
  }

  async take(userId: string) {
    const now = new Date().toISOString();
    await this.count(
      `${this.prefix}:${userId}:${now.slice(0, 16)}`,
      60,
      this.env.ASSISTANT_PER_MINUTE,
      "Too many questions at once. Wait a minute and try again.",
    );
    await this.count(
      `${this.prefix}:${userId}:${now.slice(0, 10)}`,
      24 * 60 * 60,
      this.env.ASSISTANT_PER_DAY,
      "You have reached today's limit of questions.",
    );
  }

  onModuleDestroy() {
    this.redis.disconnect();
  }

  private async count(
    key: string,
    seconds: number,
    limit: number,
    message: string,
  ) {
    let used: number;
    try {
      used = await this.redis.incr(key);
      if (used === 1) await this.redis.expire(key, seconds);
    } catch {
      // Without a count there is no limit, so do not answer.
      throw new ServiceUnavailableException(
        "The assistant is unavailable. Try again.",
      );
    }
    if (used > limit)
      throw new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
  }
}
