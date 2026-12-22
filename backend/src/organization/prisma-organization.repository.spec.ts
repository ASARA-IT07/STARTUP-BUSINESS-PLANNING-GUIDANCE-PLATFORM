function createTable() {
  const createOrderModel = () => ({
    name: { asc: jest.fn() },
    title: { asc: jest.fn() },
  });
  const query = {
    all: jest.fn(),
    delete: jest.fn(),
    deleteAll: jest.fn(),
    include: jest.fn(),
    orderBy: jest.fn(),
    update: jest.fn(),
  };
  query.include.mockImplementation(
    (
      _relation: string,
      callback: (links: { include: jest.Mock; select: jest.Mock }) => unknown,
    ) => {
      callback({ include: query.include, select: jest.fn() });
      return query;
    },
  );
  query.orderBy.mockImplementation(
    (callback: (model: ReturnType<typeof createOrderModel>) => unknown) => {
      callback(createOrderModel());
      return query;
    },
  );

  return {
    create: jest.fn(),
    first: jest.fn(),
    orderBy: jest
      .fn()
      .mockImplementation(
        (callback: (model: ReturnType<typeof createOrderModel>) => unknown) => {
          callback(createOrderModel());
          return query;
        },
      ),
    upsert: jest.fn(),
    where: jest.fn().mockReturnValue(query),
    query,
  };
}

function createPublic() {
  return {
    EquipmentItem: createTable(),
    Organization: createTable(),
    Role: createTable(),
    RoleRequiredSkill: createTable(),
    Skill: createTable(),
    TeamMember: createTable(),
    TeamMemberSkill: createTable(),
  };
}

const mockTransactionPublic = createPublic();
const mockDb = { orm: { public: createPublic() }, transaction: jest.fn() };

jest.mock('../prisma/db.js', () => ({ db: mockDb }));

import {
  findOrCreateSkill,
  PrismaOrganizationRepository,
} from './prisma-organization.repository.js';
import type {
  CreateEquipmentInput,
  CreateRoleInput,
  CreateTeamMemberInput,
} from './organization.dto';

const organization = { id: 1, name: 'Willow & Co.', currency: 'LKR' };

const teamMemberInput: CreateTeamMemberInput = {
  name: 'Asha Perera',
  contact: 'asha@example.test',
  weeklyCapacity: 40,
  workload: 110,
  employmentType: 'Full-time',
  skills: ['Marketing'],
};

const roleInput: CreateRoleInput = {
  title: 'Marketing lead',
  priority: 'Urgent',
  assignedMemberId: 10,
  requiredSkills: ['Marketing'],
};

const equipmentInput: CreateEquipmentInput = {
  name: 'POS tablet',
  category: 'Sales',
  priority: 'Medium',
  status: 'Missing',
  quantity: 2,
  unitCost: 125.5,
  notes: null,
};

function resetPublicOrm(publicOrm: Record<string, unknown>): void {
  for (const tableValue of Object.values(publicOrm)) {
    const table = tableValue as {
      create: jest.Mock;
      first: jest.Mock;
      orderBy: jest.Mock;
      upsert: jest.Mock;
      where: jest.Mock;
      query: Record<string, jest.Mock>;
    };
    for (const method of [
      table.create,
      table.first,
      table.orderBy,
      table.upsert,
      table.where,
      ...Object.values(table.query),
    ]) {
      method.mockReset();
    }
    table.orderBy.mockImplementation(
      (
        callback: (model: {
          name: { asc: jest.Mock };
          title: { asc: jest.Mock };
        }) => unknown,
      ) => {
        callback({ name: { asc: jest.fn() }, title: { asc: jest.fn() } });
        return table.query;
      },
    );
    table.where.mockReturnValue(table.query);
    table.query.include.mockImplementation(
      (
        _relation: string,
        callback: (links: { include: jest.Mock; select: jest.Mock }) => unknown,
      ) => {
        callback({ include: table.query.include, select: jest.fn() });
        return table.query;
      },
    );
    table.query.orderBy.mockImplementation(
      (
        callback: (model: {
          name: { asc: jest.Mock };
          title: { asc: jest.Mock };
        }) => unknown,
      ) => {
        callback({ name: { asc: jest.fn() }, title: { asc: jest.fn() } });
        return table.query;
      },
    );
  }
}

describe('PrismaOrganizationRepository', () => {
  const repository = new PrismaOrganizationRepository();

  beforeEach(() => {
    resetPublicOrm(mockDb.orm.public);
    resetPublicOrm(mockTransactionPublic);
    mockDb.transaction
      .mockReset()
      .mockImplementation((callback) =>
        callback({ orm: { public: mockTransactionPublic } }),
      );
  });

  it('lists organizations in name order and maps their public fields', async () => {
    const rows = [organization, { id: 2, name: 'Amber Shop', currency: 'USD' }];
    mockDb.orm.public.Organization.query.all.mockResolvedValue(rows);

    await expect(repository.listOrganizations()).resolves.toEqual(rows);
    expect(mockDb.orm.public.Organization.orderBy).toHaveBeenCalledTimes(1);
  });

  it('retrieves, creates and updates organization records', async () => {
    mockDb.orm.public.Organization.first.mockResolvedValue(organization);
    mockDb.orm.public.Organization.create.mockResolvedValue(organization);
    mockDb.orm.public.Organization.query.update.mockResolvedValue({
      ...organization,
      name: 'Willow Stores',
    });

    await expect(repository.getOrganization(1)).resolves.toEqual(organization);
    await expect(
      repository.createOrganization({
        name: organization.name,
        currency: 'LKR',
      }),
    ).resolves.toEqual(organization);
    await expect(
      repository.updateOrganization(1, { name: 'Willow Stores' }),
    ).resolves.toEqual({ ...organization, name: 'Willow Stores' });

    expect(mockDb.orm.public.Organization.first).toHaveBeenCalledWith({
      id: 1,
    });
    expect(mockDb.orm.public.Organization.create).toHaveBeenCalledWith({
      name: organization.name,
      currency: 'LKR',
    });
    expect(mockDb.orm.public.Organization.where).toHaveBeenCalledWith({
      id: 1,
    });
    expect(mockDb.orm.public.Organization.query.update).toHaveBeenCalledWith({
      name: 'Willow Stores',
    });
  });

  it('returns null for organizations that do not exist or cannot be updated', async () => {
    mockDb.orm.public.Organization.first.mockResolvedValue(null);
    mockDb.orm.public.Organization.query.update.mockResolvedValue(null);

    await expect(repository.getOrganization(404)).resolves.toBeNull();
    await expect(
      repository.updateOrganization(404, { name: 'Missing' }),
    ).resolves.toBeNull();
    expect(mockDb.orm.public.Organization.first).toHaveBeenCalledWith({
      id: 404,
    });
    expect(mockDb.orm.public.Organization.where).toHaveBeenCalledWith({
      id: 404,
    });
  });

  it('returns null workspace when the organization is missing', async () => {
    mockDb.orm.public.Organization.first.mockResolvedValue(null);

    await expect(repository.getWorkspace(7)).resolves.toBeNull();
    expect(mockDb.orm.public.Organization.first).toHaveBeenCalledWith({
      id: 7,
    });
    expect(mockDb.orm.public.TeamMember.where).not.toHaveBeenCalled();
    expect(mockDb.orm.public.Role.where).not.toHaveBeenCalled();
    expect(mockDb.orm.public.EquipmentItem.where).not.toHaveBeenCalled();
  });

  it('loads an organization-scoped workspace and maps member, role and equipment records', async () => {
    const memberRow = {
      id: 10,
      organizationId: 1,
      name: 'Asha',
      contact: 'asha@example.test',
      weeklyCapacity: 40,
      workload: 101,
      employmentType: 'Full-time',
      skills: [{ skill: { name: 'Marketing' } }],
    };
    const roleRow = {
      id: 20,
      organizationId: 1,
      title: 'Marketing lead',
      priority: 'Urgent',
      assignedMemberId: 10,
      assignedMember: {
        name: 'Asha',
        skills: [{ skill: { name: 'Marketing' } }],
      },
      requiredSkills: [{ skill: { name: 'Communication' } }],
    };
    const equipmentRow = {
      id: 30,
      organizationId: 1,
      name: 'POS tablet',
      category: 'Sales',
      priority: 'Medium',
      status: 'Missing',
      quantity: 2,
      unitCost: '125.50',
      notes: null,
    };
    mockDb.orm.public.Organization.first.mockResolvedValue(organization);
    mockDb.orm.public.TeamMember.query.all.mockResolvedValue([memberRow]);
    mockDb.orm.public.Role.query.all.mockResolvedValue([roleRow]);
    mockDb.orm.public.EquipmentItem.query.all.mockResolvedValue([equipmentRow]);

    await expect(repository.getWorkspace(1)).resolves.toEqual({
      organization,
      members: [
        {
          id: 10,
          organizationId: 1,
          name: 'Asha',
          contact: 'asha@example.test',
          weeklyCapacity: 40,
          workload: 101,
          employmentType: 'Full-time',
          skills: ['Marketing'],
        },
      ],
      roles: [
        {
          id: 20,
          organizationId: 1,
          title: 'Marketing lead',
          priority: 'Urgent',
          assignedMemberId: 10,
          assignedMemberName: 'Asha',
          assignedMemberSkills: ['Marketing'],
          requiredSkills: ['Communication'],
        },
      ],
      equipmentItems: [
        {
          id: 30,
          organizationId: 1,
          name: 'POS tablet',
          category: 'Sales',
          priority: 'Medium',
          status: 'Missing',
          quantity: 2,
          unitCost: 125.5,
          notes: '',
        },
      ],
    });
    expect(mockDb.orm.public.TeamMember.where).toHaveBeenCalledWith({
      organizationId: 1,
    });
    expect(mockDb.orm.public.Role.where).toHaveBeenCalledWith({
      organizationId: 1,
    });
    expect(mockDb.orm.public.EquipmentItem.where).toHaveBeenCalledWith({
      organizationId: 1,
    });
  });

  it('rejects workspace skill links without referenced skills', async () => {
    mockDb.orm.public.Organization.first.mockResolvedValue(organization);
    mockDb.orm.public.TeamMember.query.all.mockResolvedValue([
      {
        id: 10,
        organizationId: 1,
        name: 'Asha',
        contact: 'asha@example.test',
        weeklyCapacity: 40,
        workload: 0,
        employmentType: 'Full-time',
        skills: [{ skill: null }],
      },
    ]);
    mockDb.orm.public.Role.query.all.mockResolvedValue([]);
    mockDb.orm.public.EquipmentItem.query.all.mockResolvedValue([]);

    await expect(repository.getWorkspace(1)).rejects.toThrow(
      'A team member skill link has no skill.',
    );
  });

  it('maps unassigned roles with empty skill lists', async () => {
    mockDb.orm.public.Organization.first.mockResolvedValue(organization);
    mockDb.orm.public.TeamMember.query.all.mockResolvedValue([]);
    mockDb.orm.public.Role.query.all.mockResolvedValue([
      {
        id: 21,
        organizationId: 1,
        title: 'Cashier',
        priority: 'Medium',
        assignedMemberId: null,
        assignedMember: null,
        requiredSkills: [],
      },
    ]);
    mockDb.orm.public.EquipmentItem.query.all.mockResolvedValue([]);

    await expect(repository.getWorkspace(1)).resolves.toMatchObject({
      roles: [
        {
          assignedMemberId: null,
          assignedMemberName: null,
          assignedMemberSkills: [],
          requiredSkills: [],
        },
      ],
    });
  });

  it('rejects role skill links that have no referenced skill', async () => {
    mockDb.orm.public.Organization.first.mockResolvedValue(organization);
    mockDb.orm.public.TeamMember.query.all.mockResolvedValue([]);
    mockDb.orm.public.Role.query.all.mockResolvedValue([
      {
        id: 21,
        organizationId: 1,
        title: 'Cashier',
        priority: 'Medium',
        assignedMemberId: null,
        assignedMember: null,
        requiredSkills: [{ skill: null }],
      },
    ]);
    mockDb.orm.public.EquipmentItem.query.all.mockResolvedValue([]);

    await expect(repository.getWorkspace(1)).rejects.toThrow(
      'A required skill link has no skill.',
    );
  });

  it('rejects assigned-member skill links that have no referenced skill', async () => {
    mockDb.orm.public.Organization.first.mockResolvedValue(organization);
    mockDb.orm.public.TeamMember.query.all.mockResolvedValue([]);
    mockDb.orm.public.Role.query.all.mockResolvedValue([
      {
        id: 21,
        organizationId: 1,
        title: 'Cashier',
        priority: 'Medium',
        assignedMemberId: 10,
        assignedMember: { name: 'Asha', skills: [{ skill: null }] },
        requiredSkills: [],
      },
    ]);
    mockDb.orm.public.EquipmentItem.query.all.mockResolvedValue([]);

    await expect(repository.getWorkspace(1)).rejects.toThrow(
      'A team member skill link has no skill.',
    );
  });

  it('checks whether a member belongs to the requested organization', async () => {
    mockDb.orm.public.TeamMember.first.mockResolvedValue({ id: 10 });

    await expect(repository.hasTeamMember(1, 10)).resolves.toBe(true);
    expect(mockDb.orm.public.TeamMember.first).toHaveBeenCalledWith({
      id: 10,
      organizationId: 1,
    });

    mockDb.orm.public.TeamMember.first.mockResolvedValue(null);
    await expect(repository.hasTeamMember(2, 10)).resolves.toBe(false);
  });

  it('creates a team member and replaces member skills inside one transaction', async () => {
    mockTransactionPublic.TeamMember.create.mockResolvedValue({ id: 11 });
    mockTransactionPublic.Skill.upsert.mockResolvedValue({
      id: 50,
      name: 'Marketing',
      normalizedName: 'marketing',
    });

    await repository.createTeamMember(1, {
      ...teamMemberInput,
      skills: ['Marketing', 'Sales'],
    });

    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
    expect(mockTransactionPublic.TeamMember.create).toHaveBeenCalledWith({
      organizationId: 1,
      name: 'Asha Perera',
      contact: 'asha@example.test',
      weeklyCapacity: 40,
      workload: 110,
      employmentType: 'Full-time',
    });
    expect(
      mockTransactionPublic.TeamMemberSkill.query.deleteAll,
    ).toHaveBeenCalledWith();
    expect(mockTransactionPublic.Skill.upsert).toHaveBeenCalledTimes(2);
    expect(mockTransactionPublic.TeamMemberSkill.create).toHaveBeenCalledWith({
      teamMemberId: 11,
      skillId: 50,
    });
  });

  it('updates a member only within the organization and replaces skills when provided', async () => {
    mockTransactionPublic.TeamMember.first.mockResolvedValue({ id: 10 });
    mockTransactionPublic.Skill.upsert.mockResolvedValue({
      id: 51,
      name: 'Sales',
      normalizedName: 'sales',
    });

    await expect(
      repository.updateTeamMember(2, 10, {
        name: 'Asha Silva',
        skills: ['Sales'],
      }),
    ).resolves.toBe(true);
    expect(mockTransactionPublic.TeamMember.first).toHaveBeenCalledWith({
      id: 10,
      organizationId: 2,
    });
    expect(mockTransactionPublic.TeamMember.where).toHaveBeenCalledWith({
      id: 10,
      organizationId: 2,
    });
    expect(mockTransactionPublic.TeamMember.query.update).toHaveBeenCalledWith({
      name: 'Asha Silva',
    });
    expect(
      mockTransactionPublic.TeamMemberSkill.query.deleteAll,
    ).toHaveBeenCalled();
    expect(mockTransactionPublic.TeamMemberSkill.create).toHaveBeenCalledWith({
      teamMemberId: 10,
      skillId: 51,
    });
  });

  it('returns false for an absent member and skips updates for an empty scalar patch', async () => {
    mockTransactionPublic.TeamMember.first.mockResolvedValue(null);
    await expect(repository.updateTeamMember(1, 404, {})).resolves.toBe(false);
    expect(
      mockTransactionPublic.TeamMember.query.update,
    ).not.toHaveBeenCalled();
    expect(
      mockTransactionPublic.TeamMemberSkill.query.deleteAll,
    ).not.toHaveBeenCalled();

    mockTransactionPublic.TeamMember.first.mockResolvedValue({ id: 10 });
    await expect(repository.updateTeamMember(1, 10, {})).resolves.toBe(true);
    expect(
      mockTransactionPublic.TeamMember.query.update,
    ).not.toHaveBeenCalled();
  });

  it.each([null, { id: 10 }])(
    'maps delete result %p to the repository success contract',
    async (deleted) => {
      mockDb.orm.public.TeamMember.query.delete.mockResolvedValue(deleted);

      await expect(repository.deleteTeamMember(3, 10)).resolves.toBe(
        deleted !== null,
      );
      expect(mockDb.orm.public.TeamMember.where).toHaveBeenCalledWith({
        id: 10,
        organizationId: 3,
      });
    },
  );

  it('creates roles with organization-scoped assignment and replaces required skills transactionally', async () => {
    mockTransactionPublic.Role.create.mockResolvedValue({ id: 20 });
    mockTransactionPublic.Skill.upsert.mockResolvedValue({
      id: 60,
      name: 'Marketing',
      normalizedName: 'marketing',
    });

    await repository.createRole(4, roleInput);

    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
    expect(mockTransactionPublic.Role.create).toHaveBeenCalledWith({
      organizationId: 4,
      title: 'Marketing lead',
      priority: 'Urgent',
      assignedMemberId: 10,
      assignedMemberOrganizationId: 4,
    });
    expect(
      mockTransactionPublic.RoleRequiredSkill.query.deleteAll,
    ).toHaveBeenCalled();
    expect(mockTransactionPublic.RoleRequiredSkill.create).toHaveBeenCalledWith(
      {
        roleId: 20,
        skillId: 60,
      },
    );
  });

  it('stores null assignment scope for an unassigned role', async () => {
    mockTransactionPublic.Role.create.mockResolvedValue({ id: 21 });
    mockTransactionPublic.Skill.upsert.mockResolvedValue({
      id: 60,
      name: 'Marketing',
      normalizedName: 'marketing',
    });

    await repository.createRole(4, { ...roleInput, assignedMemberId: null });

    expect(mockTransactionPublic.Role.create).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 4,
        assignedMemberId: null,
        assignedMemberOrganizationId: null,
      }),
    );
  });

  it('updates role fields and assignment scope in an organization-scoped transaction', async () => {
    mockTransactionPublic.Role.first.mockResolvedValue({ id: 20 });

    await expect(
      repository.updateRole(4, 20, {
        title: 'Senior lead',
        assignedMemberId: 12,
      }),
    ).resolves.toBe(true);
    expect(mockTransactionPublic.Role.first).toHaveBeenCalledWith({
      id: 20,
      organizationId: 4,
    });
    expect(mockTransactionPublic.Role.where).toHaveBeenCalledWith({
      id: 20,
      organizationId: 4,
    });
    expect(mockTransactionPublic.Role.query.update).toHaveBeenCalledWith({
      title: 'Senior lead',
      assignedMemberId: 12,
      assignedMemberOrganizationId: 4,
    });
  });

  it('clears the assigned-member organization scope when a role is unassigned', async () => {
    mockTransactionPublic.Role.first.mockResolvedValue({ id: 20 });

    await expect(
      repository.updateRole(4, 20, { assignedMemberId: null }),
    ).resolves.toBe(true);

    expect(mockTransactionPublic.Role.query.update).toHaveBeenCalledWith({
      assignedMemberId: null,
      assignedMemberOrganizationId: null,
    });
  });

  it('returns false for a missing role and replaces required skills when requested', async () => {
    mockTransactionPublic.Role.first.mockResolvedValue(null);
    await expect(repository.updateRole(1, 404, {})).resolves.toBe(false);

    mockTransactionPublic.Role.first.mockResolvedValue({ id: 20 });
    mockTransactionPublic.Skill.upsert.mockResolvedValue({
      id: 61,
      name: 'Communication',
      normalizedName: 'communication',
    });
    await expect(
      repository.updateRole(1, 20, { requiredSkills: ['Communication'] }),
    ).resolves.toBe(true);
    expect(
      mockTransactionPublic.RoleRequiredSkill.query.deleteAll,
    ).toHaveBeenCalled();
    expect(mockTransactionPublic.RoleRequiredSkill.create).toHaveBeenCalledWith(
      {
        roleId: 20,
        skillId: 61,
      },
    );
  });

  it.each([null, { id: 20 }])(
    'maps role delete result %p to the repository success contract',
    async (deleted) => {
      mockDb.orm.public.Role.query.delete.mockResolvedValue(deleted);

      await expect(repository.deleteRole(5, 20)).resolves.toBe(
        deleted !== null,
      );
      expect(mockDb.orm.public.Role.where).toHaveBeenCalledWith({
        id: 20,
        organizationId: 5,
      });
    },
  );

  it('creates equipment with organization ownership and two-decimal cost storage', async () => {
    await repository.createEquipment(8, equipmentInput);

    expect(mockDb.orm.public.EquipmentItem.create).toHaveBeenCalledWith({
      organizationId: 8,
      name: 'POS tablet',
      category: 'Sales',
      priority: 'Medium',
      status: 'Missing',
      quantity: 2,
      unitCost: '125.50',
      notes: null,
    });
  });

  it('updates equipment within its organization and converts only a provided cost', async () => {
    mockDb.orm.public.EquipmentItem.query.update.mockResolvedValue({ id: 30 });

    await expect(
      repository.updateEquipment(8, 30, { quantity: 3, unitCost: 9.5 }),
    ).resolves.toBe(true);
    expect(mockDb.orm.public.EquipmentItem.where).toHaveBeenCalledWith({
      id: 30,
      organizationId: 8,
    });
    expect(mockDb.orm.public.EquipmentItem.query.update).toHaveBeenCalledWith({
      quantity: 3,
      unitCost: '9.50',
    });
  });

  it('returns false when equipment update or deletion finds no row', async () => {
    mockDb.orm.public.EquipmentItem.query.update.mockResolvedValue(null);
    mockDb.orm.public.EquipmentItem.query.delete.mockResolvedValue(null);

    await expect(
      repository.updateEquipment(9, 30, { status: 'Owned' }),
    ).resolves.toBe(false);
    await expect(repository.deleteEquipment(9, 30)).resolves.toBe(false);
    expect(mockDb.orm.public.EquipmentItem.where).toHaveBeenNthCalledWith(1, {
      id: 30,
      organizationId: 9,
    });
    expect(mockDb.orm.public.EquipmentItem.where).toHaveBeenNthCalledWith(2, {
      id: 30,
      organizationId: 9,
    });
  });

  it('propagates ORM errors and transaction callback errors unchanged', async () => {
    const databaseError = new Error('query failed');
    mockDb.orm.public.Organization.first.mockRejectedValue(databaseError);
    await expect(repository.getOrganization(1)).rejects.toBe(databaseError);

    mockTransactionPublic.TeamMember.create.mockRejectedValue(databaseError);
    await expect(repository.createTeamMember(1, teamMemberInput)).rejects.toBe(
      databaseError,
    );
  });
});

describe('findOrCreateSkill', () => {
  it('trims a skill and upserts the shared catalogue by normalized name', async () => {
    const skill = { id: 7, name: 'Market', normalizedName: 'market' };
    mockDb.orm.public.Skill.upsert.mockResolvedValue(skill);

    await expect(
      findOrCreateSkill(
        { orm: { public: { Skill: mockDb.orm.public.Skill } } },
        '  MARKET  ',
      ),
    ).resolves.toEqual(skill);
    expect(mockDb.orm.public.Skill.upsert).toHaveBeenCalledWith({
      create: { name: 'MARKET', normalizedName: 'market' },
      update: { normalizedName: 'market' },
      conflictOn: { normalizedName: 'market' },
    });
  });
});
