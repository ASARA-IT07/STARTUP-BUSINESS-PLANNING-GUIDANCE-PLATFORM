import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import type { User } from '../users/users.repository.js';
import { BusinessContext } from '../legal/business/business-context.js';
import {
  parseAssignRole,
  parseCreateEquipment,
  parseCreateRole,
  parseCreateTeamMember,
  parseSkillMatchRequest,
  parseUpdateEquipment,
  parseUpdateRole,
  parseUpdateTeamMember,
} from './organization.dto.js';
import { OrganizationService } from './organization.service.js';

@Controller('businesses/:businessId/organization')
export class OrganizationsController {
  constructor(
    private readonly organizationService: OrganizationService,
    private readonly businesses: BusinessContext,
  ) {}

  private async forOwnedBusiness<T>(
    user: User,
    businessId: string,
    action: () => Promise<T>,
  ): Promise<T> {
    if (!(await this.businesses.findOwned(user.id, businessId))) {
      throw new ForbiddenException('This business is not yours.');
    }
    return action();
  }

  @Get('dashboard')
  getDashboard(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
  ) {
    return this.forOwnedBusiness(user, businessId, () =>
      this.organizationService.getDashboard(businessId),
    );
  }

  @Get('team-members')
  getTeamMembers(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
  ) {
    return this.forOwnedBusiness(user, businessId, async () =>
      (await this.organizationService.getDashboard(businessId)).members,
    );
  }

  @Post('team-members')
  async createTeamMember(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Body() body: unknown,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.createTeamMember(
        businessId,
        parseCreateTeamMember(body),
      );
      return { success: true };
    });
  }

  @Patch('team-members/:memberId')
  async updateTeamMember(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() body: unknown,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.updateTeamMember(
        businessId,
        memberId,
        parseUpdateTeamMember(body),
      );
      return { success: true };
    });
  }

  @Delete('team-members/:memberId')
  async deleteTeamMember(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.deleteTeamMember(businessId, memberId);
      return { success: true };
    });
  }

  @Get('roles')
  getRoles(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
  ) {
    return this.forOwnedBusiness(user, businessId, async () =>
      (await this.organizationService.getDashboard(businessId)).roles,
    );
  }

  @Post('roles/:roleId/skill-match')
  async compareTeamMemberToRoleSkills(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() body: unknown,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      const { teamMemberId } = parseSkillMatchRequest(body);
      const suggestions =
        await this.organizationService.compareTeamMemberToRoleSkills(
          businessId,
          roleId,
          teamMemberId,
        );
      return {
        suggestions,
        message:
          suggestions.length === 0
            ? 'No semantically related skill pairs were found.'
            : 'Related skill suggestions found.',
      };
    });
  }

  @Post('roles')
  async createRole(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Body() body: unknown,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.createRole(
        businessId,
        parseCreateRole(body),
      );
      return { success: true };
    });
  }

  @Patch('roles/:roleId')
  async updateRole(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() body: unknown,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.updateRole(
        businessId,
        roleId,
        parseUpdateRole(body),
      );
      return { success: true };
    });
  }

  @Delete('roles/:roleId')
  async deleteRole(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.deleteRole(businessId, roleId);
      return { success: true };
    });
  }

  @Put('roles/:roleId/assignment')
  async assignRole(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() body: unknown,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      const { teamMemberId } = parseAssignRole(body);
      await this.organizationService.assignRole(
        businessId,
        roleId,
        teamMemberId,
      );
      return { success: true };
    });
  }

  @Delete('roles/:roleId/assignment')
  async unassignRole(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.unassignRole(businessId, roleId);
      return { success: true };
    });
  }

  @Get('equipment')
  getEquipment(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
  ) {
    return this.forOwnedBusiness(user, businessId, async () =>
      (await this.organizationService.getDashboard(businessId)).equipmentItems,
    );
  }

  @Post('equipment')
  async createEquipment(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Body() body: unknown,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.createEquipment(
        businessId,
        parseCreateEquipment(body),
      );
      return { success: true };
    });
  }

  @Patch('equipment/:itemId')
  async updateEquipment(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() body: unknown,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.updateEquipment(
        businessId,
        itemId,
        parseUpdateEquipment(body),
      );
      return { success: true };
    });
  }

  @Delete('equipment/:itemId')
  async deleteEquipment(
    @CurrentUser() user: User,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.forOwnedBusiness(user, businessId, async () => {
      await this.organizationService.deleteEquipment(businessId, itemId);
      return { success: true };
    });
  }
}
