import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { OrganizationRepository } from './organization.repository';
import { OrganizationService } from './organization.service';
import type { GeminiSkillMatchingService } from './gemini-skill-matching.service';
import { parseCreateEquipment, parseUpdateEquipment } from './organization.dto';
import type {
  CreateOrganizationInput,
  CreateRoleInput,
  CreateTeamMemberInput,
  UpdateEquipmentInput,
  UpdateOrganizationInput,
  UpdateRoleInput,
  UpdateTeamMemberInput,
} from './organization.dto';
import {
  MAX_DATABASE_INTEGER,
  WORKLOAD_OVERLOAD_THRESHOLD,
} from './organization.constants';
import type {
  OrganizationRecord,
  OrganizationWorkspace,
} from './organization.types';

describe('OrganizationService', () => {
  const organization: OrganizationRecord = {
    id: 1,
    name: 'Willow & Co.',
    currency: 'LKR',
  };
  const workspace: OrganizationWorkspace = {
    organization,
    members: [
      {
        id: 10,
        organizationId: 1,
        name: 'Asha',
        contact: 'asha@example.test',
        weeklyCapacity: 40,
        workload: 120,
        employmentType: 'Full-time',
        skills: ['Marketing'],
      },
    ],
    roles: [],
    equipmentItems: [],
  };
  const createOrganizationInput: CreateOrganizationInput = {
    name: 'Harbor Market',
    currency: 'USD',
  };
  const createTeamMemberInput: CreateTeamMemberInput = {
    name: 'Nimal Silva',
    contact: 'nimal@example.test',
    weeklyCapacity: 40,
    workload: 105,
    employmentType: 'Full-time',
    skills: ['Stock control'],
  };
  const createRoleInput: CreateRoleInput = {
    title: 'Shift lead',
    priority: 'Urgent',
    assignedMemberId: 10,
    requiredSkills: ['Scheduling'],
  };
  let repository: jest.Mocked<OrganizationRepository>;
  let geminiSkillMatchingService: jest.Mocked<
    Pick<GeminiSkillMatchingService, 'suggestMatches'>
  >;
  let service: OrganizationService;

  function repositoryMock(method: keyof OrganizationRepository): jest.Mock {
    return repository[method] as jest.Mock;
  }

  beforeEach(() => {
    repository = {
      listOrganizations: jest.fn().mockResolvedValue([organization]),
      getOrganization: jest.fn().mockResolvedValue(organization),
      createOrganization: jest.fn(),
      updateOrganization: jest.fn(),
      getWorkspace: jest.fn().mockResolvedValue(workspace),
      hasTeamMember: jest.fn().mockResolvedValue(true),
      createTeamMember: jest.fn(),
      updateTeamMember: jest.fn().mockResolvedValue(true),
      deleteTeamMember: jest.fn().mockResolvedValue(true),
      createRole: jest.fn(),
      updateRole: jest.fn().mockResolvedValue(true),
      deleteRole: jest.fn().mockResolvedValue(true),
      createEquipment: jest.fn(),
      updateEquipment: jest.fn().mockResolvedValue(true),
      deleteEquipment: jest.fn().mockResolvedValue(true),
    };
    geminiSkillMatchingService = { suggestMatches: jest.fn() };
    service = new OrganizationService(
      repository,
      geminiSkillMatchingService as unknown as GeminiSkillMatchingService,
    );
  });

  it('sends the selected member and role skills to Gemini', async () => {
    const selectedWorkspace: OrganizationWorkspace = {
      ...workspace,
      members: [{ ...workspace.members[0], skills: ['Market'] }],
      roles: [
        {
          id: 16,
          organizationId: 1,
          title: 'Marketing Manager',
          priority: 'Medium',
          assignedMemberId: null,
          assignedMemberName: null,
          assignedMemberSkills: [],
          requiredSkills: ['Market', 'Communication'],
        },
      ],
    };
    const suggestions = [
      {
        memberSkill: 'Market',
        requiredSkill: 'Market',
        explanation: 'The skill names are the same.',
      },
    ];
    repository.getWorkspace.mockResolvedValue(selectedWorkspace);
    geminiSkillMatchingService.suggestMatches.mockResolvedValue(suggestions);

    await expect(
      service.compareTeamMemberToRoleSkills(1, 16, 10),
    ).resolves.toEqual(suggestions);
    expect(geminiSkillMatchingService.suggestMatches).toHaveBeenCalledWith(
      ['Market'],
      ['Market', 'Communication'],
    );
  });

  it('rejects a member or role outside the selected workspace without calling Gemini', async () => {
    await expect(
      service.compareTeamMemberToRoleSkills(1, 16, 99),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.compareTeamMemberToRoleSkills(1, 99, 10),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(geminiSkillMatchingService.suggestMatches).not.toHaveBeenCalled();
  });

  it.each([
    ['role', 0, 'roleId must be a positive integer.'],
    ['role', -1, 'roleId must be a positive integer.'],
    ['role', 1.5, 'roleId must be a positive integer.'],
    ['role', MAX_DATABASE_INTEGER + 1, 'roleId must be a positive integer.'],
    ['role', Number.MAX_SAFE_INTEGER, 'roleId must be a positive integer.'],
    ['role', Number.MAX_SAFE_INTEGER + 1, 'roleId must be a positive integer.'],
    ['member', 0, 'teamMemberId must be a positive integer.'],
    ['member', -1, 'teamMemberId must be a positive integer.'],
    ['member', 1.5, 'teamMemberId must be a positive integer.'],
    [
      'member',
      MAX_DATABASE_INTEGER + 1,
      'teamMemberId must be a positive integer.',
    ],
    [
      'member',
      Number.MAX_SAFE_INTEGER,
      'teamMemberId must be a positive integer.',
    ],
    [
      'member',
      Number.MAX_SAFE_INTEGER + 1,
      'teamMemberId must be a positive integer.',
    ],
  ])(
    'rejects invalid skill-match %s ID %p before workspace loading',
    async (kind, id, message) => {
      await expect(
        service.compareTeamMemberToRoleSkills(
          1,
          kind === 'role' ? id : 16,
          kind === 'member' ? id : 10,
        ),
      ).rejects.toThrow(message);

      expect(repositoryMock('getWorkspace')).not.toHaveBeenCalled();
      expect(geminiSkillMatchingService.suggestMatches).not.toHaveBeenCalled();
    },
  );

  it('reports missing workspace, member and role during skill matching', async () => {
    repository.getWorkspace.mockResolvedValue(null);
    await expect(
      service.compareTeamMemberToRoleSkills(1, 16, 10),
    ).rejects.toThrow('Organization not found.');

    repository.getWorkspace.mockResolvedValue({ ...workspace, members: [] });
    await expect(
      service.compareTeamMemberToRoleSkills(1, 16, 10),
    ).rejects.toThrow('Team member not found in this organization.');

    repository.getWorkspace.mockResolvedValue({ ...workspace, roles: [] });
    await expect(
      service.compareTeamMemberToRoleSkills(1, 16, 10),
    ).rejects.toThrow('Role not found in this organization.');
    expect(geminiSkillMatchingService.suggestMatches).not.toHaveBeenCalled();
  });

  it('creates team members in the requested organization and returns scoped dashboard data', async () => {
    await service.createTeamMember(1, {
      name: 'Asha',
      contact: 'asha@example.test',
      weeklyCapacity: 40,
      workload: 120,
      employmentType: 'Full-time',
      skills: ['Marketing'],
    });

    expect(repository.createTeamMember.mock.calls).toEqual([
      [1, expect.objectContaining({ name: 'Asha', workload: 120 })],
    ]);
    await expect(service.getDashboard(1)).resolves.toMatchObject({
      members: [{ id: 10, roleCount: 0, workload: 120 }],
      summary: { teamMembers: 1, overloadedMembers: 1 },
    });
  });

  it.each([99, WORKLOAD_OVERLOAD_THRESHOLD, 101])(
    'marks workload %i as overloaded only above the threshold',
    async (workload) => {
      repository.getWorkspace.mockResolvedValue({
        ...workspace,
        members: [{ ...workspace.members[0], workload }],
      });

      await expect(service.getDashboard(1)).resolves.toMatchObject({
        members: [{ workload }],
        summary: {
          overloadedMembers: workload > WORKLOAD_OVERLOAD_THRESHOLD ? 1 : 0,
        },
      });
    },
  );

  it('preserves dashboard response calculations and priority ordering', async () => {
    repository.getWorkspace.mockResolvedValue({
      ...workspace,
      members: [{ ...workspace.members[0], workload: 101 }],
      roles: [
        {
          id: 20,
          organizationId: 1,
          title: 'Marketing lead',
          priority: 'Urgent',
          assignedMemberId: 10,
          assignedMemberName: 'Asha',
          assignedMemberSkills: ['mArKeTiNg'],
          requiredSkills: ['Marketing'],
        },
        {
          id: 21,
          organizationId: 1,
          title: 'Cashier',
          priority: 'Medium',
          assignedMemberId: null,
          assignedMemberName: null,
          assignedMemberSkills: [],
          requiredSkills: ['Sales'],
        },
        {
          id: 22,
          organizationId: 1,
          title: 'Bookkeeper',
          priority: 'Urgent',
          assignedMemberId: 10,
          assignedMemberName: 'Asha',
          assignedMemberSkills: ['Marketing'],
          requiredSkills: ['Accounting'],
        },
      ],
      equipmentItems: [
        {
          id: 30,
          organizationId: 1,
          name: 'POS tablet',
          category: 'Sales',
          priority: 'Low',
          status: 'Missing',
          quantity: 2,
          unitCost: 50,
          notes: '',
        },
      ],
    });

    await expect(service.getDashboard(1)).resolves.toMatchObject({
      members: [{ id: 10, roleCount: 2, workload: 101 }],
      roles: [
        { id: 20, match: 'Good match', missingSkills: [] },
        { id: 21, match: 'Gap', assignedTo: 'Unassigned' },
        { id: 22, match: 'Partial match', missingSkills: ['Accounting'] },
      ],
      gaps: [
        { id: 'skill-22', priority: 'Urgent', estimatedCost: null },
        { id: 'role-21', priority: 'Medium', estimatedCost: null },
        { id: 'equipment-30', priority: 'Low', estimatedCost: 100 },
      ],
      summary: {
        teamMembers: 1,
        roles: 3,
        assignedRoles: 2,
        unassignedRoles: 1,
        missingEquipment: 1,
        missingEquipmentCost: 100,
        overloadedMembers: 1,
        skillMismatches: 1,
        gapsByPriority: { Urgent: 1, Medium: 1, Low: 1 },
      },
    });
  });

  it('assigns and unassigns roles using database member IDs', async () => {
    await service.createRole(1, {
      title: 'Marketing Lead',
      priority: 'Urgent',
      assignedMemberId: 10,
      requiredSkills: ['Marketing'],
    });
    await service.assignRole(1, 25, 10);
    await service.unassignRole(1, 25);

    expect(repository.createRole.mock.calls).toEqual([
      [1, expect.objectContaining({ assignedMemberId: 10 })],
    ]);
    expect(repository.updateRole.mock.calls).toEqual([
      [1, 25, { assignedMemberId: 10 }],
      [1, 25, { assignedMemberId: null }],
    ]);
  });

  it('rejects assignments to members from another organization', async () => {
    repository.hasTeamMember.mockResolvedValue(false);

    await expect(service.assignRole(1, 25, 20)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repository.updateRole.mock.calls).toHaveLength(0);
  });

  it('creates and updates equipment only within the selected organization', async () => {
    const equipment = parseCreateEquipment({
      name: 'POS tablet',
      category: 'Sales',
      priority: 'Urgent',
      status: 'Missing',
      quantity: 2,
      unitCost: 125.5,
    });
    await service.createEquipment(1, equipment);
    await service.updateEquipment(
      1,
      30,
      parseUpdateEquipment({ quantity: 3, unitCost: 99.99 }),
    );

    expect(repository.createEquipment.mock.calls).toEqual([[1, equipment]]);
    expect(repository.updateEquipment.mock.calls).toEqual([
      [1, 30, { quantity: 3, unitCost: 99.99 }],
    ]);
  });

  it('rejects invalid equipment quantities and negative costs', () => {
    expect(() =>
      parseCreateEquipment({
        name: 'POS tablet',
        category: 'Sales',
        priority: 'Urgent',
        status: 'Missing',
        quantity: 0,
        unitCost: 10,
      }),
    ).toThrow(BadRequestException);
    expect(() => parseUpdateEquipment({ unitCost: -0.01 })).toThrow(
      BadRequestException,
    );
  });

  it('does not return dashboard data for an unavailable organization', async () => {
    repository.getWorkspace.mockResolvedValue(null);

    await expect(service.getDashboard(2)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repository.getWorkspace.mock.calls).toEqual([[2]]);
  });

  it('delegates organization listing and creation and returns repository results', async () => {
    const organizations = [
      organization,
      { id: 2, name: 'Harbor Market', currency: 'USD' },
    ];
    const created = organizations[1];
    repository.listOrganizations.mockResolvedValue(organizations);
    repository.createOrganization.mockResolvedValue(created);

    await expect(service.listOrganizations()).resolves.toEqual(organizations);
    await expect(
      service.createOrganization(createOrganizationInput),
    ).resolves.toEqual(created);

    expect(repositoryMock('listOrganizations')).toHaveBeenCalledTimes(1);
    expect(repositoryMock('createOrganization')).toHaveBeenCalledWith(
      createOrganizationInput,
    );
  });

  it('retrieves and updates organizations with the requested ID', async () => {
    const updated = { ...organization, name: 'Willow Retail' };
    const update: UpdateOrganizationInput = { name: 'Willow Retail' };
    repository.updateOrganization.mockResolvedValue(updated);

    await expect(service.getOrganization(1)).resolves.toEqual(organization);
    await expect(service.updateOrganization(1, update)).resolves.toEqual(
      updated,
    );

    expect(repositoryMock('getOrganization')).toHaveBeenCalledWith(1);
    expect(repositoryMock('updateOrganization')).toHaveBeenCalledWith(
      1,
      update,
    );
  });

  it.each([
    0,
    -1,
    1.5,
    MAX_DATABASE_INTEGER + 1,
    Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER + 1,
  ])(
    'rejects invalid organization ID %p before repository operations',
    async (organizationId) => {
      await expect(service.getOrganization(organizationId)).rejects.toThrow(
        'organizationId must be a positive integer.',
      );
      await expect(
        service.updateOrganization(organizationId, { name: 'New name' }),
      ).rejects.toThrow('organizationId must be a positive integer.');
      await expect(service.getDashboard(organizationId)).rejects.toThrow(
        'organizationId must be a positive integer.',
      );

      expect(repositoryMock('getOrganization')).not.toHaveBeenCalled();
      expect(repositoryMock('updateOrganization')).not.toHaveBeenCalled();
      expect(repositoryMock('getWorkspace')).not.toHaveBeenCalled();
    },
  );

  it('accepts the maximum database integer as a route ID', async () => {
    const maximumOrganization = { ...organization, id: MAX_DATABASE_INTEGER };
    repository.getOrganization.mockResolvedValue(maximumOrganization);

    await expect(
      service.getOrganization(MAX_DATABASE_INTEGER),
    ).resolves.toEqual(maximumOrganization);
    await expect(
      service.updateEquipment(1, MAX_DATABASE_INTEGER, { status: 'Owned' }),
    ).resolves.toBeUndefined();

    expect(repositoryMock('getOrganization')).toHaveBeenCalledWith(
      MAX_DATABASE_INTEGER,
    );
    expect(repositoryMock('updateEquipment')).toHaveBeenCalledWith(
      1,
      MAX_DATABASE_INTEGER,
      { status: 'Owned' },
    );
  });

  it('reports missing organizations for retrieval and update', async () => {
    repository.getOrganization.mockResolvedValue(null);
    repository.updateOrganization.mockResolvedValue(null);

    await expect(service.getOrganization(99)).rejects.toThrow(
      'Organization not found.',
    );
    await expect(
      service.updateOrganization(99, { currency: 'USD' }),
    ).rejects.toThrow('Organization not found.');
    expect(repositoryMock('getOrganization')).toHaveBeenCalledWith(99);
    expect(repositoryMock('updateOrganization')).toHaveBeenCalledWith(99, {
      currency: 'USD',
    });
  });

  it('delegates team member create, update and delete with organization scope', async () => {
    const memberUpdate: UpdateTeamMemberInput = {
      name: 'Nimal Perera',
      workload: 125,
    };

    await expect(
      service.createTeamMember(1, createTeamMemberInput),
    ).resolves.toBeUndefined();
    await expect(
      service.updateTeamMember(1, 10, memberUpdate),
    ).resolves.toBeUndefined();
    await expect(service.deleteTeamMember(1, 10)).resolves.toBeUndefined();

    expect(repositoryMock('createTeamMember')).toHaveBeenCalledWith(
      1,
      createTeamMemberInput,
    );
    expect(repositoryMock('updateTeamMember')).toHaveBeenCalledWith(
      1,
      10,
      memberUpdate,
    );
    expect(repositoryMock('deleteTeamMember')).toHaveBeenCalledWith(1, 10);
  });

  it.each([
    0,
    -2,
    2.5,
    MAX_DATABASE_INTEGER + 1,
    Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER + 1,
  ])(
    'rejects invalid team member ID %p before repository mutation',
    async (memberId) => {
      await expect(
        service.updateTeamMember(1, memberId, { name: 'Changed' }),
      ).rejects.toThrow('memberId must be a positive integer.');
      await expect(service.deleteTeamMember(1, memberId)).rejects.toThrow(
        'memberId must be a positive integer.',
      );

      expect(repositoryMock('getOrganization')).not.toHaveBeenCalled();
      expect(repositoryMock('updateTeamMember')).not.toHaveBeenCalled();
      expect(repositoryMock('deleteTeamMember')).not.toHaveBeenCalled();
    },
  );

  it('rejects team member mutations when the organization is missing', async () => {
    repository.getOrganization.mockResolvedValue(null);

    await expect(
      service.createTeamMember(4, createTeamMemberInput),
    ).rejects.toThrow('Organization not found.');
    await expect(
      service.updateTeamMember(4, 10, { name: 'Changed' }),
    ).rejects.toThrow('Organization not found.');
    await expect(service.deleteTeamMember(4, 10)).rejects.toThrow(
      'Organization not found.',
    );

    expect(repositoryMock('createTeamMember')).not.toHaveBeenCalled();
    expect(repositoryMock('updateTeamMember')).not.toHaveBeenCalled();
    expect(repositoryMock('deleteTeamMember')).not.toHaveBeenCalled();
  });

  it('throws organization-scoped not-found errors for unsuccessful team member updates and deletes', async () => {
    repository.updateTeamMember.mockResolvedValue(false);
    repository.deleteTeamMember.mockResolvedValue(false);

    await expect(
      service.updateTeamMember(1, 10, { workload: 80 }),
    ).rejects.toThrow('Team member not found in this organization.');
    await expect(service.deleteTeamMember(1, 10)).rejects.toThrow(
      'Team member not found in this organization.',
    );
    expect(repositoryMock('updateTeamMember')).toHaveBeenCalledWith(1, 10, {
      workload: 80,
    });
    expect(repositoryMock('deleteTeamMember')).toHaveBeenCalledWith(1, 10);
  });

  it('delegates role create, update and delete using organization-scoped IDs', async () => {
    const roleUpdate: UpdateRoleInput = { title: 'Senior shift lead' };

    await expect(
      service.createRole(1, createRoleInput),
    ).resolves.toBeUndefined();
    await expect(
      service.updateRole(1, 25, roleUpdate),
    ).resolves.toBeUndefined();
    await expect(service.deleteRole(1, 25)).resolves.toBeUndefined();

    expect(repositoryMock('hasTeamMember')).toHaveBeenCalledWith(1, 10);
    expect(repositoryMock('createRole')).toHaveBeenCalledWith(
      1,
      createRoleInput,
    );
    expect(repositoryMock('updateRole')).toHaveBeenCalledWith(
      1,
      25,
      roleUpdate,
    );
    expect(repositoryMock('deleteRole')).toHaveBeenCalledWith(1, 25);
  });

  it.each([
    0,
    -3,
    1.25,
    MAX_DATABASE_INTEGER + 1,
    Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER + 1,
  ])(
    'rejects invalid role ID %p before repository mutation',
    async (roleId) => {
      await expect(
        service.updateRole(1, roleId, { title: 'Changed' }),
      ).rejects.toThrow('roleId must be a positive integer.');
      await expect(service.deleteRole(1, roleId)).rejects.toThrow(
        'roleId must be a positive integer.',
      );

      expect(repositoryMock('getOrganization')).not.toHaveBeenCalled();
      expect(repositoryMock('updateRole')).not.toHaveBeenCalled();
      expect(repositoryMock('deleteRole')).not.toHaveBeenCalled();
    },
  );

  it('rejects invalid assigned member IDs and assignments outside the organization', async () => {
    for (const assignedMemberId of [
      -1,
      MAX_DATABASE_INTEGER + 1,
      Number.MAX_SAFE_INTEGER,
    ]) {
      await expect(
        service.createRole(1, { ...createRoleInput, assignedMemberId }),
      ).rejects.toThrow('assignedMemberId must be a positive integer.');
      await expect(
        service.updateRole(1, 25, { assignedMemberId }),
      ).rejects.toThrow('assignedMemberId must be a positive integer.');
    }
    expect(repositoryMock('hasTeamMember')).not.toHaveBeenCalled();
    expect(repositoryMock('createRole')).not.toHaveBeenCalled();
    expect(repositoryMock('updateRole')).not.toHaveBeenCalled();

    repository.hasTeamMember.mockResolvedValue(false);
    await expect(
      service.updateRole(1, 25, { assignedMemberId: 20 }),
    ).rejects.toThrow(
      'assignedMemberId must identify a team member in this organization.',
    );
    expect(repositoryMock('updateRole')).not.toHaveBeenCalled();
  });

  it('allows explicit role unassignment without a member lookup', async () => {
    await expect(
      service.updateRole(1, 25, { assignedMemberId: null }),
    ).resolves.toBeUndefined();
    await expect(service.unassignRole(1, 25)).resolves.toBeUndefined();

    expect(repositoryMock('hasTeamMember')).not.toHaveBeenCalled();
    expect(repositoryMock('updateRole')).toHaveBeenNthCalledWith(1, 1, 25, {
      assignedMemberId: null,
    });
    expect(repositoryMock('updateRole')).toHaveBeenNthCalledWith(2, 1, 25, {
      assignedMemberId: null,
    });
  });

  it('throws a not-found error when a scoped role update or delete fails', async () => {
    repository.updateRole.mockResolvedValue(false);
    repository.deleteRole.mockResolvedValue(false);

    await expect(
      service.updateRole(1, 25, { title: 'Missing role' }),
    ).rejects.toThrow('Role not found in this organization.');
    await expect(service.deleteRole(1, 25)).rejects.toThrow(
      'Role not found in this organization.',
    );
  });

  it('rejects role mutations when the organization does not exist', async () => {
    repository.getOrganization.mockResolvedValue(null);

    await expect(service.createRole(9, createRoleInput)).rejects.toThrow(
      'Organization not found.',
    );
    await expect(
      service.updateRole(9, 25, { title: 'Changed' }),
    ).rejects.toThrow('Organization not found.');
    await expect(service.deleteRole(9, 25)).rejects.toThrow(
      'Organization not found.',
    );

    expect(repositoryMock('createRole')).not.toHaveBeenCalled();
    expect(repositoryMock('updateRole')).not.toHaveBeenCalled();
    expect(repositoryMock('deleteRole')).not.toHaveBeenCalled();
    expect(repositoryMock('hasTeamMember')).not.toHaveBeenCalled();
  });

  it('delegates equipment create, update and delete with the correct organization scope', async () => {
    const equipmentUpdate: UpdateEquipmentInput = { status: 'Owned' };
    const equipmentInput = {
      name: 'POS tablet',
      category: 'Sales' as const,
      priority: 'Urgent' as const,
      status: 'Missing' as const,
      quantity: 1,
      unitCost: 90,
      notes: null,
    };

    await expect(
      service.createEquipment(3, equipmentInput),
    ).resolves.toBeUndefined();
    await expect(
      service.updateEquipment(3, 30, equipmentUpdate),
    ).resolves.toBeUndefined();
    await expect(service.deleteEquipment(3, 30)).resolves.toBeUndefined();

    expect(repositoryMock('createEquipment')).toHaveBeenCalledWith(
      3,
      equipmentInput,
    );
    expect(repositoryMock('updateEquipment')).toHaveBeenCalledWith(
      3,
      30,
      equipmentUpdate,
    );
    expect(repositoryMock('deleteEquipment')).toHaveBeenCalledWith(3, 30);
  });

  it.each([
    0,
    -1,
    1.5,
    MAX_DATABASE_INTEGER + 1,
    Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER + 1,
  ])(
    'rejects invalid equipment ID %p before repository mutation',
    async (itemId) => {
      await expect(
        service.updateEquipment(1, itemId, { status: 'Owned' }),
      ).rejects.toThrow('equipmentId must be a positive integer.');
      await expect(service.deleteEquipment(1, itemId)).rejects.toThrow(
        'equipmentId must be a positive integer.',
      );

      expect(repositoryMock('getOrganization')).not.toHaveBeenCalled();
      expect(repositoryMock('updateEquipment')).not.toHaveBeenCalled();
      expect(repositoryMock('deleteEquipment')).not.toHaveBeenCalled();
    },
  );

  it('throws not-found errors for missing organizations and unsuccessful equipment mutations', async () => {
    repository.getOrganization.mockResolvedValue(null);
    await expect(
      service.createEquipment(9, {
        name: 'Laptop',
        category: 'Operations',
        priority: 'Medium',
        status: 'Missing',
        quantity: 1,
        unitCost: 0,
        notes: null,
      }),
    ).rejects.toThrow('Organization not found.');
    expect(repositoryMock('createEquipment')).not.toHaveBeenCalled();

    repository.getOrganization.mockResolvedValue(organization);
    repository.updateEquipment.mockResolvedValue(false);
    repository.deleteEquipment.mockResolvedValue(false);
    await expect(
      service.updateEquipment(1, 30, { status: 'Owned' }),
    ).rejects.toThrow('Equipment item not found in this organization.');
    await expect(service.deleteEquipment(1, 30)).rejects.toThrow(
      'Equipment item not found in this organization.',
    );
    expect(repositoryMock('updateEquipment')).toHaveBeenCalledWith(1, 30, {
      status: 'Owned',
    });
    expect(repositoryMock('deleteEquipment')).toHaveBeenCalledWith(1, 30);
  });

  it('propagates repository errors without transforming them', async () => {
    const repositoryError = new Error('repository unavailable');
    repository.listOrganizations.mockRejectedValue(repositoryError);
    await expect(service.listOrganizations()).rejects.toBe(repositoryError);

    repository.getOrganization.mockRejectedValue(repositoryError);
    await expect(service.getOrganization(1)).rejects.toBe(repositoryError);

    repository.getOrganization.mockResolvedValue(organization);
    repository.createTeamMember.mockRejectedValue(repositoryError);
    await expect(
      service.createTeamMember(1, createTeamMemberInput),
    ).rejects.toBe(repositoryError);
  });
});
