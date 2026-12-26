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
  OrganizationDashboard,
  OrganizationRecord,
} from './organization.types';
import { MAX_DATABASE_INTEGER } from './organization.constants.js';

import {
  buildDashboardGaps,
  buildDashboardSummary,
  buildRoleViews,
  buildTeamMemberViews,
} from './organization-dashboard.calculations.js';

function requirePositiveId(value: number, label: string): void {
  if (
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > MAX_DATABASE_INTEGER
  ) {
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

    const members = buildTeamMemberViews(workspace.members, workspace.roles);
    const roles = buildRoleViews(workspace.roles);
    const gaps = buildDashboardGaps(roles, workspace.equipmentItems);
    const summary = buildDashboardSummary(
      members,
      roles,
      gaps,
      workspace.equipmentItems,
    );

    return {
      organization: workspace.organization,
      members,
      roles,
      equipmentItems: workspace.equipmentItems,
      gaps,
      summary,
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
