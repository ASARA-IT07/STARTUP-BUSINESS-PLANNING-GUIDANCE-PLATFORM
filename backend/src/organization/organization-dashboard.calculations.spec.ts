import {
  buildDashboardGaps,
  buildDashboardSummary,
  buildRoleViews,
  buildTeamMemberViews,
  calculateMissingEquipmentCost,
} from './organization-dashboard.calculations';
import type {
  EquipmentRecord,
  RoleRecord,
  TeamMemberRecord,
} from './organization.types';

const member: TeamMemberRecord = {
  id: 10,
  organizationId: 1,
  name: 'Asha',
  contact: 'asha@example.test',
  weeklyCapacity: 40,
  workload: 0,
  employmentType: 'Full-time',
  skills: ['Stock control'],
};

function role(overrides: Partial<RoleRecord> = {}): RoleRecord {
  return {
    id: 20,
    organizationId: 1,
    title: 'Store associate',
    priority: 'Medium',
    assignedMemberId: 10,
    assignedMemberName: member.name,
    assignedMemberSkills: ['Marketing'],
    requiredSkills: ['Marketing'],
    ...overrides,
  };
}

function equipment(overrides: Partial<EquipmentRecord> = {}): EquipmentRecord {
  return {
    id: 30,
    organizationId: 1,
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
  it('adds assigned role counts to members without counting unassigned roles', () => {
    const views = buildTeamMemberViews(
      [member],
      [role(), role({ id: 21 }), role({ id: 22, assignedMemberId: null })],
    );

    expect(views[0].roleCount).toBe(2);
  });

  it('classifies exact case-insensitive matches and preserves missing skill spelling', () => {
    const views = buildRoleViews([
      role({ assignedMemberSkills: ['mArKeTiNg'] }),
      role({ id: 21, requiredSkills: ['Marketing', 'Customer care'] }),
      role({
        id: 22,
        assignedMemberId: null,
        assignedMemberName: null,
      }),
    ]);

    expect(views.map(({ match }) => match)).toEqual([
      'Good match',
      'Partial match',
      'Gap',
    ]);
    expect(views[1].missingSkills).toEqual(['Customer care']);
    expect(views[2].assignedTo).toBe('Unassigned');
  });

  it('builds missing-role, skill and equipment gaps in priority order', () => {
    const roles = buildRoleViews([
      role({ id: 20, priority: 'Low', assignedMemberId: null }),
      role({
        id: 21,
        priority: 'Urgent',
        requiredSkills: ['Marketing', 'Sales'],
      }),
    ]);
    const gaps = buildDashboardGaps(roles, [
      equipment({ id: 31, priority: 'Medium' }),
      equipment({ id: 32, priority: 'Low', status: 'Owned' }),
    ]);

    expect(gaps.map(({ type, priority }) => [type, priority])).toEqual([
      ['Skill mismatch', 'Urgent'],
      ['Equipment', 'Medium'],
      ['Role', 'Low'],
    ]);
    expect(gaps[1].estimatedCost).toBe(20.5);
    expect(gaps[0].estimatedCost).toBeNull();
  });

  it('calculates missing equipment costs and excludes owned items', () => {
    expect(
      calculateMissingEquipmentCost([
        equipment(),
        equipment({ id: 31, status: 'Owned', unitCost: 500 }),
      ]),
    ).toBe(20.5);
  });

  it('returns zeroed summary metrics for an empty workspace', () => {
    const roles = buildRoleViews([]);
    const members = buildTeamMemberViews([], []);
    const gaps = buildDashboardGaps(roles, []);

    expect(buildDashboardSummary(members, roles, gaps, [])).toEqual({
      teamMembers: 0,
      roles: 0,
      assignedRoles: 0,
      unassignedRoles: 0,
      missingEquipment: 0,
      missingEquipmentCost: 0,
      overloadedMembers: 0,
      skillMismatches: 0,
      gapsByPriority: { Urgent: 0, Medium: 0, Low: 0 },
    });
  });

  it.each([99, 100, 101])(
    'counts workload %i as overloaded only above 100',
    (workload) => {
      const members = buildTeamMemberViews([{ ...member, workload }], []);
      const roles = buildRoleViews([]);
      const gaps = buildDashboardGaps(roles, []);

      expect(
        buildDashboardSummary(members, roles, gaps, []).overloadedMembers,
      ).toBe(workload > 100 ? 1 : 0);
    },
  );
  it('classifies an urgent unassigned role as a danger-toned gap', () => {
    const urgentRole = role({
      assignedMemberId: null,
      assignedMemberName: null,
      priority: 'Urgent',
    });

    const [view] = buildRoleViews([urgentRole]);
    const gaps = buildDashboardGaps([view], []);

    expect(view).toMatchObject({
      match: 'Gap',
      matchTone: 'danger',
      assignedTo: 'Unassigned',
    });
    expect(gaps).toEqual([
      {
        id: 'role-20',
        description: 'No one is assigned to Store associate',
        type: 'Role',
        priority: 'Urgent',
        estimatedCost: null,
      },
    ]);
  });

  it('sorts equal-priority gaps alphabetically from unsorted input', () => {
    const gaps = buildDashboardGaps(
      [],
      [
        equipment({ id: 31, name: 'Zulu scanner', priority: 'Medium' }),
        equipment({ id: 32, name: 'Alpha printer', priority: 'Medium' }),
        equipment({ id: 33, name: 'Mike tablet', priority: 'Medium' }),
      ],
    );

    expect(gaps).toEqual([
      {
        id: 'equipment-32',
        description: 'Missing equipment: Alpha printer',
        type: 'Equipment',
        priority: 'Medium',
        estimatedCost: 20.5,
      },
      {
        id: 'equipment-33',
        description: 'Missing equipment: Mike tablet',
        type: 'Equipment',
        priority: 'Medium',
        estimatedCost: 20.5,
      },
      {
        id: 'equipment-31',
        description: 'Missing equipment: Zulu scanner',
        type: 'Equipment',
        priority: 'Medium',
        estimatedCost: 20.5,
      },
    ]);
  });
});
