CREATE TYPE "OrganizationEmploymentType" AS ENUM ('Full-time', 'Part-time', 'Contract');
CREATE TYPE "OrganizationPriority" AS ENUM ('Urgent', 'Medium', 'Low');
CREATE TYPE "OrganizationEquipmentCategory" AS ENUM ('Sales', 'Operations', 'Marketing', 'Finance');
CREATE TYPE "OrganizationEquipmentStatus" AS ENUM ('Missing', 'Owned');

CREATE TABLE "organization_team_members" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "weekly_capacity" INTEGER NOT NULL DEFAULT 40,
    "workload" INTEGER NOT NULL DEFAULT 0,
    "employment_type" "OrganizationEmploymentType" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "organization_team_members_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "organization_team_members_business_id_id_key"
        UNIQUE ("business_id", "id"),
    CONSTRAINT "organization_team_members_business_id_fkey"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "organization_roles" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "priority" "OrganizationPriority" NOT NULL,
    "assigned_member_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "organization_roles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "organization_roles_business_id_id_key"
        UNIQUE ("business_id", "id"),
    CONSTRAINT "organization_roles_business_id_fkey"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "organization_roles_assigned_member_fkey"
        FOREIGN KEY ("business_id", "assigned_member_id")
        REFERENCES "organization_team_members"("business_id", "id")
        ON DELETE NO ACTION ON UPDATE CASCADE
);

CREATE TABLE "organization_skills" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    CONSTRAINT "organization_skills_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "organization_skills_normalized_name_check"
        CHECK ("normalized_name" = lower(btrim("name")))
);

CREATE TABLE "organization_team_member_skills" (
    "business_id" UUID NOT NULL,
    "team_member_id" UUID NOT NULL,
    "skill_id" UUID NOT NULL,
    CONSTRAINT "organization_team_member_skills_pkey"
        PRIMARY KEY ("business_id", "team_member_id", "skill_id"),
    CONSTRAINT "organization_team_member_skills_member_fkey"
        FOREIGN KEY ("business_id", "team_member_id")
        REFERENCES "organization_team_members"("business_id", "id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "organization_team_member_skills_skill_fkey"
        FOREIGN KEY ("skill_id") REFERENCES "organization_skills"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "organization_role_required_skills" (
    "business_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "skill_id" UUID NOT NULL,
    CONSTRAINT "organization_role_required_skills_pkey"
        PRIMARY KEY ("business_id", "role_id", "skill_id"),
    CONSTRAINT "organization_role_required_skills_role_fkey"
        FOREIGN KEY ("business_id", "role_id")
        REFERENCES "organization_roles"("business_id", "id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "organization_role_required_skills_skill_fkey"
        FOREIGN KEY ("skill_id") REFERENCES "organization_skills"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "organization_equipment_items" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" "OrganizationEquipmentCategory" NOT NULL,
    "priority" "OrganizationPriority" NOT NULL,
    "status" "OrganizationEquipmentStatus" NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_cost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "organization_equipment_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "organization_equipment_items_business_id_fkey"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "organization_equipment_items_quantity_positive"
        CHECK ("quantity" > 0),
    CONSTRAINT "organization_equipment_items_unit_cost_nonnegative"
        CHECK ("unit_cost" >= 0)
);

CREATE INDEX "organization_team_members_business_id_name_idx"
    ON "organization_team_members"("business_id", "name");
CREATE INDEX "organization_roles_business_id_title_idx"
    ON "organization_roles"("business_id", "title");
CREATE UNIQUE INDEX "organization_skills_normalized_name_key"
    ON "organization_skills"("normalized_name");
CREATE INDEX "organization_team_member_skills_skill_id_idx"
    ON "organization_team_member_skills"("skill_id");
CREATE INDEX "organization_role_required_skills_skill_id_idx"
    ON "organization_role_required_skills"("skill_id");
CREATE INDEX "organization_equipment_items_business_id_name_idx"
    ON "organization_equipment_items"("business_id", "name");
