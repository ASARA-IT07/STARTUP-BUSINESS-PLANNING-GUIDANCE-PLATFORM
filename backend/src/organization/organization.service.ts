import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateEquipmentInput,
  CreateOrganizationInput,
  CreateRoleInput,
  CreateTeamMemberInput,
  UpdateEquipmentInput,
  UpdateOrganizationInput,
  UpdateRoleInput,
  UpdateTeamMemberInput,
} from './organization.dto.js';
import {
  ORGANIZATION_REPOSITORY,
  type OrganizationRepository,
} from './organization.repository.js';
import {
  GeminiSkillMatchingService,
  type SkillMatchSuggestion,
} from './gemini-skill-matching.service.js';
import type {
  GapView,
  OrganizationDashboard,
  OrganizationRecord,
  RolePriority,
  RoleView,
  TeamMemberView,
} from './organization.types';
import { WORKLOAD_OVERLOAD_THRESHOLD } from './organization.constants';

const rolePriorityRank: Record<RolePriority, number> = {
  Urgent: 0,
  Medium: 1,
  Low: 2,
};

function normalizeSkillName(value: string): string {
  return value.trim().toLowerCase();
}

function requirePositiveId(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new BadRequestException(`${label} must be a positive integer.`);
  }
}

@Injectable()
export class OrganizationService {
  constructor(
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly repository: OrganizationRepository,
    private readonly geminiSkillMatchingService: GeminiSkillMatchingService,
  ) {}

  listOrganizations(): Promise<OrganizationRecord[]> {
    return this.repository.listOrganizations();
  }

  async getOrganization(organizationId: number): Promise<OrganizationRecord> {
    requirePositiveId(organizationId, 'organizationId');
    const organization = await this.repository.getOrganization(organizationId);
    if (!organization) throw new NotFoundException('Organization not found.');
    return organization;
  }

  createOrganization(
    input: CreateOrganizationInput,
  ): Promise<OrganizationRecord> {
    return this.repository.createOrganization(input);
  }

  async updateOrganization(
    organizationId: number,
    input: UpdateOrganizationInput,
  ): Promise<OrganizationRecord> {
    requirePositiveId(organizationId, 'organizationId');
    const organization = await this.repository.updateOrganization(
      organizationId,
      input,
    );
    if (!organization) throw new NotFoundException('Organization not found.');
    return organization;
  }

  /**
   * Builds the dashboard for one organization from its scoped workspace.
   * It derives role counts, normalized deterministic skill matches, gap rows,
   * missing-equipment cost totals, and summary metrics for API consumers.
   */
  async getDashboard(organizationId: number): Promise<OrganizationDashboard> {
    requirePositiveId(organizationId, 'organizationId');
    const workspace = await this.repository.getWorkspace(organizationId);
    if (!workspace) throw new NotFoundException('Organization not found.');

    const roleCounts = new Map<number, number>();
    for (const role of workspace.roles) {
      if (role.assignedMemberId !== null) {
        roleCounts.set(
          role.assignedMemberId,
          (roleCounts.get(role.assignedMemberId) ?? 0) + 1,
        );
      }
    }

    const members: TeamMemberView[] = workspace.members.map((member) => ({
      ...member,
      roleCount: roleCounts.get(member.id) ?? 0,
    }));

    const roles: RoleView[] = workspace.roles.map((role) => {
      // Deterministic matching trims and lowercases skill names; it does not
      // infer semantic relationships between different skill strings.
      const required = new Set(role.requiredSkills.map(normalizeSkillName));
      const memberSkills = new Set(
        role.assignedMemberSkills.map(normalizeSkillName),
      );
      const missingSkills = [...required]
        .filter((skill) => !memberSkills.has(skill))
        .map(
          (skill) =>
            role.requiredSkills.find(
              (name) => normalizeSkillName(name) === skill,
            ) ?? skill,
        );
      const unassigned = role.assignedMemberId === null;
      // An unassigned role is a Gap. Assigned roles are Good match only when
      // every normalized required skill is present; otherwise they are Partial match.
      const match = unassigned
        ? 'Gap'
        : missingSkills.length === 0
          ? 'Good match'
          : 'Partial match';
      const matchTone = unassigned
        ? role.priority === 'Urgent'
          ? 'danger'
          : role.priority === 'Medium'
            ? 'warning'
            : 'neutral'
        : missingSkills.length === 0
          ? 'good'
          : 'warning';
      return {
        id: role.id,
        title: role.title,
        priority: role.priority,
        assignedMemberId: role.assignedMemberId,
        assignedTo: role.assignedMemberName ?? 'Unassigned',
        requiredSkills: role.requiredSkills,
        missingSkills,
        match,
        matchTone,
      };
    });

    const gaps: GapView[] = [];
    for (const role of roles) {
      // Role gaps have no estimated cost in the current implementation.
      if (role.assignedMemberId === null) {
        gaps.push({
          id: `role-${role.id}`,
          description: `No one is assigned to ${role.title}`,
          type: 'Role',
          priority: role.priority,
          estimatedCost: null,
        });
      } else if (role.missingSkills.length > 0) {
        gaps.push({
          id: `skill-${role.id}`,
          description: `${role.assignedTo} is missing ${role.missingSkills.join(', ')} for ${role.title}`,
          type: 'Skill mismatch',
          priority: role.priority,
          estimatedCost: null,
        });
      }
    }

    const missingEquipment = workspace.equipmentItems.filter(
      (item) => item.status === 'Missing',
    );
    for (const item of missingEquipment) {
      gaps.push({
        id: `equipment-${item.id}`,
        description: `Missing equipment: ${item.name}`,
        type: 'Equipment',
        priority: item.priority,
        // Missing-equipment estimate is unit cost multiplied by quantity.
        estimatedCost: item.unitCost * item.quantity,
      });
    }
    // Display gaps by priority, with Urgent first, then Medium and Low.
    gaps.sort(
      (first, second) =>
        rolePriorityRank[first.priority] - rolePriorityRank[second.priority] ||
        first.description.localeCompare(second.description),
    );

    const assignedRoles = roles.filter(
      (role) => role.assignedMemberId !== null,
    ).length;
    const skillMismatches = roles.filter(
      (role) => role.assignedMemberId !== null && role.missingSkills.length > 0,
    ).length;
    const missingEquipmentCost =
      Math.round(
        missingEquipment.reduce(
          (total, item) => total + item.unitCost * item.quantity,
          0,
        ) * 100,
      ) / 100;
    const gapsByPriority: Record<RolePriority, number> = {
      Urgent: 0,
      Medium: 0,
      Low: 0,
    };
    for (const gap of gaps) gapsByPriority[gap.priority] += 1;

    return {
      organization: workspace.organization,
      members,
      roles,
      equipmentItems: workspace.equipmentItems,
      gaps,
      summary: {
        teamMembers: members.length,
        roles: roles.length,
        assignedRoles,
        unassignedRoles: roles.length - assignedRoles,
        missingEquipment: missingEquipment.length,
        missingEquipmentCost,
        // The current UI and dashboard both treat workload above 100 as overloaded.
        overloadedMembers: members.filter(
          (member) => member.workload > WORKLOAD_OVERLOAD_THRESHOLD,
        ).length,
        skillMismatches,
        gapsByPriority,
      },
    };
  }

  async compareTeamMemberToRoleSkills(
    organizationId: number,
    roleId: number,
    teamMemberId: number,
  ): Promise<SkillMatchSuggestion[]> {
    requirePositiveId(organizationId, 'organizationId');
    requirePositiveId(roleId, 'roleId');
    requirePositiveId(teamMemberId, 'teamMemberId');

    const workspace = await this.repository.getWorkspace(organizationId);
    if (!workspace) throw new NotFoundException('Organization not found.');

    const teamMember = workspace.members.find(
      (member) => member.id === teamMemberId,
    );
    if (!teamMember) {
      throw new NotFoundException(
        'Team member not found in this organization.',
      );
    }

    const role = workspace.roles.find((item) => item.id === roleId);
    if (!role) {
      throw new NotFoundException('Role not found in this organization.');
    }

    return this.geminiSkillMatchingService.suggestMatches(
      teamMember.skills,
      role.requiredSkills,
    );
  }

  async createTeamMember(
    organizationId: number,
    input: CreateTeamMemberInput,
  ): Promise<void> {
    await this.getOrganization(organizationId);
    await this.repository.createTeamMember(organizationId, input);
  }

  async updateTeamMember(
    organizationId: number,
    memberId: number,
    input: UpdateTeamMemberInput,
  ): Promise<void> {
    requirePositiveId(memberId, 'memberId');
    await this.getOrganization(organizationId);
    if (
      !(await this.repository.updateTeamMember(organizationId, memberId, input))
    ) {
      throw new NotFoundException(
        'Team member not found in this organization.',
      );
    }
  }

  async deleteTeamMember(
    organizationId: number,
    memberId: number,
  ): Promise<void> {
    requirePositiveId(memberId, 'memberId');
    await this.getOrganization(organizationId);
    if (!(await this.repository.deleteTeamMember(organizationId, memberId))) {
      throw new NotFoundException(
        'Team member not found in this organization.',
      );
    }
  }

  async createRole(
    organizationId: number,
    input: CreateRoleInput,
  ): Promise<void> {
    await this.getOrganization(organizationId);
    await this.assertAssignedMemberBelongsToOrganization(
      organizationId,
      input.assignedMemberId,
    );
    await this.repository.createRole(organizationId, input);
  }

  async updateRole(
    organizationId: number,
    roleId: number,
    input: UpdateRoleInput,
  ): Promise<void> {
    requirePositiveId(roleId, 'roleId');
    await this.getOrganization(organizationId);
    if (input.assignedMemberId !== undefined) {
      await this.assertAssignedMemberBelongsToOrganization(
        organizationId,
        input.assignedMemberId,
      );
    }
    if (!(await this.repository.updateRole(organizationId, roleId, input))) {
      throw new NotFoundException('Role not found in this organization.');
    }
  }

  async assignRole(
    organizationId: number,
    roleId: number,
    memberId: number,
  ): Promise<void> {
    await this.updateRole(organizationId, roleId, {
      assignedMemberId: memberId,
    });
  }

  async unassignRole(organizationId: number, roleId: number): Promise<void> {
    await this.updateRole(organizationId, roleId, { assignedMemberId: null });
  }

  async deleteRole(organizationId: number, roleId: number): Promise<void> {
    requirePositiveId(roleId, 'roleId');
    await this.getOrganization(organizationId);
    if (!(await this.repository.deleteRole(organizationId, roleId))) {
      throw new NotFoundException('Role not found in this organization.');
    }
  }

  async createEquipment(
    organizationId: number,
    input: CreateEquipmentInput,
  ): Promise<void> {
    await this.getOrganization(organizationId);
    await this.repository.createEquipment(organizationId, input);
  }

  async updateEquipment(
    organizationId: number,
    itemId: number,
    input: UpdateEquipmentInput,
  ): Promise<void> {
    requirePositiveId(itemId, 'equipmentId');
    await this.getOrganization(organizationId);
    if (
      !(await this.repository.updateEquipment(organizationId, itemId, input))
    ) {
      throw new NotFoundException(
        'Equipment item not found in this organization.',
      );
    }
  }

  async deleteEquipment(organizationId: number, itemId: number): Promise<void> {
    requirePositiveId(itemId, 'equipmentId');
    await this.getOrganization(organizationId);
    if (!(await this.repository.deleteEquipment(organizationId, itemId))) {
      throw new NotFoundException(
        'Equipment item not found in this organization.',
      );
    }
  }

  private async assertAssignedMemberBelongsToOrganization(
    organizationId: number,
    memberId: number | null,
  ): Promise<void> {
    // A null assignment is allowed. Otherwise the member lookup is scoped to
    // the organization that owns the role.
    if (memberId === null) return;
    requirePositiveId(memberId, 'assignedMemberId');
    if (!(await this.repository.hasTeamMember(organizationId, memberId))) {
      throw new BadRequestException(
        'assignedMemberId must identify a team member in this organization.',
      );
    }
  }
}
