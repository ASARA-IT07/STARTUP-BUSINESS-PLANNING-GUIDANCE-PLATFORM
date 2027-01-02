import { Inject, Injectable } from "@nestjs/common";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";
import { PrismaService } from "../../database/prisma.service.js";
import { BusinessContext, type BusinessSummary } from "./business-context.js";
import { fromAnswers } from "./business-answers.js";
import { MockBusinessContext } from "./mock-business-context.js";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Used wherever a business has no name yet, as on the dashboard.
const UNNAMED = "your business";

// The name and place come from the account, the rest from the questionnaire.
const OWNER = { select: { region: true, progress: true } } as const;
interface Row {
  id: string;
  name: string;
  owner: { region: string | null; progress: { answers: unknown } | null };
}
const summary = ({ id, name, owner }: Row): BusinessSummary => ({
  businessId: id,
  name: name || UNNAMED,
  location: owner.region?.trim() || null,
  registeredOn: null,
  ...fromAnswers((owner.progress?.answers ?? {}) as Record<string, unknown>),
});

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
      include: { owner: OWNER },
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
