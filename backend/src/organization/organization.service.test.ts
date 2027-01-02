import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrganizationRepository } from './organization.repository.js';
import { OrganizationService } from './organization.service.js';
import type {
  GeminiSkillMatchingService,
  SkillMatchSuggestion,
} from './gemini-skill-matching.service.js';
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
    expect(suggestMatches).not.toHaveBeenCalled();

    await expect(
      service.compareTeamMemberToRoleSkills(
        businessId,
        roleId,
        'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(suggestMatches).not.toHaveBeenCalled();
  });

  it('sends only deterministic unmatched requirements to Gemini', async () => {
    const selectedWorkspace: OrganizationWorkspace = {
      ...workspace,
      members: [
        {
          ...workspace.members[0],
          skills: ['SEO', 'Campaign management'],
        },
      ],
      roles: [
        {
          ...workspace.roles[0],
          requiredSkills: ['SEO', 'Campaign management', 'Analytics'],
        },
      ],
    };
    getWorkspace.mockResolvedValue(selectedWorkspace);
    suggestMatches.mockResolvedValue([]);

    await service.compareTeamMemberToRoleSkills(businessId, roleId, memberId);

    expect(suggestMatches).toHaveBeenCalledWith(
      ['SEO', 'Campaign management'],
      ['Analytics'],
    );
  });

  it('deduplicates concurrent requests for the same skill snapshot', async () => {
    const selectedWorkspace: OrganizationWorkspace = {
      ...workspace,
      members: [
        {
          ...workspace.members[0],
          skills: ['Search Engine Optimization'],
        },
      ],
      roles: [
        {
          ...workspace.roles[0],
          requiredSkills: ['SEO'],
        },
      ],
    };
    getWorkspace.mockResolvedValue(selectedWorkspace);
    let resolveMatches!: (matches: SkillMatchSuggestion[]) => void;
    suggestMatches.mockImplementation(
      () =>
        new Promise<SkillMatchSuggestion[]>((resolve) => {
          resolveMatches = resolve;
        }),
    );

    const firstRequest = service.compareTeamMemberToRoleSkills(
      businessId,
      roleId,
      memberId,
    );
    const secondRequest = service.compareTeamMemberToRoleSkills(
      businessId,
      roleId,
      memberId,
    );

    await vi.waitFor(() => expect(suggestMatches).toHaveBeenCalledTimes(1));
    resolveMatches([]);
    await Promise.all([firstRequest, secondRequest]);
    expect(suggestMatches).toHaveBeenCalledTimes(1);
  });

  it('filters Gemini suggestions to the selected employee and unmatched role skills', async () => {
    const selectedWorkspace: OrganizationWorkspace = {
      ...workspace,
      members: [
        {
          ...workspace.members[0],
          skills: ['Search Engine Optimization'],
        },
      ],
      roles: [
        {
          ...workspace.roles[0],
          requiredSkills: ['SEO'],
        },
      ],
    };
    getWorkspace.mockResolvedValue(selectedWorkspace);
    suggestMatches.mockResolvedValue([
      {
        memberSkill: 'Search Engine Optimization',
        requiredSkill: 'SEO',
        explanation: 'Equivalent labels.',
      },
      {
        memberSkill: 'Accounting',
        requiredSkill: 'SEO',
        explanation: 'Not a selected member skill.',
      },
      {
        memberSkill: 'Search Engine Optimization',
        requiredSkill: 'Graphic Design',
        explanation: 'Not a role requirement.',
      },
    ]);

    await expect(
      service.compareTeamMemberToRoleSkills(businessId, roleId, memberId),
    ).resolves.toEqual([
      {
        memberSkill: 'Search Engine Optimization',
        requiredSkill: 'SEO',
        explanation: 'Equivalent labels.',
      },
    ]);
  });

  it.each([
    ['Accounting', 'Graphic Design'],
    ['Java', 'JavaScript'],
  ])('keeps unrelated skills %s and %s unmatched', async (memberSkill, requirement) => {
    const selectedWorkspace: OrganizationWorkspace = {
      ...workspace,
      members: [{ ...workspace.members[0], skills: [memberSkill] }],
      roles: [
        { ...workspace.roles[0], requiredSkills: [requirement] },
      ],
    };
    getWorkspace.mockResolvedValue(selectedWorkspace);
    suggestMatches.mockResolvedValue([]);

    await expect(
      service.compareTeamMemberToRoleSkills(businessId, roleId, memberId),
    ).resolves.toEqual([]);
    expect(suggestMatches).toHaveBeenCalledWith([memberSkill], [requirement]);
  });

  it('uses cached semantic matches for dashboard statuses and gaps after refresh', async () => {
    const selectedWorkspace: OrganizationWorkspace = {
      ...workspace,
      members: [
        {
          ...workspace.members[0],
          skills: ['Search Engine Optimization'],
        },
      ],
      roles: [
        {
          ...workspace.roles[0],
          assignedMemberId: memberId,
          assignedMemberSkills: ['Search Engine Optimization'],
          requiredSkills: ['SEO'],
        },
      ],
    };
    getWorkspace.mockResolvedValue(selectedWorkspace);
    suggestMatches.mockResolvedValue([
      {
        memberSkill: 'Search Engine Optimization',
        requiredSkill: 'SEO',
        explanation: 'Equivalent skill labels.',
      },
    ]);

    const firstDashboard = await service.getDashboard(businessId);
    const refreshedDashboard = await service.getDashboard(businessId);

    expect(firstDashboard.roles[0]).toMatchObject({
      missingSkills: [],
      match: 'Good match',
    });
    expect(firstDashboard.gaps).toEqual([]);
    expect(firstDashboard.summary.skillMismatches).toBe(0);
    expect(refreshedDashboard.roles[0]).toEqual(firstDashboard.roles[0]);
    expect(suggestMatches).toHaveBeenCalledTimes(1);
  });

  it('falls back to exact matching when Gemini is unavailable', async () => {
    const selectedWorkspace: OrganizationWorkspace = {
      ...workspace,
      members: [
        {
          ...workspace.members[0],
          skills: ['Search Engine Optimization'],
        },
      ],
      roles: [
        {
          ...workspace.roles[0],
          assignedMemberId: memberId,
          assignedMemberSkills: ['Search Engine Optimization'],
          requiredSkills: ['SEO'],
        },
      ],
    };
    getWorkspace.mockResolvedValue(selectedWorkspace);
    suggestMatches.mockRejectedValue(new Error('Gemini is unavailable.'));

    const dashboard = await service.getDashboard(businessId);

    expect(dashboard.roles[0]).toMatchObject({
      missingSkills: ['SEO'],
      match: 'Partial match',
    });
    expect(dashboard.gaps).toHaveLength(1);
    expect(dashboard.summary.skillMismatches).toBe(1);
    expect(suggestMatches).toHaveBeenCalledTimes(1);
  });

  it('invalidates cached matches when relevant skills change', async () => {
    const firstWorkspace: OrganizationWorkspace = {
      ...workspace,
      members: [
        {
          ...workspace.members[0],
          skills: ['Search Engine Optimization'],
        },
      ],
      roles: [
        {
          ...workspace.roles[0],
          requiredSkills: ['SEO'],
        },
      ],
    };
    const updatedWorkspace: OrganizationWorkspace = {
      ...firstWorkspace,
      members: [
        {
          ...firstWorkspace.members[0],
          skills: ['Search Marketing'],
        },
      ],
    };
    getWorkspace
      .mockResolvedValueOnce(firstWorkspace)
      .mockResolvedValueOnce(updatedWorkspace);
    suggestMatches.mockResolvedValue([]);

    await service.compareTeamMemberToRoleSkills(businessId, roleId, memberId);
    await service.compareTeamMemberToRoleSkills(businessId, roleId, memberId);

    expect(suggestMatches).toHaveBeenCalledTimes(2);
  });
});
