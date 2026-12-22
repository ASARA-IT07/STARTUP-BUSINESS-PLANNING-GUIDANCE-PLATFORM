import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { OrganizationRepository } from './organization.repository';
import { OrganizationService } from './organization.service';
import type { GeminiSkillMatchingService } from './gemini-skill-matching.service';
import { parseCreateEquipment, parseUpdateEquipment } from './organization.dto';
import { WORKLOAD_OVERLOAD_THRESHOLD } from './organization.constants';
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
  let repository: jest.Mocked<OrganizationRepository>;
  let geminiSkillMatchingService: jest.Mocked<
    Pick<GeminiSkillMatchingService, 'suggestMatches'>
  >;
  let service: OrganizationService;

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
});
