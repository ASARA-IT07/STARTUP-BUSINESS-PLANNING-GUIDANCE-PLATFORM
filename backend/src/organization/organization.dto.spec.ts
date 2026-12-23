import { BadRequestException } from '@nestjs/common';
import { MAX_DATABASE_INTEGER } from './organization.constants';
import {
  parseAssignRole,
  parseCreateEquipment,
  parseCreateOrganization,
  parseCreateRole,
  parseCreateTeamMember,
  parseSkillMatchRequest,
  parseUpdateEquipment,
  parseUpdateOrganization,
  parseUpdateRole,
  parseUpdateTeamMember,
} from './organization.dto';

const invalidBodyShapes: unknown[] = [null, undefined, [], 'value', 1];

function expectBadRequest(action: () => unknown, message: string): void {
  try {
    action();
    throw new Error('Expected the parser to reject the input.');
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).message).toBe(message);
  }
}

function validTeamMember(overrides: Record<string, unknown> = {}) {
  return {
    name: ' Asha Perera ',
    contact: ' asha@example.test ',
    employmentType: 'Full-time',
    ...overrides,
  };
}

function validEquipment(overrides: Record<string, unknown> = {}) {
  return {
    name: ' POS tablet ',
    category: 'Sales',
    priority: 'Urgent',
    status: 'Missing',
    ...overrides,
  };
}

describe('organization DTO body validation', () => {
  it.each(invalidBodyShapes)(
    'rejects non-object request bodies (%p)',
    (body) => {
      expectBadRequest(
        () => parseCreateOrganization(body),
        'Request body must be a JSON object.',
      );
    },
  );

  it('trims required strings and defaults a missing organization currency to LKR', () => {
    const parsed = parseCreateOrganization({ name: '  Willow & Co.  ' });

    expect(parsed).toEqual({ name: 'Willow & Co.', currency: 'LKR' });
  });

  it.each([undefined, null, '', '   ', 4])(
    'rejects an invalid required organization name (%p)',
    (name) => {
      expectBadRequest(
        () => parseCreateOrganization({ name }),
        'name is required.',
      );
    },
  );

  it('normalizes an explicit currency code and allows organization partial updates', () => {
    expect(
      parseCreateOrganization({ name: 'Willow', currency: ' usd ' }),
    ).toEqual({
      name: 'Willow',
      currency: 'USD',
    });
    expect(parseUpdateOrganization({ currency: ' eur ' })).toEqual({
      currency: 'EUR',
    });
    expect(parseUpdateOrganization({ name: '  New Name  ' })).toEqual({
      name: 'New Name',
    });
  });

  it.each(['US', 'USDD', '12A', 'U$D'])(
    'rejects invalid currency %p',
    (currency) => {
      expectBadRequest(
        () => parseCreateOrganization({ name: 'Willow', currency }),
        'currency must be a three-letter currency code.',
      );
    },
  );

  it('rejects empty organization update bodies and whitespace names', () => {
    expectBadRequest(
      () => parseUpdateOrganization({}),
      'Provide at least one organization field to update.',
    );
    expectBadRequest(
      () => parseUpdateOrganization({ name: '  ' }),
      'name is required.',
    );
  });
});

describe('team member DTO validation', () => {
  it('trims strings, defaults capacity and workload, and defaults skills to an empty list', () => {
    const parsed = parseCreateTeamMember(validTeamMember());

    expect(parsed).toEqual({
      name: 'Asha Perera',
      contact: 'asha@example.test',
      weeklyCapacity: 40,
      workload: 0,
      employmentType: 'Full-time',
      skills: [],
    });
  });

  it.each([1, 40, 168])(
    'accepts weekly capacity %i on create and update',
    (weeklyCapacity) => {
      expect(
        parseCreateTeamMember(validTeamMember({ weeklyCapacity }))
          .weeklyCapacity,
      ).toBe(weeklyCapacity);
      expect(parseUpdateTeamMember({ weeklyCapacity })).toEqual({
        weeklyCapacity,
      });
    },
  );

  it.each([0, -1, 169, 40.5])(
    'rejects out-of-range or fractional weekly capacity %p',
    (weeklyCapacity) => {
      expectBadRequest(
        () => parseCreateTeamMember(validTeamMember({ weeklyCapacity })),
        'weeklyCapacity must be an integer from 1 to 168.',
      );
    },
  );

  it.each([0, 100, 101, 250, MAX_DATABASE_INTEGER])(
    'accepts non-negative whole-number workload %i without clamping',
    (workload) => {
      expect(
        parseCreateTeamMember(validTeamMember({ workload })).workload,
      ).toBe(workload);
      expect(parseUpdateTeamMember({ workload })).toEqual({ workload });
    },
  );

  it.each([-1, 2.5, MAX_DATABASE_INTEGER + 1, Number.MAX_SAFE_INTEGER])(
    'rejects invalid workload %p',
    (workload) => {
      const message = 'workload must be a non-negative integer.';
      expectBadRequest(
        () => parseCreateTeamMember(validTeamMember({ workload })),
        message,
      );
      expectBadRequest(() => parseUpdateTeamMember({ workload }), message);
    },
  );

  it('trims skills and deduplicates case-insensitively while preserving first spelling', () => {
    const parsed = parseCreateTeamMember(
      validTeamMember({ skills: ['  Marketing ', 'MARKETING', 'Sales'] }),
    );

    expect(parsed.skills).toEqual(['Marketing', 'Sales']);
    expect(parseUpdateTeamMember({ skills: ['Support', ' support '] })).toEqual(
      {
        skills: ['Support'],
      },
    );
  });

  it.each([
    { skills: 'Marketing', message: 'skills must be an array of skill names.' },
    { skills: [1], message: 'skills must be an array of skill names.' },
    { skills: [''], message: 'skills cannot contain empty skills.' },
  ])('rejects invalid skills input $skills', ({ skills, message }) => {
    expectBadRequest(
      () => parseCreateTeamMember(validTeamMember({ skills })),
      message,
    );
  });

  it.each(['Consultant', 'full-time', null])(
    'rejects unsupported employment type %p',
    (employmentType) => {
      expectBadRequest(
        () => parseCreateTeamMember(validTeamMember({ employmentType })),
        'employmentType must be one of: Full-time, Part-time, Contract.',
      );
    },
  );

  it('accepts optional update fields but rejects an empty update body', () => {
    expect(
      parseUpdateTeamMember({
        contact: '  new@example.test  ',
        employmentType: 'Contract',
      }),
    ).toEqual({ contact: 'new@example.test', employmentType: 'Contract' });
    expectBadRequest(
      () => parseUpdateTeamMember({}),
      'Provide at least one team member field to update.',
    );
  });

  it('trims an updated name and normalizes updated skills', () => {
    expect(
      parseUpdateTeamMember({
        name: '  Nimal  ',
        skills: ['  Stock control  '],
      }),
    ).toEqual({ name: 'Nimal', skills: ['Stock control'] });
  });
});

describe('role DTO validation', () => {
  it('uses the default priority and unassigned role values', () => {
    expect(parseCreateRole({ title: '  Cashier  ' })).toEqual({
      title: 'Cashier',
      priority: 'Medium',
      assignedMemberId: null,
      requiredSkills: [],
    });
  });

  it.each(['Urgent', 'Medium', 'Low'])(
    'accepts role priority %s',
    (priority) => {
      expect(parseCreateRole({ title: 'Cashier', priority }).priority).toBe(
        priority,
      );
      expect(parseUpdateRole({ priority })).toEqual({ priority });
    },
  );

  it('rejects invalid priorities with the supported values in the message', () => {
    expectBadRequest(
      () => parseCreateRole({ title: 'Cashier', priority: 'High' }),
      'priority must be one of: Urgent, Medium, Low.',
    );
  });

  it('accepts null or valid positive assigned member IDs and preserves explicit unassignment', () => {
    expect(
      parseCreateRole({ title: 'Cashier', assignedMemberId: 7 })
        .assignedMemberId,
    ).toBe(7);
    expect(
      parseCreateRole({ title: 'Cashier', assignedMemberId: null })
        .assignedMemberId,
    ).toBeNull();
    expect(parseUpdateRole({ assignedMemberId: null })).toEqual({
      assignedMemberId: null,
    });
  });

  it.each([
    0,
    -1,
    1.5,
    MAX_DATABASE_INTEGER + 1,
    Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER + 1,
    '7',
  ])('rejects invalid assigned member ID %p', (assignedMemberId) => {
    expectBadRequest(
      () => parseCreateRole({ title: 'Cashier', assignedMemberId }),
      'assignedMemberId must be a positive integer.',
    );
    expectBadRequest(
      () => parseUpdateRole({ assignedMemberId }),
      'assignedMemberId must be a positive integer.',
    );
  });

  it.each([1, MAX_DATABASE_INTEGER])(
    'accepts positive database-range ID %i in create, update and request parsers',
    (id) => {
      expect(MAX_DATABASE_INTEGER).toBe(2_147_483_647);
      expect(
        parseCreateRole({ title: 'Cashier', assignedMemberId: id }),
      ).toMatchObject({
        assignedMemberId: id,
      });
      expect(parseUpdateRole({ assignedMemberId: id })).toEqual({
        assignedMemberId: id,
      });
      expect(parseAssignRole({ teamMemberId: id })).toEqual({
        teamMemberId: id,
      });
      expect(parseSkillMatchRequest({ teamMemberId: id })).toEqual({
        teamMemberId: id,
      });
    },
  );

  it.each([
    0,
    -1,
    1.25,
    MAX_DATABASE_INTEGER + 1,
    Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER + 1,
    '1',
    null,
  ])(
    'rejects invalid request ID %p in both request parsers',
    (teamMemberId) => {
      const message = 'teamMemberId must be a positive integer.';
      expectBadRequest(() => parseAssignRole({ teamMemberId }), message);
      expectBadRequest(() => parseSkillMatchRequest({ teamMemberId }), message);
    },
  );

  it('trims and deduplicates required skills and rejects empty update bodies', () => {
    expect(
      parseCreateRole({
        title: 'Cashier',
        requiredSkills: ['Customer care', ' customer CARE '],
      }).requiredSkills,
    ).toEqual(['Customer care']);
    expectBadRequest(
      () => parseUpdateRole({}),
      'Provide at least one role field to update.',
    );
  });

  it('normalizes each optional role update field, including a positive assignment', () => {
    expect(
      parseUpdateRole({
        title: '  Shift lead  ',
        requiredSkills: ['  Scheduling  '],
        assignedMemberId: 9,
      }),
    ).toEqual({
      title: 'Shift lead',
      requiredSkills: ['Scheduling'],
      assignedMemberId: 9,
    });
  });
});

describe('equipment DTO validation', () => {
  it('applies equipment defaults and converts omitted or blank notes to null', () => {
    expect(parseCreateEquipment(validEquipment())).toEqual({
      name: 'POS tablet',
      category: 'Sales',
      priority: 'Urgent',
      status: 'Missing',
      quantity: 1,
      unitCost: 0,
      notes: null,
    });
  });

  it.each(['Sales', 'Operations', 'Marketing', 'Finance'])(
    'accepts equipment category %s',
    (category) => {
      expect(parseCreateEquipment(validEquipment({ category })).category).toBe(
        category,
      );
    },
  );

  it.each(['Missing', 'Owned'])('accepts equipment status %s', (status) => {
    expect(parseCreateEquipment(validEquipment({ status })).status).toBe(
      status,
    );
    expect(parseUpdateEquipment({ status })).toEqual({ status });
  });

  it.each([
    [
      'category',
      'Other',
      'category must be one of: Sales, Operations, Marketing, Finance.',
    ],
    ['priority', 'Critical', 'priority must be one of: Urgent, Medium, Low.'],
    ['status', 'Broken', 'status must be one of: Missing, Owned.'],
  ])('rejects invalid equipment %s', (field, value, message) => {
    expectBadRequest(
      () => parseCreateEquipment(validEquipment({ [field]: value })),
      message,
    );
  });

  it.each([1, 2, MAX_DATABASE_INTEGER])(
    'accepts positive database-range integer quantity %i',
    (quantity) => {
      expect(parseCreateEquipment(validEquipment({ quantity })).quantity).toBe(
        quantity,
      );
      expect(parseUpdateEquipment({ quantity })).toEqual({ quantity });
    },
  );

  it.each([0, -1, 1.5, MAX_DATABASE_INTEGER + 1, Number.MAX_SAFE_INTEGER])(
    'rejects invalid equipment quantity %p',
    (quantity) => {
      const message = 'quantity must be a positive integer.';
      expectBadRequest(
        () => parseCreateEquipment(validEquipment({ quantity })),
        message,
      );
      expectBadRequest(() => parseUpdateEquipment({ quantity }), message);
    },
  );

  it.each([Infinity, NaN, '1'])(
    'rejects non-finite or non-number quantity %p',
    (quantity) => {
      expectBadRequest(
        () => parseCreateEquipment(validEquipment({ quantity })),
        'quantity must be a finite number.',
      );
    },
  );

  it.each([0, 10.25, 9_999_999_999.99])(
    'accepts valid unit cost %s',
    (unitCost) => {
      expect(parseCreateEquipment(validEquipment({ unitCost })).unitCost).toBe(
        unitCost,
      );
    },
  );

  it.each([-0.01, 10.001, 10_000_000_000])(
    'rejects negative, over-precision or over-limit cost %s',
    (unitCost) => {
      expectBadRequest(
        () => parseCreateEquipment(validEquipment({ unitCost })),
        'unitCost must be non-negative and have no more than two decimal places.',
      );
    },
  );

  it.each([Infinity, NaN, '10.00'])(
    'rejects non-finite or non-number cost %p',
    (unitCost) => {
      expectBadRequest(
        () => parseCreateEquipment(validEquipment({ unitCost })),
        'unitCost must be a finite number.',
      );
    },
  );

  it('preserves null notes, trims non-empty notes, and rejects other note types', () => {
    expect(
      parseCreateEquipment(validEquipment({ notes: null })).notes,
    ).toBeNull();
    expect(
      parseCreateEquipment(validEquipment({ notes: '  Keep safe  ' })).notes,
    ).toBe('Keep safe');
    expect(
      parseCreateEquipment(validEquipment({ notes: '   ' })).notes,
    ).toBeNull();
    expect(parseUpdateEquipment({ notes: null })).toEqual({ notes: null });
    expectBadRequest(
      () => parseUpdateEquipment({ notes: 5 }),
      'notes must be a string or null.',
    );
  });

  it('trims optional update names and rejects an empty equipment update body', () => {
    expect(parseUpdateEquipment({ name: '  Keyboard  ' })).toEqual({
      name: 'Keyboard',
    });
    expectBadRequest(
      () => parseUpdateEquipment({}),
      'Provide at least one equipment field to update.',
    );
  });

  it('accepts category and priority in an equipment update', () => {
    expect(
      parseUpdateEquipment({ category: 'Finance', priority: 'Low' }),
    ).toEqual({
      category: 'Finance',
      priority: 'Low',
    });
  });
});
