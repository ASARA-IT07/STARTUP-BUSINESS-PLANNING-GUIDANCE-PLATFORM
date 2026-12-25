import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { testDatabaseUrl } from "./global-setup.js";

export const testClient = (name?: "legal_test" | "legal_test_api") =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDatabaseUrl(name) }),
  });
