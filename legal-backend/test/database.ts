import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { testDatabaseUrl } from "./global-setup.js";

export const testClient = () =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDatabaseUrl() }),
  });
