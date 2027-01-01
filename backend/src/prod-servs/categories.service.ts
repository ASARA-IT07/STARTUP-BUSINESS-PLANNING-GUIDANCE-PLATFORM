import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import type { ItemType } from "../generated/prisma/client.js";
import type {
  CreateCategoryBody,
  UpdateCategoryBody,
} from "./categories.schemas.js";
import { isDuplicate, isMissing, isStillUsed } from "./prod-servs.helpers.js";

const FIELDS = { id: true, type: true, name: true } as const;

// Every method takes the business id, so a user only reaches their own categories.
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  list(businessId: string, type?: ItemType) {
    return this.prisma.category.findMany({
      where: { businessId, type },
      orderBy: { name: "asc" },
      select: FIELDS,
    });
  }

  async create(businessId: string, body: CreateCategoryBody) {
    try {
      return await this.prisma.category.create({
        data: { businessId, ...body },
        select: FIELDS,
      });
    } catch (error) {
      throw explain(error);
    }
  }

  async update(businessId: string, id: string, body: UpdateCategoryBody) {
    try {
      return await this.prisma.category.update({
        where: { id, businessId },
        data: body,
        select: FIELDS,
      });
    } catch (error) {
      throw explain(error);
    }
  }

  async remove(businessId: string, id: string): Promise<void> {
    try {
      await this.prisma.category.delete({ where: { id, businessId } });
    } catch (error) {
      throw explain(error);
    }
  }
}

// Turns a database error into a message the page can show.
function explain(error: unknown): unknown {
  if (isDuplicate(error))
    return new ConflictException("You already have a category with this name");
  if (isStillUsed(error))
    return new ConflictException(
      "This category still has items. Move or delete them first",
    );
  if (isMissing(error)) return new NotFoundException("Category not found");
  return error;
}
