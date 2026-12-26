import { Inject, Injectable } from "@nestjs/common";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";
import { PrismaService } from "../../database/prisma.service.js";
import { BusinessContext, type BusinessSummary } from "./business-context.js";
import { MockBusinessContext } from "./mock-business-context.js";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Used wherever a business has no name yet, as on the dashboard.
const UNNAMED = "your business";

// Only the name is stored so far. The rest is unknown, never guessed.
const summary = ({ id, name }: { id: string; name: string }) =>
  ({
    businessId: id,
    name: name || UNNAMED,
    type: null,
    location: null,
    stage: null,
    registeredOn: null,
    classification: {
      sells: null,
      revenueModel: null,
      employeeCount: null,
      handlesFood: null,
      handlesAlcohol: null,
      importsExports: null,
      handlesCustomerData: null,
    },
  }) satisfies BusinessSummary;

// Real businesses, from the businesses table. The demo ones ("demo-biz-a") exist
// only with AUTH_MODE=dev, for Legal's test tokens. Real ids are UUIDs, so the
// two never mix.
@Injectable()
export class PlatformBusinessContext extends BusinessContext {
  private readonly demo: MockBusinessContext | null;

  constructor(
    @Inject(ENV) env: Env,
    private readonly db: PrismaService,
  ) {
    super();
    this.demo = env.AUTH_MODE === "dev" ? new MockBusinessContext() : null;
  }

  async nameOf(businessId: string): Promise<string> {
    if (!UUID.test(businessId))
      return this.demo?.nameOf(businessId) ?? "Unknown business";
    const found = await this.db.business.findUnique({
      where: { id: businessId },
    });
    return found ? found.name || UNNAMED : "Unknown business";
  }

  async listOwnedBy(userId: string): Promise<BusinessSummary[]> {
    if (!UUID.test(userId)) return this.demo?.listOwnedBy(userId) ?? [];
    const found = await this.db.business.findMany({
      where: { ownerId: userId, owner: { role: "OWNER" } },
    });
    return found.map(summary);
  }

  async findOwned(
    userId: string,
    businessId: string,
  ): Promise<BusinessSummary | null> {
    const owned = await this.listOwnedBy(userId);
    return owned.find((b) => b.businessId === businessId) ?? null;
  }
}
