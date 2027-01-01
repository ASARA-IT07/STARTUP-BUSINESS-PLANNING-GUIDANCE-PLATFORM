import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../database/prisma.service.js';
import { PrismaOrganizationRepository } from './prisma-organization.repository.js';

const businessId = '11111111-1111-4111-8111-111111111111';
const memberId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('PrismaOrganizationRepository business scoping', () => {
  const businessFindUnique = vi.fn();
  const memberFindMany = vi.fn();
  const roleFindMany = vi.fn();
  const equipmentFindMany = vi.fn();
  const memberFindFirst = vi.fn();
  const memberUpdateMany = vi.fn();
  const transaction = vi.fn();
  let repository: PrismaOrganizationRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    const prisma = {
      business: { findUnique: businessFindUnique },
      organizationTeamMember: {
        findMany: memberFindMany,
        findFirst: memberFindFirst,
        updateMany: memberUpdateMany,
      },
      organizationRole: { findMany: roleFindMany },
      organizationEquipmentItem: { findMany: equipmentFindMany },
      $transaction: transaction,
    } as unknown as PrismaService;
    repository = new PrismaOrganizationRepository(prisma);
  });

  it('scopes each workspace collection to the requested business UUID', async () => {
    businessFindUnique.mockResolvedValue({
      id: businessId,
      name: 'Willow & Co.',
    });
    memberFindMany.mockResolvedValue([]);
    roleFindMany.mockResolvedValue([]);
    equipmentFindMany.mockResolvedValue([]);

    await repository.getWorkspace(businessId);

    expect(businessFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: businessId } }),
    );
    expect(memberFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { businessId } }),
    );
    expect(roleFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { businessId } }),
    );
    expect(equipmentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { businessId } }),
    );
  });

  it('scopes member updates by both UUID and business', async () => {
    memberFindFirst.mockResolvedValue({ id: memberId });
    transaction.mockImplementation((callback) =>
      callback({
        organizationTeamMember: {
          findFirst: memberFindFirst,
          updateMany: memberUpdateMany,
        },
      }),
    );

    await expect(
      repository.updateTeamMember(businessId, memberId, { workload: 75 }),
    ).resolves.toBe(true);
    expect(memberFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: memberId, businessId } }),
    );
    expect(memberUpdateMany).toHaveBeenCalledWith({
      where: { id: memberId, businessId },
      data: { workload: 75 },
    });
  });
});
