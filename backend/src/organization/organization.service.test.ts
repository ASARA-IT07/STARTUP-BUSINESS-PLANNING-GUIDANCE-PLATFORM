import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrganizationRepository } from './organization.repository.js';
import { OrganizationService } from './organization.service.js';
import type { GeminiSkillMatchingService } from './gemini-skill-matching.service.js';
import type { OrganizationWorkspace } from './organization.types.js';

const businessId = '11111111-1111-4111-8111-111111111111';
const memberId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const roleId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('OrganizationService business-scoped operations', () => {
  const getWorkspace = vi.fn();
  const hasTeamMember = vi.fn();
  const createRole = vi.fn();
  const suggestMatches = vi.fn();
  let service: OrganizationService;

  const workspace: OrganizationWorkspace = {
    business: { id: businessId, name: 'Willow & Co.', currency: 'LKR' },
    members: [
      {
        id: memberId,
        businessId,
        name: 'Asha',
        contact: 'asha@example.test',
        weeklyCapacity: 40,
        workload: 120,
        employmentType: 'Full-time',
        skills: ['Marketing'],
      },
    ],
    roles: [
      {
        id: roleId,
        businessId,
        title: 'Marketing lead',
        priority: 'Medium',
        assignedMemberId: null,
        assignedMemberName: null,
        assignedMemberSkills: [],
        requiredSkills: ['Marketing'],
      },
    ],
    equipmentItems: [],
  };

  beforeEach(() => {
    getWorkspace.mockReset().mockResolvedValue(workspace);
    hasTeamMember.mockReset().mockResolvedValue(true);
    createRole.mockReset();
    suggestMatches.mockReset().mockResolvedValue([]);
    const repository = {
      getWorkspace,
      hasTeamMember,
      createRole,
    } as unknown as OrganizationRepository;
    service = new OrganizationService(
      repository,
      { suggestMatches } as unknown as GeminiSkillMatchingService,
    );
  });

  it('builds dashboard metrics from the selected business workspace', async () => {
    const dashboard = await service.getDashboard(businessId);

    expect(getWorkspace).toHaveBeenCalledWith(businessId);
    expect(dashboard.business.id).toBe(businessId);
    expect(dashboard.summary.overloadedMembers).toBe(1);
  });

  it('refuses role assignments to members outside the same business', async () => {
    hasTeamMember.mockResolvedValue(false);

    await expect(
      service.createRole(businessId, {
        title: 'Cashier',
        priority: 'Medium',
        assignedMemberId: memberId,
        requiredSkills: [],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(hasTeamMember).toHaveBeenCalledWith(businessId, memberId);
    expect(createRole).not.toHaveBeenCalled();
  });

  it('only sends skills from a member and role in the selected business', async () => {
    await expect(
      service.compareTeamMemberToRoleSkills(businessId, roleId, memberId),
    ).resolves.toEqual([]);
    expect(suggestMatches).toHaveBeenCalledWith(
      ['Marketing'],
      ['Marketing'],
    );

    await expect(
      service.compareTeamMemberToRoleSkills(
        businessId,
        roleId,
        'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(suggestMatches).toHaveBeenCalledTimes(1);
  });
});
