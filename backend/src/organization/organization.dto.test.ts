import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  parseAssignRole,
  parseCreateEquipment,
  parseCreateRole,
  parseCreateTeamMember,
  parseSkillMatchRequest,
} from './organization.dto.js';

const memberId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('organization request validation', () => {
  it('normalizes member fields and deduplicates skills', () => {
    expect(
      parseCreateTeamMember({
        name: '  Asha Perera ',
        contact: ' asha@example.test ',
        employmentType: 'Full-time',
        skills: [' Stock control ', 'STOCK CONTROL'],
      }),
    ).toEqual({
      name: 'Asha Perera',
      contact: 'asha@example.test',
      weeklyCapacity: 40,
      workload: 0,
      employmentType: 'Full-time',
      skills: ['Stock control'],
    });
  });

  it('requires UUIDs for member assignments and skill matching', () => {
    expect(parseCreateRole({ title: 'Cashier', assignedMemberId: memberId }))
      .toMatchObject({ assignedMemberId: memberId });
    expect(parseAssignRole({ teamMemberId: memberId })).toEqual({
      teamMemberId: memberId,
    });
    expect(parseSkillMatchRequest({ teamMemberId: memberId })).toEqual({
      teamMemberId: memberId,
    });
    expect(() => parseAssignRole({ teamMemberId: '7' })).toThrow(
      BadRequestException,
    );
  });

  it('rejects invalid member and role inputs before persistence', () => {
    expect(() =>
      parseCreateTeamMember({
        name: 'Asha',
        contact: 'asha@example.test',
        employmentType: 'Temporary',
      }),
    ).toThrow('employmentType must be one of: Full-time, Part-time, Contract.');
    expect(() =>
      parseCreateRole({ title: 'Cashier', priority: 'High' }),
    ).toThrow('priority must be one of: Urgent, Medium, Low.');
  });

  it('applies equipment defaults and validates cost precision', () => {
    expect(
      parseCreateEquipment({
        name: ' POS tablet ',
        category: 'Sales',
        priority: 'Urgent',
        status: 'Missing',
      }),
    ).toMatchObject({
      name: 'POS tablet',
      quantity: 1,
      unitCost: 0,
      notes: null,
    });
    expect(() =>
      parseCreateEquipment({
        name: 'Tablet',
        category: 'Sales',
        priority: 'Low',
        status: 'Missing',
        unitCost: 10.001,
      }),
    ).toThrow(BadRequestException);
  });
});
