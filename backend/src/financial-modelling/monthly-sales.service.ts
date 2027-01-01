import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import type { SaveMonthlySaleBody } from "./monthly-sales.schemas.js";
import { fromDate, monthOf, toDate } from "./months.js";
import { projectItem } from "./projections.js";

// Every method takes the business id, so a user only reaches their own items.
@Injectable()
export class MonthlySalesService {
  constructor(private readonly prisma: PrismaService) {}

  /** What the Sales Projections page shows for one item. */
  async project(businessId: string, itemId: string) {
    const item = await this.prisma.item.findUnique({
      where: { id: itemId, businessId },
      include: { salesAssumption: true, monthlySales: true },
    });
    if (!item) throw new NotFoundException("Item not found");
    const plan = item.salesAssumption;
    return {
      /** False until the Pricing page is saved for this item. */
      hasForecast: plan !== null,
      months: projectItem(
        item,
        // The plan starts in the month it was first saved.
        plan && { ...plan, startMonth: monthOf(plan.createdAt) },
        item.monthlySales.map((sale) => ({
          ...sale,
          month: fromDate(sale.month),
        })),
      ),
    };
  }

  /** Saves a month, or corrects one that was saved before. */
  async save(
    businessId: string,
    itemId: string,
    month: string,
    body: SaveMonthlySaleBody,
  ): Promise<void> {
    const item = await this.prisma.item.findUnique({
      where: { id: itemId, businessId },
      select: { sellingPrice: true, costPrice: true },
    });
    if (!item) throw new NotFoundException("Item not found");
    const key = { itemId, month: toDate(month) };
    await this.prisma.monthlySale.upsert({
      where: { itemId_month: key },
      create: { ...key, ...item, ...body },
      // A correction keeps the prices of the time.
      update: body,
    });
  }

  async remove(
    businessId: string,
    itemId: string,
    month: string,
  ): Promise<void> {
    const { count } = await this.prisma.monthlySale.deleteMany({
      where: { itemId, month: toDate(month), item: { businessId } },
    });
    if (count === 0)
      throw new NotFoundException("This month has no recorded sales");
  }
}
