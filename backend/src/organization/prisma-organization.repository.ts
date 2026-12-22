import { Injectable } from '@nestjs/common';
import { db } from '../prisma/db.js';
import type {
  CreateEquipmentInput,
  CreateOrganizationInput,
  CreateRoleInput,
  CreateTeamMemberInput,
  UpdateEquipmentInput,
  UpdateOrganizationInput,
  UpdateRoleInput,
  UpdateTeamMemberInput,
} from './organization.dto';
import type {
  OrganizationRecord,
  OrganizationWorkspace,
  TeamMemberRecord,
} from './organization.types';
import type { OrganizationRepository } from './organization.repository';

type TransactionClient = { orm: typeof db.orm };

type SkillRecord = {
  id: number;
  name: string;
  normalizedName: string;
};

type SkillUpsertInput = {
  create: { name: string; normalizedName: string };
  update: { normalizedName: string };
  conflictOn: { normalizedName: string };
};

type SkillTransactionClient = {
  orm: {
    public: {
      Skill: {
        upsert(input: SkillUpsertInput): Promise<SkillRecord>;
      };
    };
  };
};

function organizationRecord(row: {
  id: number;
  name: string;
  currency: string;
}): OrganizationRecord {
  return { id: row.id, name: row.name, currency: row.currency };
}

/** Creates or reuses the global Skill row identified by its normalized name.
 * This is shared across organizations; organization membership is represented
 * by the TeamMemberSkill and RoleRequiredSkill links.
 */
export async function findOrCreateSkill(
  tx: SkillTransactionClient,
  value: string,
): Promise<SkillRecord> {
  const name = value.trim();
  const normalizedName = name.toLowerCase();
  return tx.orm.public.Skill.upsert({
    create: { name, normalizedName },
    update: { normalizedName },
    conflictOn: { normalizedName },
  });
}

/** Replaces all skill links for a team member inside the caller's transaction. */
async function replaceMemberSkills(
  tx: TransactionClient,
  memberId: number,
  skills: string[],
): Promise<void> {
  await tx.orm.public.TeamMemberSkill.where({
    teamMemberId: memberId,
  }).deleteAll();
  for (const name of skills) {
    const skill = await findOrCreateSkill(tx, name);
    await tx.orm.public.TeamMemberSkill.create({
      teamMemberId: memberId,
      skillId: skill.id,
    });
  }
}

/** Replaces all required-skill links for a role inside the caller's transaction. */
async function replaceRoleSkills(
  tx: TransactionClient,
  roleId: number,
  skills: string[],
): Promise<void> {
  await tx.orm.public.RoleRequiredSkill.where({ roleId }).deleteAll();
  for (const name of skills) {
    const skill = await findOrCreateSkill(tx, name);
    await tx.orm.public.RoleRequiredSkill.create({
      roleId,
      skillId: skill.id,
    });
  }
}

@Injectable()
export class PrismaOrganizationRepository implements OrganizationRepository {
  async listOrganizations(): Promise<OrganizationRecord[]> {
    const rows = await db.orm.public.Organization.orderBy((organization) =>
      organization.name.asc(),
    ).all();
    return rows.map(organizationRecord);
  }

  async getOrganization(
    organizationId: number,
  ): Promise<OrganizationRecord | null> {
    const row = await db.orm.public.Organization.first({ id: organizationId });
    return row ? organizationRecord(row) : null;
  }

  async createOrganization(
    input: CreateOrganizationInput,
  ): Promise<OrganizationRecord> {
    const row = await db.orm.public.Organization.create(input);
    return organizationRecord(row);
  }

  async updateOrganization(
    organizationId: number,
    input: UpdateOrganizationInput,
  ): Promise<OrganizationRecord | null> {
    const row = await db.orm.public.Organization.where({
      id: organizationId,
    }).update(input);
    return row ? organizationRecord(row) : null;
  }

  /**
   * Loads a complete organization workspace.
   * Member, role, and equipment queries are restricted by organizationId.
   * Returns null when the organization itself does not exist.
   */
  async getWorkspace(
    organizationId: number,
  ): Promise<OrganizationWorkspace | null> {
    const organization = await this.getOrganization(organizationId);
    if (!organization) return null;

    const [memberRows, roleRows, equipmentRows] = await Promise.all([
      db.orm.public.TeamMember.where({ organizationId })
        .include('skills', (links) =>
          links.include('skill', (skill) => skill.select('name')),
        )
        .orderBy((member) => member.name.asc())
        .all(),
      db.orm.public.Role.where({ organizationId })
        .include('assignedMember', (member) =>
          member.include('skills', (links) =>
            links.include('skill', (skill) => skill.select('name')),
          ),
        )
        .include('requiredSkills', (links) =>
          links.include('skill', (skill) => skill.select('name')),
        )
        .orderBy((role) => role.title.asc())
        .all(),
      db.orm.public.EquipmentItem.where({ organizationId })
        .orderBy((item) => item.name.asc())
        .all(),
    ]);

    const members: TeamMemberRecord[] = memberRows.map((row) => ({
      id: row.id,
      organizationId: row.organizationId,
      name: row.name,
      contact: row.contact,
      weeklyCapacity: row.weeklyCapacity,
      workload: row.workload,
      employmentType: row.employmentType,
      skills: row.skills.map((link) => {
        if (!link.skill)
          throw new Error('A team member skill link has no skill.');
        return link.skill.name;
      }),
    }));

    const roles = roleRows.map((row) => ({
      id: row.id,
      organizationId: row.organizationId,
      title: row.title,
      priority: row.priority,
      assignedMemberId: row.assignedMemberId,
      assignedMemberName: row.assignedMember?.name ?? null,
      assignedMemberSkills:
        row.assignedMember?.skills.map((link) => {
          if (!link.skill)
            throw new Error('A team member skill link has no skill.');
          return link.skill.name;
        }) ?? [],
      requiredSkills: row.requiredSkills.map((link) => {
        if (!link.skill) throw new Error('A required skill link has no skill.');
        return link.skill.name;
      }),
    }));

    const equipmentItems = equipmentRows.map((row) => ({
      id: row.id,
      organizationId: row.organizationId,
      name: row.name,
      category: row.category,
      priority: row.priority,
      status: row.status,
      quantity: row.quantity,
      unitCost: Number(row.unitCost),
      notes: row.notes ?? '',
    }));

    return { organization, members, roles, equipmentItems };
  }

  async hasTeamMember(
    organizationId: number,
    memberId: number,
  ): Promise<boolean> {
    return Boolean(
      await db.orm.public.TeamMember.first({ id: memberId, organizationId }),
    );
  }

  async createTeamMember(
    organizationId: number,
    input: CreateTeamMemberInput,
  ): Promise<void> {
    await db.transaction(async (tx) => {
      const member = await tx.orm.public.TeamMember.create({
        organizationId,
        name: input.name,
        contact: input.contact,
        weeklyCapacity: input.weeklyCapacity,
        workload: input.workload,
        employmentType: input.employmentType,
      });
      await replaceMemberSkills(tx, member.id, input.skills);
    });
  }

  async updateTeamMember(
    organizationId: number,
    memberId: number,
    input: UpdateTeamMemberInput,
  ): Promise<boolean> {
    return db.transaction(async (tx) => {
      const member = await tx.orm.public.TeamMember.first({
        id: memberId,
        organizationId,
      });
      if (!member) return false;

      const { skills, ...fields } = input;
      if (Object.keys(fields).length > 0) {
        await tx.orm.public.TeamMember.where({
          id: memberId,
          organizationId,
        }).update(fields);
      }
      if (skills !== undefined) {
        await replaceMemberSkills(tx, memberId, skills);
      }
      return true;
    });
  }

  async deleteTeamMember(
    organizationId: number,
    memberId: number,
  ): Promise<boolean> {
    const deleted = await db.orm.public.TeamMember.where({
      id: memberId,
      organizationId,
    }).delete();
    return deleted !== null;
  }

  async createRole(
    organizationId: number,
    input: CreateRoleInput,
  ): Promise<void> {
    await db.transaction(async (tx) => {
      const role = await tx.orm.public.Role.create({
        organizationId,
        title: input.title,
        priority: input.priority,
        assignedMemberId: input.assignedMemberId,
        assignedMemberOrganizationId:
          input.assignedMemberId === null ? null : organizationId,
      });
      await replaceRoleSkills(tx, role.id, input.requiredSkills);
    });
  }

  async updateRole(
    organizationId: number,
    roleId: number,
    input: UpdateRoleInput,
  ): Promise<boolean> {
    return db.transaction(async (tx) => {
      const role = await tx.orm.public.Role.first({
        id: roleId,
        organizationId,
      });
      if (!role) return false;

      const { requiredSkills, assignedMemberId, ...fields } = input;
      const updateFields: {
        title?: string;
        priority?: CreateRoleInput['priority'];
        assignedMemberId?: number | null;
        assignedMemberOrganizationId?: number | null;
      } = { ...fields };
      if (assignedMemberId !== undefined) {
        updateFields.assignedMemberId = assignedMemberId;
        updateFields.assignedMemberOrganizationId =
          assignedMemberId === null ? null : organizationId;
      }
      if (Object.keys(updateFields).length > 0) {
        await tx.orm.public.Role.where({ id: roleId, organizationId }).update(
          updateFields,
        );
      }
      if (requiredSkills !== undefined) {
        await replaceRoleSkills(tx, roleId, requiredSkills);
      }
      return true;
    });
  }

  async deleteRole(organizationId: number, roleId: number): Promise<boolean> {
    const deleted = await db.orm.public.Role.where({
      id: roleId,
      organizationId,
    }).delete();
    return deleted !== null;
  }

  async createEquipment(
    organizationId: number,
    input: CreateEquipmentInput,
  ): Promise<void> {
    await db.orm.public.EquipmentItem.create({
      organizationId,
      name: input.name,
      category: input.category,
      priority: input.priority,
      status: input.status,
      quantity: input.quantity,
      unitCost: input.unitCost.toFixed(2),
      notes: input.notes,
    });
  }

  async updateEquipment(
    organizationId: number,
    itemId: number,
    input: UpdateEquipmentInput,
  ): Promise<boolean> {
    const { unitCost, ...fields } = input;
    const updateFields = {
      ...fields,
      ...(unitCost === undefined ? {} : { unitCost: unitCost.toFixed(2) }),
    };
    const updated = await db.orm.public.EquipmentItem.where({
      id: itemId,
      organizationId,
    }).update(updateFields);
    return updated !== null;
  }

  async deleteEquipment(
    organizationId: number,
    itemId: number,
  ): Promise<boolean> {
    const deleted = await db.orm.public.EquipmentItem.where({
      id: itemId,
      organizationId,
    }).delete();
    return deleted !== null;
  }
}
