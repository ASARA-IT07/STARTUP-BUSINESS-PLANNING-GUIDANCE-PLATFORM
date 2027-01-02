import { ForbiddenException } from '@nestjs/common';
import type { BusinessContext } from '../legal/business/business-context.js';
import type { User } from '../users/users.repository.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrganizationService } from './organization.service.js';
import { OrganizationsController } from './organizations.controller.js';

const businessId = '11111111-1111-4111-8111-111111111111';

describe('OrganizationsController business ownership', () => {
  const findOwned = vi.fn();
  const getDashboard = vi.fn();
  const compareTeamMemberToRoleSkills = vi.fn();
  let controller: OrganizationsController;
  const user = { id: '22222222-2222-4222-8222-222222222222' } as User;
  const roleId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const teamMemberId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  beforeEach(() => {
    findOwned.mockReset();
    getDashboard.mockReset();
    compareTeamMemberToRoleSkills.mockReset();
    controller = new OrganizationsController(
      {
        getDashboard,
        compareTeamMemberToRoleSkills,
      } as unknown as OrganizationService,
      { findOwned } as unknown as BusinessContext,
    );
  });

  it("rejects access to another user's business before reading its module data", async () => {
    findOwned.mockResolvedValue(null);

    await expect(controller.getDashboard(user, businessId)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(findOwned).toHaveBeenCalledWith(user.id, businessId);
    expect(getDashboard).not.toHaveBeenCalled();
  });

  it('loads data only after ownership has been confirmed', async () => {
    const dashboard = { business: { id: businessId }, members: [] };
    findOwned.mockResolvedValue({ id: businessId });
    getDashboard.mockResolvedValue(dashboard);

    await expect(controller.getDashboard(user, businessId)).resolves.toBe(
      dashboard,
    );
    expect(getDashboard).toHaveBeenCalledWith(businessId);
  });

  it('checks business ownership before matching role and member skills', async () => {
    findOwned.mockResolvedValue({ id: businessId });
    compareTeamMemberToRoleSkills.mockResolvedValue([]);

    await expect(
      controller.compareTeamMemberToRoleSkills(
        user,
        businessId,
        roleId,
        { teamMemberId },
      ),
    ).resolves.toMatchObject({ suggestions: [] });
    expect(findOwned).toHaveBeenCalledWith(user.id, businessId);
    expect(compareTeamMemberToRoleSkills).toHaveBeenCalledWith(
      businessId,
      roleId,
      teamMemberId,
    );

    findOwned.mockResolvedValue(null);
    await expect(
      controller.compareTeamMemberToRoleSkills(
        user,
        businessId,
        roleId,
        { teamMemberId },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(compareTeamMemberToRoleSkills).toHaveBeenCalledTimes(1);
  });
});
