import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import {
  CreateChannelDto,
  CreatePlanDto,
  CreateTaskDto,
  UpdateChannelDto,
  UpdatePlanDto,
  UpdateTaskDto,
  SaveWorkspaceDto,
} from "./plans.schemas.js";
import {
  generateRecommendedChannels,
  resolveBudgetBand,
} from "./recommendation.engine.js";

@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  async createPlan(businessId: string, dto: CreatePlanDto) {
    const budgetBand = resolveBudgetBand(dto.monthlyBudget);
    if (dto.budgetBand && dto.budgetBand !== budgetBand) {
      throw new BadRequestException("Budget band must match the monthly budget");
    }
    const recommendedChannels = generateRecommendedChannels(
      dto.monthlyBudget,
      dto.selectedPlatforms,
      budgetBand
    );

    return this.prisma.marketingPlan.create({
      data: {
        businessId,
        vision: dto.vision,
        mission: dto.mission,
        ageRange: dto.ageRange,
        location: dto.location,
        incomeLevel: dto.incomeLevel,
        selectedProblems: dto.selectedProblems,
        selectedPlatforms: dto.selectedPlatforms,
        monthlyBudget: dto.monthlyBudget,
        budgetBand,
        status: dto.status ?? "Draft",
        channels: {
          create: recommendedChannels.map((ch) => ({
            channelKey: ch.channelKey,
            name: ch.name,
            category: ch.category,
            description: ch.description,
            allocatedAmount: ch.allocatedAmount,
            sharePercent: ch.sharePercent,
            isRecommended: ch.isRecommended,
          })),
        },
      },
      include: {
        channels: { orderBy: { createdAt: "asc" } },
        tasks: { orderBy: [{ weekIndex: "asc" }, { dayIndex: "asc" }] },
      },
    });
  }

  async findAllPlans(businessId: string) {
    return this.prisma.marketingPlan.findMany({
      where: { businessId },
      orderBy: { updatedAt: "desc" },
      include: {
        channels: { orderBy: { createdAt: "asc" } },
        tasks: { orderBy: [{ weekIndex: "asc" }, { dayIndex: "asc" }] },
      },
    });
  }

  async findPlanById(id: string, businessId: string) {
    const plan = await this.prisma.marketingPlan.findUnique({
      where: { id, businessId },
      include: {
        channels: { orderBy: { createdAt: "asc" } },
        tasks: { orderBy: [{ weekIndex: "asc" }, { dayIndex: "asc" }] },
      },
    });
    if (!plan) {
      throw new NotFoundException(`Marketing plan "${id}" not found`);
    }
    return plan;
  }

  async updatePlan(id: string, businessId: string, dto: UpdatePlanDto) {
    const existing = await this.findPlanById(id, businessId);
    const nextBudget = dto.monthlyBudget ?? existing.monthlyBudget;
    const nextBand = resolveBudgetBand(nextBudget);
    if (dto.budgetBand && dto.budgetBand !== nextBand) {
      throw new BadRequestException("Budget band must match the monthly budget");
    }
    const allocated = existing.channels.reduce((sum, channel) => sum + channel.allocatedAmount, 0);
    if (dto.monthlyBudget !== undefined && allocated > nextBudget) {
      return this.prisma.$transaction(async (tx) => {
        let distributed = 0;
        const adjustedChannels = existing.channels.map((channel, index) => {
          const allocatedAmount = index === existing.channels.length - 1
            ? nextBudget - distributed
            : Math.floor((channel.allocatedAmount * nextBudget) / allocated);
          distributed += allocatedAmount;
          return { ...channel, allocatedAmount };
        });
        const allocationByChannel = new Map(
          adjustedChannels.map((channel) => [channel.channelKey, channel.allocatedAmount])
        );

        for (const channel of adjustedChannels) {
          await tx.marketingPlanChannel.update({
            where: { id: channel.id },
            data: {
              allocatedAmount: channel.allocatedAmount,
              sharePercent: nextBudget > 0
                ? Math.round((channel.allocatedAmount / nextBudget) * 100)
                : 0,
            },
          });
        }

        const tasksByChannel = new Map<string, typeof existing.tasks>();
        for (const task of existing.tasks) {
          tasksByChannel.set(task.channelKey, [
            ...(tasksByChannel.get(task.channelKey) ?? []),
            task,
          ]);
        }
        for (const [channelKey, tasks] of tasksByChannel) {
          const taskTotal = tasks.reduce((sum, task) => sum + task.budget, 0);
          const channelBudget = allocationByChannel.get(channelKey) ?? 0;
          if (taskTotal <= channelBudget) continue;
          let taskDistributed = 0;
          for (const [index, task] of tasks.entries()) {
            const budget = index === tasks.length - 1
              ? channelBudget - taskDistributed
              : Math.floor((task.budget * channelBudget) / taskTotal);
            taskDistributed += budget;
            await tx.marketingActionTask.update({ where: { id: task.id }, data: { budget } });
          }
        }

        return tx.marketingPlan.update({
          where: { id, businessId },
          data: {
            ...dto,
            monthlyBudget: nextBudget,
            budgetBand: nextBand,
          },
          include: {
            channels: { orderBy: { createdAt: "asc" } },
            tasks: { orderBy: [{ weekIndex: "asc" }, { dayIndex: "asc" }] },
          },
        });
      });
    }

    return this.prisma.marketingPlan.update({
      where: { id, businessId },
      data: {
        ...dto,
        monthlyBudget: nextBudget,
        budgetBand: nextBand,
      },
      include: {
        channels: { orderBy: { createdAt: "asc" } },
        tasks: { orderBy: [{ weekIndex: "asc" }, { dayIndex: "asc" }] },
      },
    });
  }

  async deletePlan(id: string, businessId: string) {
    await this.findPlanById(id, businessId);
    await this.prisma.marketingPlan.delete({ where: { id } });
    return { deleted: true, id };
  }

  async saveWorkspace(id: string, businessId: string, dto: SaveWorkspaceDto) {
    const plan = await this.findPlanById(id, businessId);
    const allocated = dto.channels.reduce((sum, channel) => sum + channel.allocatedAmount, 0);
    if (allocated > plan.monthlyBudget) {
      throw new BadRequestException("Channel allocations cannot exceed the monthly budget");
    }
    const channelBudgets = new Map(dto.channels.map((channel) => [channel.channelKey, channel.allocatedAmount]));
    const usedByChannel = new Map<string, number>();
    for (const task of dto.tasks) {
      const total = (usedByChannel.get(task.channelKey) ?? 0) + task.budget;
      if (total > (channelBudgets.get(task.channelKey) ?? 0)) {
        throw new BadRequestException(`Task budgets exceed the allocation for ${task.channelKey}`);
      }
      usedByChannel.set(task.channelKey, total);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.marketingActionTask.deleteMany({ where: { planId: id } });
      await tx.marketingPlanChannel.deleteMany({ where: { planId: id } });
      if (dto.channels.length) {
        await tx.marketingPlanChannel.createMany({
          data: dto.channels.map((channel) => ({
            planId: id,
            channelKey: channel.channelKey,
            name: channel.name,
            category: channel.category,
            description: channel.description,
            allocatedAmount: channel.allocatedAmount,
            sharePercent: channel.sharePercent,
            setupCompleted: channel.setupCompleted,
            setupProgress: channel.setupProgress as object,
            isRecommended: channel.isRecommended,
          })),
        });
      }
      if (dto.tasks.length) {
        await tx.marketingActionTask.createMany({
          data: dto.tasks.map((task) => ({
            planId: id,
            channelKey: task.channelKey,
            weekIndex: task.weekIndex,
            dayIndex: task.dayIndex,
            title: task.title,
            description: task.description,
            budget: task.budget,
            completed: task.completed,
          })),
        });
      }
    });
    return this.findPlanById(id, businessId);
  }

  // --- Channels CRUD ---

  async listChannels(planId: string, businessId: string) {
    await this.findPlanById(planId, businessId);
    return this.prisma.marketingPlanChannel.findMany({
      where: { planId },
      orderBy: { createdAt: "asc" },
    });
  }

  async createChannel(planId: string, businessId: string, dto: CreateChannelDto) {
    const plan = await this.findPlanById(planId, businessId);

    const existing = await this.prisma.marketingPlanChannel.findUnique({
      where: { planId_channelKey: { planId, channelKey: dto.channelKey } },
    });
    if (existing) {
      throw new ConflictException(
        `Channel "${dto.channelKey}" already exists in this plan`
      );
    }

    const currentAllocated = plan.channels.reduce(
      (sum, ch) => sum + ch.allocatedAmount,
      0
    );
    if (currentAllocated + dto.allocatedAmount > plan.monthlyBudget) {
      throw new BadRequestException(
        `Channel allocation exceeds monthly budget (${plan.monthlyBudget})`
      );
    }

    return this.prisma.marketingPlanChannel.create({
      data: {
        planId,
        channelKey: dto.channelKey,
        name: dto.name,
        category: dto.category,
        description: dto.description,
        allocatedAmount: dto.allocatedAmount,
        sharePercent: dto.sharePercent,
        setupCompleted: dto.setupCompleted,
        setupProgress: dto.setupProgress as object,
        isRecommended: dto.isRecommended,
      },
    });
  }

  async updateChannel(planId: string, channelId: string, businessId: string, dto: UpdateChannelDto) {
    const plan = await this.findPlanById(planId, businessId);
    const channel = await this.prisma.marketingPlanChannel.findFirst({
      where: { id: channelId, planId },
    });
    if (!channel) {
      throw new NotFoundException(
        `Channel "${channelId}" not found in plan "${planId}"`
      );
    }

    if (dto.allocatedAmount !== undefined) {
      const otherAllocated = plan.channels
        .filter((ch) => ch.id !== channelId)
        .reduce((sum, ch) => sum + ch.allocatedAmount, 0);
      if (otherAllocated + dto.allocatedAmount > plan.monthlyBudget) {
        throw new BadRequestException(
          `Total channel allocations cannot exceed monthly budget (${plan.monthlyBudget})`
        );
      }
    }

    return this.prisma.marketingPlanChannel.update({
      where: { id: channelId },
      data: {
        ...dto,
        setupProgress: dto.setupProgress as object | undefined,
      },
    });
  }

  async deleteChannel(planId: string, channelId: string, businessId: string) {
    await this.findPlanById(planId, businessId);
    const channel = await this.prisma.marketingPlanChannel.findFirst({
      where: { id: channelId, planId },
    });
    if (!channel) {
      throw new NotFoundException(
        `Channel "${channelId}" not found in plan "${planId}"`
      );
    }
    await this.prisma.marketingPlanChannel.delete({ where: { id: channelId } });
    return { deleted: true, id: channelId };
  }

  // --- Action Tasks CRUD ---

  async listTasks(planId: string, businessId: string) {
    await this.findPlanById(planId, businessId);
    return this.prisma.marketingActionTask.findMany({
      where: { planId },
      orderBy: [{ weekIndex: "asc" }, { dayIndex: "asc" }],
    });
  }

  async createTask(planId: string, businessId: string, dto: CreateTaskDto) {
    await this.findPlanById(planId, businessId);
    return this.prisma.marketingActionTask.create({
      data: {
        planId,
        channelKey: dto.channelKey,
        weekIndex: dto.weekIndex,
        dayIndex: dto.dayIndex,
        title: dto.title,
        description: dto.description,
        budget: dto.budget,
        completed: dto.completed,
      },
    });
  }

  async updateTask(planId: string, taskId: string, businessId: string, dto: UpdateTaskDto) {
    await this.findPlanById(planId, businessId);
    const task = await this.prisma.marketingActionTask.findFirst({
      where: { id: taskId, planId },
    });
    if (!task) {
      throw new NotFoundException(
        `Task "${taskId}" not found in plan "${planId}"`
      );
    }
    return this.prisma.marketingActionTask.update({
      where: { id: taskId },
      data: dto,
    });
  }

  async deleteTask(planId: string, taskId: string, businessId: string) {
    await this.findPlanById(planId, businessId);
    const task = await this.prisma.marketingActionTask.findFirst({
      where: { id: taskId, planId },
    });
    if (!task) {
      throw new NotFoundException(
        `Task "${taskId}" not found in plan "${planId}"`
      );
    }
    await this.prisma.marketingActionTask.delete({ where: { id: taskId } });
    return { deleted: true, id: taskId };
  }
}
