import {
  BadRequestException,
  Injectable,
  NotFoundException,
  type PipeTransform,
} from "@nestjs/common";
import { ApiBody } from "@nestjs/swagger";
import { z } from "zod";

// Checks a request body or query and answers 400 with the first problem.
export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: z.ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const { path, message } = result.error.issues[0];
    throw new BadRequestException(
      path.length ? `${path.join(".")}: ${message}` : message,
    );
  }
}

// Ids are UUIDs. Anything else cannot exist, so it is "not found".
@Injectable()
export class IdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (
      !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)
    )
      throw new NotFoundException();
    return value;
  }
}

// Shows the body's fields on the API page, from the same schema that checks it.
export const ZodBody = (schema: z.ZodType) =>
  ApiBody({
    schema: z.toJSONSchema(schema, {
      target: "openapi-3.0",
      io: "input",
    }) as Record<string, unknown>,
  });
