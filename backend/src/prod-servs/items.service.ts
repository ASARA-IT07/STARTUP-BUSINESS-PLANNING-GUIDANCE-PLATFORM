import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import type { ItemType, Prisma } from "../generated/prisma/client.js";
import type { CreateItemBody, UpdateItemBody } from "./items.schemas.js";
import { isDuplicate, isMissing } from "./prod-servs.helpers.js";

const WITH_CATEGORY = {
  category: { select: { id: true, name: true } },
} satisfies Prisma.ItemInclude;

type ItemRow = Prisma.ItemGetPayload<{ include: typeof WITH_CATEGORY }>;

// Products and services. Every method takes the business id, so a user only
// reaches their own items.
@Injectable()
export class ItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(businessId: string, type?: ItemType) {
    const rows = await this.prisma.item.findMany({
      where: { businessId, type },
      orderBy: { code: "asc" },
      include: WITH_CATEGORY,
    });
    return rows.map(toItem);
  }

  async find(businessId: string, id: string) {
    const row = await this.prisma.item.findUnique({
      where: { id, businessId },
      include: WITH_CATEGORY,
    });
    if (!row) throw new NotFoundException("Item not found");
    return toItem(row);
  }

  async create(businessId: string, body: CreateItemBody) {
    await this.checkCategory(businessId, body.categoryId, body.type);
    try {
      const row = await this.prisma.item.create({
        data: { businessId, ...body },
        include: WITH_CATEGORY,
      });
      return toItem(row);
    } catch (error) {
      throw explain(error);
    }
  }

  async update(businessId: string, id: string, body: UpdateItemBody) {
    const { type } = await this.find(businessId, id);
    if (body.categoryId)
      await this.checkCategory(businessId, body.categoryId, type);
    try {
      const row = await this.prisma.item.update({
        where: { id, businessId },
        data: body,
        include: WITH_CATEGORY,
      });
      return toItem(row);
    } catch (error) {
      throw explain(error);
    }
  }

  async remove(businessId: string, id: string): Promise<void> {
    try {
      await this.prisma.item.delete({ where: { id, businessId } });
    } catch (error) {
      throw explain(error);
    }
  }

  // The category must be this business's own, and of the same type as the item.
  private async checkCategory(businessId: string, id: string, type: ItemType) {
    const found = await this.prisma.category.findUnique({
      where: { id, businessId, type },
      select: { id: true },
    });
    if (!found)
      throw new BadRequestException(
        `Choose one of your ${type.toLowerCase()} categories`,
      );
  }
}

// What the pages get: prices as numbers, plus the values we never store.
function toItem(row: ItemRow) {
  return {
    id: row.id,
    type: row.type,
    code: row.code,
    name: row.name,
    description: row.description,
    category: row.category,
    sellingPrice: row.sellingPrice.toNumber(),
    costPrice: row.costPrice.toNumber(),
    profitPerUnit: row.sellingPrice.minus(row.costPrice).toNumber(),
    stockQuantity: row.stockQuantity,
    lowStockLevel: row.lowStockLevel,
    unit: row.unit,
    status: stockStatus(row),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function stockStatus({ type, stockQuantity, lowStockLevel }: ItemRow) {
  // A service with no alert level uses no materials (tutoring, for example), so
  // it cannot run out.
  if (type === "SERVICE" && lowStockLevel === 0) return "Active";
  if (stockQuantity === 0) return "Out of Stock";
  return stockQuantity <= lowStockLevel ? "Low Stock" : "Active";
}

// Turns a database error into a message the page can show.
function explain(error: unknown): unknown {
  if (isDuplicate(error))
    return new ConflictException("You already have an item with this ID");
  if (isMissing(error)) return new NotFoundException("Item not found");
  return error;
}
