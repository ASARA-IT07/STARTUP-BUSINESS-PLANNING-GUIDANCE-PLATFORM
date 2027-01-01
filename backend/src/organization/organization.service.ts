import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateEquipmentInput,
  CreateRoleInput,
  CreateTeamMemberInput,
  UpdateEquipmentInput,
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
import type { OrganizationDashboard } from './organization.types.js';
import { DEFAULT_CURRENCY } from './organization.constants.js';
import {
  buildDashboardGaps,
  buildDashboardSummary,
  buildRoleViews,
  buildTeamMemberViews,
} from './organization-dashboard.calculations.js';

@Injectable()
export class OrganizationService {
  constructor(
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly repository: OrganizationRepository,
    private readonly geminiSkillMatchingService: GeminiSkillMatchingService,
  ) {}

  async getDashboard(businessId: string): Promise<OrganizationDashboard> {
    const workspace = await this.repository.getWorkspace(businessId);
    if (!workspace) throw new NotFoundException('Business not found.');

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
      business: {
        ...workspace.business,
        id: businessId,
        currency: DEFAULT_CURRENCY,
      },
      members,
      roles,
      equipmentItems: workspace.equipmentItems,
      gaps,
      summary,
    };
  }

  async compareTeamMemberToRoleSkills(
    businessId: string,
    roleId: string,
    teamMemberId: string,
  ): Promise<SkillMatchSuggestion[]> {
    const workspace = await this.repository.getWorkspace(businessId);
    if (!workspace) throw new NotFoundException('Business not found.');

    const teamMember = workspace.members.find(
      (member) => member.id === teamMemberId,
    );
    if (!teamMember) {
      throw new NotFoundException('Team member not found in this business.');
    }

    const role = workspace.roles.find((item) => item.id === roleId);
    if (!role) {
      throw new NotFoundException('Role not found in this business.');
    }

    return this.geminiSkillMatchingService.suggestMatches(
      teamMember.skills,
      role.requiredSkills,
    );
  }

  createTeamMember(
    businessId: string,
    input: CreateTeamMemberInput,
  ): Promise<void> {
    return this.repository.createTeamMember(businessId, input);
  }

  async updateTeamMember(
    businessId: string,
    memberId: string,
    input: UpdateTeamMemberInput,
  ): Promise<void> {
    if (!(await this.repository.updateTeamMember(businessId, memberId, input))) {
      throw new NotFoundException('Team member not found in this business.');
    }
  }

  async deleteTeamMember(businessId: string, memberId: string): Promise<void> {
    if (!(await this.repository.deleteTeamMember(businessId, memberId))) {
      throw new NotFoundException('Team member not found in this business.');
    }
  }

  async createRole(
    businessId: string,
    input: CreateRoleInput,
  ): Promise<void> {
    await this.assertAssignedMemberBelongsToBusiness(
      businessId,
      input.assignedMemberId,
    );
    await this.repository.createRole(businessId, input);
  }

  async updateRole(
    businessId: string,
    roleId: string,
    input: UpdateRoleInput,
  ): Promise<void> {
    if (input.assignedMemberId !== undefined) {
      await this.assertAssignedMemberBelongsToBusiness(
        businessId,
        input.assignedMemberId,
      );
    }
    if (!(await this.repository.updateRole(businessId, roleId, input))) {
      throw new NotFoundException('Role not found in this business.');
    }
  }

  assignRole(
    businessId: string,
    roleId: string,
    memberId: string,
  ): Promise<void> {
    return this.updateRole(businessId, roleId, { assignedMemberId: memberId });
  }

  unassignRole(businessId: string, roleId: string): Promise<void> {
    return this.updateRole(businessId, roleId, { assignedMemberId: null });
  }

  async deleteRole(businessId: string, roleId: string): Promise<void> {
    if (!(await this.repository.deleteRole(businessId, roleId))) {
      throw new NotFoundException('Role not found in this business.');
    }
  }

  createEquipment(
    businessId: string,
    input: CreateEquipmentInput,
  ): Promise<void> {
    return this.repository.createEquipment(businessId, input);
  }

  async updateEquipment(
    businessId: string,
    itemId: string,
    input: UpdateEquipmentInput,
  ): Promise<void> {
    if (!(await this.repository.updateEquipment(businessId, itemId, input))) {
      throw new NotFoundException('Equipment item not found in this business.');
    }
  }

  async deleteEquipment(businessId: string, itemId: string): Promise<void> {
    if (!(await this.repository.deleteEquipment(businessId, itemId))) {
      throw new NotFoundException('Equipment item not found in this business.');
    }
  }

  private async assertAssignedMemberBelongsToBusiness(
    businessId: string,
    memberId: string | null,
  ): Promise<void> {
    if (memberId === null) return;
    if (!(await this.repository.hasTeamMember(businessId, memberId))) {
      throw new BadRequestException(
        'assignedMemberId must identify a team member in this business.',
      );
    }
  }
}
