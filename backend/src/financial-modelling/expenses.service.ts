import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import type { Expense } from "../generated/prisma/client.js";
import { isMissing } from "../prod-servs/prod-servs.helpers.js";
import type {
  CreateExpenseBody,
  UpdateExpenseBody,
} from "./expenses.schemas.js";

// Every method takes the business id, so a user only reaches their own expenses.
@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(businessId: string) {
    const rows = await this.prisma.expense.findMany({
      where: { businessId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(toExpense);
  }

  async create(businessId: string, body: CreateExpenseBody) {
    return toExpense(
      await this.prisma.expense.create({ data: { businessId, ...body } }),
    );
  }

  async update(businessId: string, id: string, body: UpdateExpenseBody) {
    try {
      return toExpense(
        await this.prisma.expense.update({
          where: { id, businessId },
          data: body,
        }),
      );
    } catch (error) {
      throw explain(error);
    }
  }

  async remove(businessId: string, id: string): Promise<void> {
    try {
      await this.prisma.expense.delete({ where: { id, businessId } });
    } catch (error) {
      throw explain(error);
    }
  }
}

const toExpense = ({ id, name, monthlyAmount }: Expense) => ({
  id,
  name,
  monthlyAmount: monthlyAmount.toNumber(),
});

const explain = (error: unknown): unknown =>
  isMissing(error) ? new NotFoundException("Expense not found") : error;
