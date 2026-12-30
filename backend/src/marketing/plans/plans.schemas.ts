import { z } from "zod";

export const BudgetBandSchema = z.enum(["Low", "Medium", "High"]);
export type BudgetBandDto = z.infer<typeof BudgetBandSchema>;

export const PlanStatusSchema = z.enum(["Draft", "Completed", "Editing"]);

export const ChannelCategorySchema = z.enum([
  "organic",
  "paid",
  "retention",
  "brand",
]);

export const CreatePlanSchema = z.object({
  vision: z.string().trim().min(1, "Vision is required").max(500),
  mission: z.string().trim().min(1, "Mission is required").max(500),
  ageRange: z.string().trim().min(1, "Age range is required"),
  location: z.string().trim().min(1, "Location is required"),
  incomeLevel: z.string().trim().min(1, "Income level is required"),
  selectedProblems: z
    .array(z.string().trim().min(1))
    .min(1, "Select at least one customer problem"),
  selectedPlatforms: z
    .array(z.string().trim().min(1))
    .min(1, "Select at least one platform"),
  monthlyBudget: z
    .number()
    .int()
    .min(10_000, "Monthly budget must be at least LKR 10,000")
    .max(10_000_000),
  budgetBand: BudgetBandSchema.optional(),
  status: PlanStatusSchema.optional().default("Draft"),
});

export type CreatePlanDto = z.infer<typeof CreatePlanSchema>;

export const UpdatePlanSchema = CreatePlanSchema.partial();
export type UpdatePlanDto = z.infer<typeof UpdatePlanSchema>;

export const CreateChannelSchema = z.object({
  channelKey: z.string().trim().min(1, "Channel key is required").max(60),
  name: z.string().trim().min(1, "Channel name is required").max(80),
  category: ChannelCategorySchema.default("organic"),
  description: z.string().trim().max(300).optional().default(""),
  allocatedAmount: z.number().int().min(0).default(0),
  sharePercent: z.number().int().min(0).max(100).default(0),
  setupCompleted: z.boolean().optional().default(false),
  setupProgress: z.record(z.string(), z.unknown()).optional().default({}),
  isRecommended: z.boolean().optional().default(false),
});

export type CreateChannelDto = z.infer<typeof CreateChannelSchema>;

export const UpdateChannelSchema = CreateChannelSchema.partial();
export type UpdateChannelDto = z.infer<typeof UpdateChannelSchema>;

export const CreateTaskSchema = z.object({
  channelKey: z.string().trim().min(1, "Channel is required"),
  weekIndex: z.number().int().min(0).max(3),
  dayIndex: z.number().int().min(0).max(6),
  title: z.string().trim().min(1, "Task title is required").max(120),
  description: z.string().trim().max(400).optional().default(""),
  budget: z.number().int().min(0).default(0),
  completed: z.boolean().optional().default(false),
});

export type CreateTaskDto = z.infer<typeof CreateTaskSchema>;

export const UpdateTaskSchema = CreateTaskSchema.partial();
export type UpdateTaskDto = z.infer<typeof UpdateTaskSchema>;

export const SaveWorkspaceSchema = z.object({
  channels: z.array(CreateChannelSchema),
  tasks: z.array(CreateTaskSchema),
});
export type SaveWorkspaceDto = z.infer<typeof SaveWorkspaceSchema>;
