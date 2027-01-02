import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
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
  findMissingRequiredSkills,
  buildRoleViews,
  buildTeamMemberViews,
} from './organization-dashboard.calculations.js';

const MAX_SKILL_MATCH_CACHE_ENTRIES = 500;

@Injectable()
export class OrganizationService {
  private readonly logger = new Logger(OrganizationService.name);
  private readonly skillMatchCache = new Map<
    string,
    Promise<SkillMatchSuggestion[]>
  >();

  constructor(
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly repository: OrganizationRepository,
    private readonly geminiSkillMatchingService: GeminiSkillMatchingService,
  ) {}

  async getDashboard(businessId: string): Promise<OrganizationDashboard> {
    const workspace = await this.repository.getWorkspace(businessId);
    if (!workspace) throw new NotFoundException('Business not found.');

    const members = buildTeamMemberViews(workspace.members, workspace.roles);
    const semanticMatchesByRole = new Map<string, SkillMatchSuggestion[]>();
    await Promise.all(
      workspace.roles.map(async (role) => {
        if (role.assignedMemberId === null) return;
        if (
          findMissingRequiredSkills(
            role.requiredSkills,
            role.assignedMemberSkills,
          ).length === 0
        ) {
          return;
        }

        try {
          const suggestions = await this.getCachedSkillMatches(
            businessId,
            role.id,
            role.assignedMemberId,
            role.assignedMemberSkills,
            role.requiredSkills,
          );
          if (suggestions.length > 0) {
            semanticMatchesByRole.set(role.id, suggestions);
          }
        } catch {
          this.logger.warn(
            'Gemini skill matching failed for a dashboard role; using exact skill matching.',
          );
        }
      }),
    );
    const roles = buildRoleViews(workspace.roles, semanticMatchesByRole);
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

    return this.getCachedSkillMatches(
      businessId,
      role.id,
      teamMember.id,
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

  private getCachedSkillMatches(
    businessId: string,
    roleId: string,
    teamMemberId: string,
    memberSkills: string[],
    requiredSkills: string[],
  ): Promise<SkillMatchSuggestion[]> {
    const unmatchedRequiredSkills = findMissingRequiredSkills(
      requiredSkills,
      memberSkills,
    );
    if (memberSkills.length === 0 || unmatchedRequiredSkills.length === 0) {
      return Promise.resolve([]);
    }

    const cacheKey = JSON.stringify([
      businessId,
      roleId,
      teamMemberId,
      memberSkills.map((skill) => skill.trim().toLowerCase()).sort(),
      requiredSkills.map((skill) => skill.trim().toLowerCase()).sort(),
    ]);
    const cached = this.skillMatchCache.get(cacheKey);
    if (cached) {
      this.skillMatchCache.delete(cacheKey);
      this.skillMatchCache.set(cacheKey, cached);
      return cached;
    }

    const request = this.geminiSkillMatchingService
      .suggestMatches(memberSkills, unmatchedRequiredSkills)
      .then((suggestions) =>
        this.validateSkillMatches(
          suggestions,
          memberSkills,
          unmatchedRequiredSkills,
        ),
      )
      .catch((error: unknown) => {
        if (this.skillMatchCache.get(cacheKey) === request) {
          this.skillMatchCache.delete(cacheKey);
        }
        throw error;
      });
    this.skillMatchCache.set(cacheKey, request);
    while (this.skillMatchCache.size > MAX_SKILL_MATCH_CACHE_ENTRIES) {
      const oldestKey = this.skillMatchCache.keys().next().value;
      if (oldestKey === undefined) break;
      this.skillMatchCache.delete(oldestKey);
    }
    return request;
  }

  private validateSkillMatches(
    suggestions: SkillMatchSuggestion[],
    memberSkills: string[],
    unmatchedRequiredSkills: string[],
  ): SkillMatchSuggestion[] {
    const memberSkillNames = new Map(
      memberSkills.map((skill) => [skill.trim().toLowerCase(), skill]),
    );
    const requiredSkillNames = new Map(
      unmatchedRequiredSkills.map((skill) => [
        skill.trim().toLowerCase(),
        skill,
      ]),
    );
    const validated: SkillMatchSuggestion[] = [];
    const seenPairs = new Set<string>();

    for (const suggestion of suggestions) {
      const memberSkill = memberSkillNames.get(
        suggestion.memberSkill.trim().toLowerCase(),
      );
      const requiredSkill = requiredSkillNames.get(
        suggestion.requiredSkill.trim().toLowerCase(),
      );
      if (
        !memberSkill ||
        !requiredSkill ||
        !suggestion.explanation.trim() ||
        memberSkill.trim().toLowerCase() === requiredSkill.trim().toLowerCase()
      ) {
        continue;
      }

      const pairKey = JSON.stringify([
        memberSkill.trim().toLowerCase(),
        requiredSkill.trim().toLowerCase(),
      ]);
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);
      validated.push({ ...suggestion, memberSkill, requiredSkill });
    }

    return validated;
  }
}
