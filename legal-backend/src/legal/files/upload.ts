import { BadRequestException } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { z } from "zod";
import { ZodPipe } from "../common/input.js";
import { MAX_BYTES } from "./file-check.js";

// One file, held in memory until it has been checked.
export const uploadFile = FileInterceptor("file", {
  limits: { fileSize: MAX_BYTES, files: 1, fields: 4 },
  // Otherwise names with non-English letters arrive garbled.
  defParamCharset: "utf8",
} as Parameters<typeof FileInterceptor>[1]);

export const binaryField = { type: "string", format: "binary" };

// In a form upload the details travel as one JSON text field.
export function readDetails<T>(schema: z.ZodType<T>, json: string): T {
  let value: unknown;
  try {
    value = JSON.parse(json ?? "");
  } catch {
    throw new BadRequestException("details must be JSON.");
  }
  return new ZodPipe(schema).transform(value);
}
