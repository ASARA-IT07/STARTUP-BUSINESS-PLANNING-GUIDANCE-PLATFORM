import { existsSync } from "node:fs";
import { z } from "zod";

const schema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    // Which network address to listen on. Only a container needs another.
    HOST: z.string().min(1).default("127.0.0.1"),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    // "platform": real accounts only. "dev" also accepts Legal's test tokens, on
    // Legal's addresses. No default, so it is a choice.
    AUTH_MODE: z.enum(["dev", "platform"]),
    // Signs the sign-in tokens. The example text is refused.
    JWT_SECRET: z
      .string()
      .min(32)
      .refine((value) => !value.startsWith("replace-with")),
    // How long a sign-in lasts, e.g. "12h" or "30m".
    JWT_TTL: z
      .string()
      .regex(/^[1-9]\d*[smhd]$/)
      .default("12h")
      .transform((value) => value as `${number}${"s" | "m" | "h" | "d"}`),
    // Where uploaded files are saved on this PC.
    FILE_STORAGE_DIR: z.string().min(1).default("storage"),
    // How many questions one person may ask the assistant.
    ASSISTANT_PER_MINUTE: z.coerce.number().int().min(1).default(10),
    ASSISTANT_PER_DAY: z.coerce.number().int().min(1).default(100),
    // Who writes the assistant's answers. "demo" sends nothing anywhere.
    LLM_PROVIDER: z.enum(["demo", "gemini", "openai"]).default("demo"),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
    GEMINI_EMBEDDING_MODEL: z.string().min(1).default("gemini-embedding-001"),
    OPENAI_API_KEY: z.string().optional(),
    OPENAI_MODEL: z.string().min(1).default("gpt-6-luna"),
    OPENAI_EMBEDDING_MODEL: z.string().min(1).default("text-embedding-3-small"),
    // How alike a passage must be in meaning to count (0 to 1).
    ASSISTANT_MIN_SIMILARITY: z.coerce.number().min(0).max(1).default(0.65),
    // Web addresses whose pages may call this server, separated by commas.
    FRONTEND_ORIGINS: z
      .string()
      .default("http://localhost:3000,http://127.0.0.1:3000"),
    NODE_ENV: z.string().optional(),
  })
  .refine((env) => env.NODE_ENV !== "production" || env.AUTH_MODE !== "dev", {
    path: ["AUTH_MODE"],
    message: "the test tokens cannot be used in production",
  })
  .refine((env) => env.LLM_PROVIDER !== "gemini" || env.GEMINI_API_KEY, {
    path: ["GEMINI_API_KEY"],
    message: "needed for Gemini",
  })
  .refine((env) => env.LLM_PROVIDER !== "openai" || env.OPENAI_API_KEY, {
    path: ["OPENAI_API_KEY"],
    message: "needed for OpenAI",
  });

export type Env = z.infer<typeof schema>;

// Names the wrong settings, never their values: they can contain passwords.
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const names = [...new Set(result.error.issues.map((i) => i.path.join(".")))];
  throw new Error(
    `Missing or wrong settings: ${names.join(", ")}. See .env.example.`,
  );
}

export function loadEnv(): Env {
  if (existsSync(".env")) process.loadEnvFile(".env");
  return parseEnv(process.env);
}
