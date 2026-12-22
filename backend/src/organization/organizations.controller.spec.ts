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
