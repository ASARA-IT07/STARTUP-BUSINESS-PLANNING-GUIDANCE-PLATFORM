import { Injectable } from '@nestjs/common';
import {
  OrganizationEmploymentType as PrismaEmploymentType,
  type OrganizationEmploymentType as PrismaEmploymentTypeValue,
} from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateEquipmentInput,
  CreateRoleInput,
  CreateTeamMemberInput,
  UpdateEquipmentInput,
  UpdateRoleInput,
  UpdateTeamMemberInput,
} from './organization.dto.js';
import type {
  EmploymentType,
  BusinessRecord,
  OrganizationWorkspace,
  TeamMemberRecord,
} from './organization.types.js';
import type { OrganizationRepository } from './organization.repository.js';

const employmentTypeValues: Record<EmploymentType, PrismaEmploymentTypeValue> =
  {
    'Full-time': PrismaEmploymentType.FullTime,
    'Part-time': PrismaEmploymentType.PartTime,
    Contract: PrismaEmploymentType.Contract,
  };

function employmentTypeLabel(value: PrismaEmploymentTypeValue): EmploymentType {
  switch (value) {
    case PrismaEmploymentType.FullTime:
      return 'Full-time';
    case PrismaEmploymentType.PartTime:
      return 'Part-time';
    case PrismaEmploymentType.Contract:
      return 'Contract';
  }
}

async function replaceMemberSkills(
  tx: Prisma.TransactionClient,
  businessId: string,
  memberId: string,
  skills: string[],
): Promise<void> {
  await tx.organizationTeamMemberSkill.deleteMany({
    where: { businessId, teamMemberId: memberId },
  });
  for (const value of skills) {
    const name = value.trim();
    const skill = await tx.organizationSkill.upsert({
      where: { normalizedName: name.toLowerCase() },
      create: { name, normalizedName: name.toLowerCase() },
      update: {},
    });
    await tx.organizationTeamMemberSkill.create({
      data: { businessId, teamMemberId: memberId, skillId: skill.id },
    });
  }
}

async function replaceRoleSkills(
  tx: Prisma.TransactionClient,
  businessId: string,
  roleId: string,
  skills: string[],
): Promise<void> {
  await tx.organizationRoleRequiredSkill.deleteMany({
    where: { businessId, roleId },
  });
  for (const value of skills) {
    const name = value.trim();
    const skill = await tx.organizationSkill.upsert({
      where: { normalizedName: name.toLowerCase() },
      create: { name, normalizedName: name.toLowerCase() },
      update: {},
    });
    await tx.organizationRoleRequiredSkill.create({
      data: { businessId, roleId, skillId: skill.id },
    });
  }
}

function skillNames(
  links: { skill: { name: string } }[],
): string[] {
  return links.map((link) => link.skill.name);
}

@Injectable()
export class PrismaOrganizationRepository implements OrganizationRepository {
  constructor(private readonly db: PrismaService) {}

  async getWorkspace(
    businessId: string,
  ): Promise<OrganizationWorkspace | null> {
    const business = await this.db.business.findUnique({
      where: { id: businessId },
      select: { id: true, name: true },
    });
    if (!business) return null;

    const [memberRows, roleRows, equipmentRows] = await Promise.all([
      this.db.organizationTeamMember.findMany({
        where: { businessId },
        include: { skills: { include: { skill: true } } },
        orderBy: { name: 'asc' },
      }),
      this.db.organizationRole.findMany({
        where: { businessId },
        include: {
          assignedMember: { include: { skills: { include: { skill: true } } } },
          requiredSkills: { include: { skill: true } },
        },
        orderBy: { title: 'asc' },
      }),
      this.db.organizationEquipmentItem.findMany({
        where: { businessId },
        orderBy: { name: 'asc' },
      }),
    ]);

    const businessRecord: BusinessRecord = {
      id: business.id,
      name: business.name || 'your business',
      currency: 'LKR',
    };
    const members: TeamMemberRecord[] = memberRows.map((row) => ({
      id: row.id,
      businessId: row.businessId,
      name: row.name,
      contact: row.contact,
      weeklyCapacity: row.weeklyCapacity,
      workload: row.workload,
      employmentType: employmentTypeLabel(row.employmentType),
      skills: skillNames(row.skills),
    }));
    const roles = roleRows.map((row) => ({
      id: row.id,
      businessId: row.businessId,
      title: row.title,
      priority: row.priority,
      assignedMemberId: row.assignedMemberId,
      assignedMemberName: row.assignedMember?.name ?? null,
      assignedMemberSkills: row.assignedMember
        ? skillNames(row.assignedMember.skills)
        : [],
      requiredSkills: skillNames(row.requiredSkills),
    }));
    const equipmentItems = equipmentRows.map((row) => ({
      id: row.id,
      businessId: row.businessId,
      name: row.name,
      category: row.category,
      priority: row.priority,
      status: row.status,
      quantity: row.quantity,
      unitCost: Number(row.unitCost),
      notes: row.notes ?? '',
    }));

    return { business: businessRecord, members, roles, equipmentItems };
  }

  async hasTeamMember(businessId: string, memberId: string): Promise<boolean> {
    return Boolean(
      await this.db.organizationTeamMember.findFirst({
        where: { id: memberId, businessId },
        select: { id: true },
      }),
    );
  }

  async createTeamMember(
    businessId: string,
    input: CreateTeamMemberInput,
  ): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const member = await tx.organizationTeamMember.create({
        data: {
          businessId,
          name: input.name,
          contact: input.contact,
          weeklyCapacity: input.weeklyCapacity,
          workload: input.workload,
          employmentType: employmentTypeValues[input.employmentType],
        },
        select: { id: true },
      });
      await replaceMemberSkills(tx, businessId, member.id, input.skills);
    });
  }

  async updateTeamMember(
    businessId: string,
    memberId: string,
    input: UpdateTeamMemberInput,
  ): Promise<boolean> {
    return this.db.$transaction(async (tx) => {
      const member = await tx.organizationTeamMember.findFirst({
        where: { id: memberId, businessId },
        select: { id: true },
      });
      if (!member) return false;

      const { skills, employmentType, ...fields } = input;
      const data = {
        ...fields,
        ...(employmentType === undefined
          ? {}
          : { employmentType: employmentTypeValues[employmentType] }),
      };
      if (Object.keys(data).length > 0) {
        await tx.organizationTeamMember.updateMany({
          where: { id: memberId, businessId },
          data,
        });
      }
      if (skills !== undefined) {
        await replaceMemberSkills(tx, businessId, memberId, skills);
      }
      return true;
    });
  }

  async deleteTeamMember(
    businessId: string,
    memberId: string,
  ): Promise<boolean> {
    return this.db.$transaction(async (tx) => {
      await tx.organizationRole.updateMany({
        where: { businessId, assignedMemberId: memberId },
        data: { assignedMemberId: null },
      });
      const result = await tx.organizationTeamMember.deleteMany({
        where: { id: memberId, businessId },
      });
      return result.count > 0;
    });
  }

  async createRole(
    businessId: string,
    input: CreateRoleInput,
  ): Promise<void> {
    await this.db.$transaction(async (tx) => {
      const role = await tx.organizationRole.create({
        data: {
          businessId,
          title: input.title,
          priority: input.priority,
          assignedMemberId: input.assignedMemberId,
        },
        select: { id: true },
      });
      await replaceRoleSkills(tx, businessId, role.id, input.requiredSkills);
    });
  }

  async updateRole(
    businessId: string,
    roleId: string,
    input: UpdateRoleInput,
  ): Promise<boolean> {
    return this.db.$transaction(async (tx) => {
      const role = await tx.organizationRole.findFirst({
        where: { id: roleId, businessId },
        select: { id: true },
      });
      if (!role) return false;

      const { requiredSkills, ...fields } = input;
      if (Object.keys(fields).length > 0) {
        await tx.organizationRole.updateMany({
          where: { id: roleId, businessId },
          data: fields,
        });
      }
      if (requiredSkills !== undefined) {
        await replaceRoleSkills(tx, businessId, roleId, requiredSkills);
      }
      return true;
    });
  }

  async deleteRole(businessId: string, roleId: string): Promise<boolean> {
    const result = await this.db.organizationRole.deleteMany({
      where: { id: roleId, businessId },
    });
    return result.count > 0;
  }

  async createEquipment(
    businessId: string,
    input: CreateEquipmentInput,
  ): Promise<void> {
    await this.db.organizationEquipmentItem.create({
      data: {
        businessId,
        name: input.name,
        category: input.category,
        priority: input.priority,
        status: input.status,
        quantity: input.quantity,
        unitCost: input.unitCost.toFixed(2),
        notes: input.notes,
      },
    });
  }

  async updateEquipment(
    businessId: string,
    itemId: string,
    input: UpdateEquipmentInput,
  ): Promise<boolean> {
    const { unitCost, ...fields } = input;
    const result = await this.db.organizationEquipmentItem.updateMany({
      where: { id: itemId, businessId },
      data: {
        ...fields,
        ...(unitCost === undefined ? {} : { unitCost: unitCost.toFixed(2) }),
      },
    });
    return result.count > 0;
  }

  async deleteEquipment(businessId: string, itemId: string): Promise<boolean> {
    const result = await this.db.organizationEquipmentItem.deleteMany({
      where: { id: itemId, businessId },
    });
    return result.count > 0;
  }
}
