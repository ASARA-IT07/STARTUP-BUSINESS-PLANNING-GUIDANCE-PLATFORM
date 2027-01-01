import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import type { Prisma } from "../generated/prisma/client.js";
import { isMissing } from "../prod-servs/prod-servs.helpers.js";
import type { SaveAssumptionBody } from "./sales-assumptions.schemas.js";

const WITH_ITEM = {
  item: {
    select: {
      id: true,
      type: true,
      code: true,
      name: true,
      sellingPrice: true,
      costPrice: true,
    },
  },
} satisfies Prisma.SalesAssumptionInclude;

type AssumptionRow = Prisma.SalesAssumptionGetPayload<{
  include: typeof WITH_ITEM;
}>;

// Every method takes the business id, so a user only reaches their own items.
@Injectable()
export class SalesAssumptionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Items without saved assumptions are not listed. */
  async list(businessId: string) {
    return (await this.rows(businessId)).map(toAssumption);
  }

  rows(businessId: string): Promise<AssumptionRow[]> {
    return this.prisma.salesAssumption.findMany({
      where: { item: { businessId } },
      orderBy: { item: { code: "asc" } },
      include: WITH_ITEM,
    });
  }

  /** Saves the item's price and its assumptions together: both or neither. */
  async save(businessId: string, itemId: string, body: SaveAssumptionBody) {
    const { sellingPrice, ...numbers } = body;
    // The owner typed these numbers, so an earlier AI reason no longer applies.
    const data = { ...numbers, source: "MANUAL", aiReason: null } as const;
    try {
      const { salesAssumption } = await this.prisma.item.update({
        where: { id: itemId, businessId },
        data: {
          sellingPrice,
          salesAssumption: { upsert: { create: data, update: data } },
        },
        select: { salesAssumption: { include: WITH_ITEM } },
      });
      return toAssumption(salesAssumption!);
    } catch (error) {
      if (isMissing(error)) throw new NotFoundException("Item not found");
      throw error;
    }
  }

  /** Takes the item out of the projections. The item itself stays. */
  async remove(businessId: string, itemId: string): Promise<void> {
    const { count } = await this.prisma.salesAssumption.deleteMany({
      where: { itemId, item: { businessId } },
    });
    if (count === 0)
      throw new NotFoundException("This item has no sales assumptions");
  }
}

const toAssumption = ({ item, ...row }: AssumptionRow) => ({
  item: { id: item.id, type: item.type, code: item.code, name: item.name },
  sellingPrice: item.sellingPrice.toNumber(),
  expectedMonthlySales: row.expectedMonthlySales,
  monthlyGrowthPercent: row.monthlyGrowthPercent.toNumber(),
  projectionMonths: row.projectionMonths,
  source: row.source,
  aiReason: row.aiReason,
});
