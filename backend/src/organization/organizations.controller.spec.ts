import { BadRequestException } from '@nestjs/common';
import type { OrganizationService } from './organization.service';
import { OrganizationsController } from './organizations.controller';

describe('OrganizationsController skill matching endpoint', () => {
  const compareTeamMemberToRoleSkills = jest.fn();
  let controller: OrganizationsController;

  beforeEach(() => {
    compareTeamMemberToRoleSkills.mockReset();
    controller = new OrganizationsController({
      compareTeamMemberToRoleSkills,
    } as unknown as OrganizationService);
  });

  it('returns suggestions in a visible response object', async () => {
    const suggestions = [
      {
        memberSkill: 'Market',
        requiredSkill: 'Marketing',
        explanation: 'Market experience is relevant to marketing work.',
      },
    ];
    compareTeamMemberToRoleSkills.mockResolvedValue(suggestions);

    await expect(
      controller.compareTeamMemberToRoleSkills(1, 16, { teamMemberId: 3 }),
    ).resolves.toEqual({
      suggestions,
      message: 'Related skill suggestions found.',
    });
    expect(compareTeamMemberToRoleSkills).toHaveBeenCalledWith(1, 16, 3);
  });

  it('returns a clear message when there are no suggestions', async () => {
    compareTeamMemberToRoleSkills.mockResolvedValue([]);

    await expect(
      controller.compareTeamMemberToRoleSkills(1, 16, { teamMemberId: 3 }),
    ).resolves.toEqual({
      suggestions: [],
      message: 'No semantically related skill pairs were found.',
    });
  });

  it('rejects invalid request bodies before calling the service', async () => {
    await expect(
      controller.compareTeamMemberToRoleSkills(1, 16, { teamMemberId: '3' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(compareTeamMemberToRoleSkills).not.toHaveBeenCalled();
  });
});

function createServiceMock() {
  return {
    listOrganizations: jest.fn(),
    createOrganization: jest.fn(),
    getOrganization: jest.fn(),
    updateOrganization: jest.fn(),
    getDashboard: jest.fn(),
    createTeamMember: jest.fn(),
    updateTeamMember: jest.fn(),
    deleteTeamMember: jest.fn(),
    compareTeamMemberToRoleSkills: jest.fn(),
    createRole: jest.fn(),
    updateRole: jest.fn(),
    deleteRole: jest.fn(),
    assignRole: jest.fn(),
    unassignRole: jest.fn(),
    createEquipment: jest.fn(),
    updateEquipment: jest.fn(),
    deleteEquipment: jest.fn(),
  };
}

describe('OrganizationsController resource endpoints', () => {
  it('delegates organization listing, creation, retrieval and updates', async () => {
    const service = createServiceMock();
    const controller = new OrganizationsController(
      service as unknown as OrganizationService,
    );
    const organizations = [{ id: 2, name: 'Harbor Market', currency: 'USD' }];
    const created = { id: 3, name: 'Willow', currency: 'LKR' };
    const updated = { id: 2, name: 'Harbor Retail', currency: 'USD' };
    service.listOrganizations.mockResolvedValue(organizations);
    service.createOrganization.mockResolvedValue(created);
    service.getOrganization.mockResolvedValue(organizations[0]);
    service.updateOrganization.mockResolvedValue(updated);

    await expect(controller.listOrganizations()).resolves.toEqual(
      organizations,
    );
    await expect(
      controller.createOrganization({ name: ' Willow ' }),
    ).resolves.toEqual(created);
    await expect(controller.getOrganization(2)).resolves.toEqual(
      organizations[0],
    );
    await expect(
      controller.updateOrganization(2, { name: ' Harbor Retail ' }),
    ).resolves.toEqual(updated);

    expect(service.createOrganization).toHaveBeenCalledWith({
      name: 'Willow',
      currency: 'LKR',
    });
    expect(service.getOrganization).toHaveBeenCalledWith(2);
    expect(service.updateOrganization).toHaveBeenCalledWith(2, {
      name: 'Harbor Retail',
    });
  });

  it('returns dashboard and team, role and equipment collections from the dashboard service result', async () => {
    const service = createServiceMock();
    const controller = new OrganizationsController(
      service as unknown as OrganizationService,
    );
    const members = [{ id: 10, name: 'Asha' }];
    const roles = [{ id: 20, title: 'Shift lead' }];
    const equipmentItems = [{ id: 30, name: 'POS tablet' }];
    const dashboard = {
      organization: { id: 4 },
      members,
      roles,
      equipmentItems,
    };
    service.getDashboard.mockResolvedValue(dashboard);

    await expect(controller.getDashboard(4)).resolves.toEqual(dashboard);
    await expect(controller.getTeamMembers(4)).resolves.toEqual(members);
    await expect(controller.getRoles(4)).resolves.toEqual(roles);
    await expect(controller.getEquipment(4)).resolves.toEqual(equipmentItems);

    expect(service.getDashboard).toHaveBeenCalledTimes(4);
    expect(service.getDashboard.mock.calls).toEqual([[4], [4], [4], [4]]);
  });

  it('parses and delegates team member create, update and delete requests', async () => {
    const service = createServiceMock();
    const controller = new OrganizationsController(
      service as unknown as OrganizationService,
    );

    await expect(
      controller.createTeamMember(7, {
        name: '  Nimal  ',
        contact: ' nimal@example.test ',
        employmentType: 'Part-time',
        workload: 110,
        skills: [' Stock control ', 'STOCK CONTROL'],
      }),
    ).resolves.toEqual({ success: true });
    await expect(
      controller.updateTeamMember(7, 12, {
        name: '  Nimal Silva ',
        skills: [' Support '],
      }),
    ).resolves.toEqual({ success: true });
    await expect(controller.deleteTeamMember(7, 12)).resolves.toEqual({
      success: true,
    });

    expect(service.createTeamMember).toHaveBeenCalledWith(7, {
      name: 'Nimal',
      contact: 'nimal@example.test',
      weeklyCapacity: 40,
      workload: 110,
      employmentType: 'Part-time',
      skills: ['Stock control'],
    });
    expect(service.updateTeamMember).toHaveBeenCalledWith(7, 12, {
      name: 'Nimal Silva',
      skills: ['Support'],
    });
    expect(service.deleteTeamMember).toHaveBeenCalledWith(7, 12);
  });

  it('rejects invalid team member bodies before delegating', async () => {
    const service = createServiceMock();
    const controller = new OrganizationsController(
      service as unknown as OrganizationService,
    );

    await expect(
      controller.createTeamMember(1, {
        name: 'Asha',
        contact: 'asha@example.test',
        employmentType: 'Temporary',
      }),
    ).rejects.toThrow(
      'employmentType must be one of: Full-time, Part-time, Contract.',
    );
    await expect(controller.updateTeamMember(1, 10, {})).rejects.toThrow(
      'Provide at least one team member field to update.',
    );
    expect(service.createTeamMember).not.toHaveBeenCalled();
    expect(service.updateTeamMember).not.toHaveBeenCalled();
  });

  it('parses and delegates role CRUD and assignment operations', async () => {
    const service = createServiceMock();
    const controller = new OrganizationsController(
      service as unknown as OrganizationService,
    );

    await expect(
      controller.createRole(5, {
        title: '  Shift lead ',
        assignedMemberId: 10,
        requiredSkills: [' Scheduling ', 'SCHEDULING'],
      }),
    ).resolves.toEqual({ success: true });
    await expect(
      controller.updateRole(5, 20, { priority: 'Urgent', title: ' Senior ' }),
    ).resolves.toEqual({ success: true });
    await expect(controller.deleteRole(5, 20)).resolves.toEqual({
      success: true,
    });
    await expect(
      controller.assignRole(5, 20, { teamMemberId: 10 }),
    ).resolves.toEqual({ success: true });
    await expect(controller.unassignRole(5, 20)).resolves.toEqual({
      success: true,
    });

    expect(service.createRole).toHaveBeenCalledWith(5, {
      title: 'Shift lead',
      priority: 'Medium',
      assignedMemberId: 10,
      requiredSkills: ['Scheduling'],
    });
    expect(service.updateRole).toHaveBeenCalledWith(5, 20, {
      title: 'Senior',
      priority: 'Urgent',
    });
    expect(service.deleteRole).toHaveBeenCalledWith(5, 20);
    expect(service.assignRole).toHaveBeenCalledWith(5, 20, 10);
    expect(service.unassignRole).toHaveBeenCalledWith(5, 20);
  });

  it('rejects invalid role and assignment request bodies before service calls', async () => {
    const service = createServiceMock();
    const controller = new OrganizationsController(
      service as unknown as OrganizationService,
    );

    await expect(
      controller.createRole(1, { title: 'Cashier', priority: 'High' }),
    ).rejects.toThrow('priority must be one of: Urgent, Medium, Low.');
    await expect(
      controller.assignRole(1, 20, { teamMemberId: '10' }),
    ).rejects.toThrow('teamMemberId must be a positive integer.');
    expect(service.createRole).not.toHaveBeenCalled();
    expect(service.assignRole).not.toHaveBeenCalled();
  });

  it('parses and delegates equipment create, update and delete requests', async () => {
    const service = createServiceMock();
    const controller = new OrganizationsController(
      service as unknown as OrganizationService,
    );

    await expect(
      controller.createEquipment(6, {
        name: '  POS tablet ',
        category: 'Sales',
        priority: 'Medium',
        status: 'Missing',
        unitCost: 99.5,
      }),
    ).resolves.toEqual({ success: true });
    await expect(
      controller.updateEquipment(6, 30, { notes: '  Keep secure ' }),
    ).resolves.toEqual({ success: true });
    await expect(controller.deleteEquipment(6, 30)).resolves.toEqual({
      success: true,
    });

    expect(service.createEquipment).toHaveBeenCalledWith(6, {
      name: 'POS tablet',
      category: 'Sales',
      priority: 'Medium',
      status: 'Missing',
      quantity: 1,
      unitCost: 99.5,
      notes: null,
    });
    expect(service.updateEquipment).toHaveBeenCalledWith(6, 30, {
      notes: 'Keep secure',
    });
    expect(service.deleteEquipment).toHaveBeenCalledWith(6, 30);
  });

  it('rejects invalid equipment bodies before service calls', async () => {
    const service = createServiceMock();
    const controller = new OrganizationsController(
      service as unknown as OrganizationService,
    );

    await expect(
      controller.createEquipment(6, {
        name: 'Tablet',
        category: 'Unknown',
        priority: 'Low',
        status: 'Missing',
      }),
    ).rejects.toThrow(
      'category must be one of: Sales, Operations, Marketing, Finance.',
    );
    await expect(controller.updateEquipment(6, 30, {})).rejects.toThrow(
      'Provide at least one equipment field to update.',
    );
    expect(service.createEquipment).not.toHaveBeenCalled();
    expect(service.updateEquipment).not.toHaveBeenCalled();
  });

  it('propagates service errors from retrieval and mutation endpoints', async () => {
    const service = createServiceMock();
    const controller = new OrganizationsController(
      service as unknown as OrganizationService,
    );
    const serviceError = new Error('organization unavailable');
    service.getOrganization.mockRejectedValue(serviceError);
    service.updateTeamMember.mockRejectedValue(serviceError);

    await expect(controller.getOrganization(9)).rejects.toBe(serviceError);
    await expect(
      controller.updateTeamMember(9, 10, { workload: 50 }),
    ).rejects.toBe(serviceError);
  });
});
