import { describe, expect, it } from 'vitest';
import {
  buildDashboardGaps,
  buildDashboardSummary,
  buildRoleViews,
  buildTeamMemberViews,
  calculateMissingEquipmentCost,
} from './organization-dashboard.calculations.js';
import type {
  EquipmentRecord,
  RoleRecord,
  TeamMemberRecord,
} from './organization.types.js';
import type { SkillMatchSuggestion } from './gemini-skill-matching.service.js';

const businessId = '11111111-1111-4111-8111-111111111111';
const memberId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const roleId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const equipmentId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const member: TeamMemberRecord = {
  id: memberId,
  businessId,
  name: 'Asha',
  contact: 'asha@example.test',
  weeklyCapacity: 40,
  workload: 0,
  employmentType: 'Full-time',
  skills: ['Stock control'],
};

function role(overrides: Partial<RoleRecord> = {}): RoleRecord {
  return {
    id: roleId,
    businessId,
    title: 'Store associate',
    priority: 'Medium',
    assignedMemberId: memberId,
    assignedMemberName: member.name,
    assignedMemberSkills: ['Marketing'],
    requiredSkills: ['Marketing'],
    ...overrides,
  };
}

function equipment(overrides: Partial<EquipmentRecord> = {}): EquipmentRecord {
  return {
    id: equipmentId,
    businessId,
    name: 'POS tablet',
    category: 'Sales',
    priority: 'Urgent',
    status: 'Missing',
    quantity: 2,
    unitCost: 10.25,
    notes: '',
    ...overrides,
  };
}

describe('organization dashboard calculations', () => {
  it('counts assigned roles and classifies skill matches', () => {
    const members = buildTeamMemberViews(
      [member],
      [
        role(),
        role({ id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' }),
        role({
          id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          assignedMemberId: null,
        }),
      ],
    );
    const roles = buildRoleViews([
      role({ assignedMemberSkills: ['mArKeTiNg'] }),
      role({
        id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
        requiredSkills: ['Marketing', 'Customer care'],
      }),
      role({
        id: '99999999-9999-4999-8999-999999999999',
        assignedMemberId: null,
        assignedMemberName: null,
      }),
    ]);

    expect(members[0].roleCount).toBe(2);
    expect(roles.map(({ match }) => match)).toEqual([
      'Good match',
      'Partial match',
      'Gap',
    ]);
    expect(roles[1].missingSkills).toEqual(['Customer care']);
  });

  it('calculates missing equipment costs and sorts priority gaps', () => {
    const gaps = buildDashboardGaps(
      buildRoleViews([
        role({ priority: 'Low', assignedMemberId: null }),
        role({
          id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          priority: 'Urgent',
          requiredSkills: ['Marketing', 'Sales'],
        }),
      ]),
      [
        equipment({
          id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
          priority: 'Medium',
        }),
        equipment({
          id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
          priority: 'Low',
          status: 'Owned',
        }),
      ],
    );

    expect(gaps.map(({ type, priority }) => [type, priority])).toEqual([
      ['Skill mismatch', 'Urgent'],
      ['Equipment', 'Medium'],
      ['Role', 'Low'],
    ]);
    expect(gaps[1].estimatedCost).toBe(20.5);
    expect(
      calculateMissingEquipmentCost([
        equipment(),
        equipment({ status: 'Owned', unitCost: 500 }),
      ]),
    ).toBe(20.5);
  });

  it('uses validated semantic skill pairs when calculating dashboard gaps', () => {
    const assignedRole = role({
      assignedMemberSkills: ['Search Engine Optimization'],
      requiredSkills: ['SEO'],
    });
    const suggestions: SkillMatchSuggestion[] = [
      {
        memberSkill: 'Search Engine Optimization',
        requiredSkill: 'SEO',
        explanation: 'Equivalent skill labels.',
      },
    ];
    const roleViews = buildRoleViews(
      [assignedRole],
      new Map([[roleId, suggestions]]),
    );
    const gaps = buildDashboardGaps(roleViews, []);

    expect(roleViews[0]).toMatchObject({
      missingSkills: [],
      match: 'Good match',
    });
    expect(gaps).toEqual([]);
    expect(
      buildDashboardSummary(
        buildTeamMemberViews([member], [assignedRole]),
        roleViews,
        gaps,
        [],
      ).skillMismatches,
    ).toBe(0);
  });

  it('treats workload as overloaded only above 100', () => {
    for (const workload of [99, 100, 101]) {
      const members = buildTeamMemberViews([{ ...member, workload }], []);
      const roles = buildRoleViews([]);
      const gaps = buildDashboardGaps(roles, []);
      expect(
        buildDashboardSummary(members, roles, gaps, []).overloadedMembers,
      ).toBe(workload > 100 ? 1 : 0);
    }
  });
});
