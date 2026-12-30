import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import { User } from "../../legal/auth/decorators.js";
import type { CurrentUser } from "../../legal/auth/current-user.js";
import { ZodPipe } from "../../legal/common/input.js";
import { CreateChannelSchema, CreatePlanSchema, CreateTaskSchema, SaveWorkspaceSchema, UpdateChannelSchema, UpdatePlanSchema, UpdateTaskSchema, type CreateChannelDto, type CreatePlanDto, type CreateTaskDto, type SaveWorkspaceDto, type UpdateChannelDto, type UpdatePlanDto, type UpdateTaskDto } from "./plans.schemas.js";
import { PlansService } from "./plans.service.js";

@Controller(["marketing/plans", "plans"])
export class PlansController {
  constructor(private readonly plans: PlansService, private readonly db: PrismaService) {}
  private async business(user: CurrentUser) {
    const business = await this.db.business.findUnique({ where: { ownerId: user.userId }, select: { id: true } });
    if (!business) throw new NotFoundException("Business not found");
    return business.id;
  }
  @Post() create(@User() user: CurrentUser, @Body(new ZodPipe(CreatePlanSchema)) dto: CreatePlanDto) { return this.business(user).then((id) => this.plans.createPlan(id, dto)); }
  @Get() list(@User() user: CurrentUser) { return this.business(user).then((id) => this.plans.findAllPlans(id)); }
  @Get(":id") get(@User() user: CurrentUser, @Param("id") id: string) { return this.business(user).then((b) => this.plans.findPlanById(id, b)); }
  @Patch(":id") update(@User() user: CurrentUser, @Param("id") id: string, @Body(new ZodPipe(UpdatePlanSchema)) dto: UpdatePlanDto) { return this.business(user).then((b) => this.plans.updatePlan(id, b, dto)); }
  @Delete(":id") remove(@User() user: CurrentUser, @Param("id") id: string) { return this.business(user).then((b) => this.plans.deletePlan(id, b)); }
  @Put(":id/workspace") save(@User() user: CurrentUser, @Param("id") id: string, @Body(new ZodPipe(SaveWorkspaceSchema)) dto: SaveWorkspaceDto) { return this.business(user).then((b) => this.plans.saveWorkspace(id, b, dto)); }
  @Get(":planId/channels") channels(@User() u: CurrentUser, @Param("planId") p: string) { return this.business(u).then((b) => this.plans.listChannels(p,b)); }
  @Post(":planId/channels") addChannel(@User() u: CurrentUser, @Param("planId") p: string, @Body(new ZodPipe(CreateChannelSchema)) d: CreateChannelDto) { return this.business(u).then((b) => this.plans.createChannel(p,b,d)); }
  @Patch(":planId/channels/:channelId") editChannel(@User() u: CurrentUser, @Param("planId") p: string, @Param("channelId") c: string, @Body(new ZodPipe(UpdateChannelSchema)) d: UpdateChannelDto) { return this.business(u).then((b) => this.plans.updateChannel(p,c,b,d)); }
  @Delete(":planId/channels/:channelId") removeChannel(@User() u: CurrentUser, @Param("planId") p: string, @Param("channelId") c: string) { return this.business(u).then((b) => this.plans.deleteChannel(p,c,b)); }
  @Get(":planId/tasks") tasks(@User() u: CurrentUser, @Param("planId") p: string) { return this.business(u).then((b) => this.plans.listTasks(p,b)); }
  @Post(":planId/tasks") addTask(@User() u: CurrentUser, @Param("planId") p: string, @Body(new ZodPipe(CreateTaskSchema)) d: CreateTaskDto) { return this.business(u).then((b) => this.plans.createTask(p,b,d)); }
  @Patch(":planId/tasks/:taskId") editTask(@User() u: CurrentUser, @Param("planId") p: string, @Param("taskId") t: string, @Body(new ZodPipe(UpdateTaskSchema)) d: UpdateTaskDto) { return this.business(u).then((b) => this.plans.updateTask(p,t,b,d)); }
  @Delete(":planId/tasks/:taskId") removeTask(@User() u: CurrentUser, @Param("planId") p: string, @Param("taskId") t: string) { return this.business(u).then((b) => this.plans.deleteTask(p,t,b)); }
}
