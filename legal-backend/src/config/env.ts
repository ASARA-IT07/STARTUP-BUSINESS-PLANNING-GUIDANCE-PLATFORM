import { existsSync } from "node:fs";
import { z } from "zod";

const schema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    // "dev" is the temporary stand-in sign-in. No default, so it is a choice.
    AUTH_MODE: z.enum(["dev"]),
    // Whether a Compliance Reviewer may see submitted evidence (D2).
    EVIDENCE_REVIEW: z.enum(["on", "off"]).default("off"),
    // Where uploaded files are saved on this PC.
    FILE_STORAGE_DIR: z.string().min(1).default("storage"),
    // How many questions one person may ask the assistant.
    ASSISTANT_PER_MINUTE: z.coerce.number().int().min(1).default(10),
    ASSISTANT_PER_DAY: z.coerce.number().int().min(1).default(100),
    NODE_ENV: z.string().optional(),
  })
  .refine((env) => env.NODE_ENV !== "production", {
    path: ["AUTH_MODE"],
    message: "the stand-in sign-in cannot run in production",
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
