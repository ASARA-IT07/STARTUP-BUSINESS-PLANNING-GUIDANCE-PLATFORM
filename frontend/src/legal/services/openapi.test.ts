import SwaggerParser from "@apidevtools/swagger-parser";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { services } from "@/legal/services";

const FILE = fileURLToPath(
  new URL(
    "../../../../docs/WijenayakaWMAN-legal-ai/openapi.yaml",
    import.meta.url,
  ),
);

describe("openapi.yaml", () => {
  it("is valid and describes every service function", async () => {
    const api = (await SwaggerParser.validate(FILE)) as unknown as {
      paths: Record<string, Record<string, { operationId: string }>>;
    };
    const described = new Set(
      Object.values(api.paths).flatMap((path) =>
        Object.values(path).map((o) => o.operationId.replace(" (new)", "")),
      ),
    );
    const functions = Object.entries(services).flatMap(([name, group]) =>
      Object.keys(group).map((fn) => `${name}.${fn}`),
    );
    expect([...described].sort()).toEqual(functions.sort());
  });
});
