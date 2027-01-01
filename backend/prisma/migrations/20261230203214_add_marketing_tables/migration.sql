-- CreateEnum
CREATE TYPE "MarketingBudgetBand" AS ENUM ('Low', 'Medium', 'High');

-- CreateEnum
CREATE TYPE "MarketingPlanStatus" AS ENUM ('Draft', 'Completed', 'Editing');

-- CreateEnum
CREATE TYPE "MarketingChannelCategory" AS ENUM ('organic', 'paid', 'retention', 'brand');

-- CreateTable
CREATE TABLE "marketing_plans" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "vision" TEXT NOT NULL,
    "mission" TEXT NOT NULL,
    "age_range" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "income_level" TEXT NOT NULL,
    "selected_problems" TEXT[],
    "selected_platforms" TEXT[],
    "monthly_budget" INTEGER NOT NULL,
    "budget_band" "MarketingBudgetBand" NOT NULL,
    "status" "MarketingPlanStatus" NOT NULL DEFAULT 'Draft',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_plan_channels" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "channel_key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "MarketingChannelCategory" NOT NULL DEFAULT 'organic',
    "description" TEXT NOT NULL DEFAULT '',
    "allocated_amount" INTEGER NOT NULL DEFAULT 0,
    "share_percent" INTEGER NOT NULL DEFAULT 0,
    "setup_completed" BOOLEAN NOT NULL DEFAULT false,
    "setup_progress" JSONB NOT NULL DEFAULT '{}',
    "is_recommended" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_plan_channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_action_tasks" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "channel_key" TEXT NOT NULL,
    "week_index" INTEGER NOT NULL,
    "day_index" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "budget" INTEGER NOT NULL DEFAULT 0,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_action_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_service_providers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tagline" TEXT NOT NULL,
    "initials" TEXT NOT NULL,
    "logo_bg" TEXT NOT NULL,
    "categories" TEXT[],
    "business_types" TEXT[],
    "about" TEXT NOT NULL,
    "services" JSONB NOT NULL,
    "contacts" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_service_providers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "marketing_plans_business_id_updated_at_idx" ON "marketing_plans"("business_id", "updated_at");

-- CreateIndex
CREATE INDEX "marketing_plan_channels_plan_id_idx" ON "marketing_plan_channels"("plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "marketing_plan_channels_plan_id_channel_key_key" ON "marketing_plan_channels"("plan_id", "channel_key");

-- CreateIndex
CREATE INDEX "marketing_action_tasks_plan_id_idx" ON "marketing_action_tasks"("plan_id");

-- CreateIndex
CREATE INDEX "marketing_service_providers_categories_idx" ON "marketing_service_providers" USING GIN ("categories");

-- CreateIndex
CREATE INDEX "marketing_service_providers_business_types_idx" ON "marketing_service_providers" USING GIN ("business_types");

-- AddForeignKey
ALTER TABLE "marketing_plans" ADD CONSTRAINT "marketing_plans_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_plan_channels" ADD CONSTRAINT "marketing_plan_channels_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "marketing_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marketing_action_tasks" ADD CONSTRAINT "marketing_action_tasks_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "marketing_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
