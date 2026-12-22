import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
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
} from './organization.dto.js';
import { DevelopmentOnlyGuard } from './development-only.guard.js';
import { OrganizationService } from './organization.service.js';

/**
 * Development-only HTTP adapter for organization, team, role, equipment,
 * and semantic skill-matching operations.
 */
@Controller('organizations')
@UseGuards(DevelopmentOnlyGuard)
export class OrganizationsController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Get()
  listOrganizations() {
    return this.organizationService.listOrganizations();
  }

  @Post()
  createOrganization(@Body() body: unknown) {
    return this.organizationService.createOrganization(
      parseCreateOrganization(body),
    );
  }

  @Get(':organizationId')
  getOrganization(
    @Param('organizationId', ParseIntPipe) organizationId: number,
  ) {
    return this.organizationService.getOrganization(organizationId);
  }

  @Patch(':organizationId')
  updateOrganization(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Body() body: unknown,
  ) {
    return this.organizationService.updateOrganization(
      organizationId,
      parseUpdateOrganization(body),
    );
  }

  @Get(':organizationId/dashboard')
  getDashboard(@Param('organizationId', ParseIntPipe) organizationId: number) {
    return this.organizationService.getDashboard(organizationId);
  }

  @Get(':organizationId/team-members')
  getTeamMembers(
    @Param('organizationId', ParseIntPipe) organizationId: number,
  ) {
    return this.organizationService
      .getDashboard(organizationId)
      .then((dashboard) => dashboard.members);
  }

  @Post(':organizationId/team-members')
  async createTeamMember(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Body() body: unknown,
  ) {
    await this.organizationService.createTeamMember(
      organizationId,
      parseCreateTeamMember(body),
    );
    return { success: true };
  }

  @Patch(':organizationId/team-members/:memberId')
  async updateTeamMember(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Param('memberId', ParseIntPipe) memberId: number,
    @Body() body: unknown,
  ) {
    await this.organizationService.updateTeamMember(
      organizationId,
      memberId,
      parseUpdateTeamMember(body),
    );
    return { success: true };
  }

  @Delete(':organizationId/team-members/:memberId')
  async deleteTeamMember(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Param('memberId', ParseIntPipe) memberId: number,
  ) {
    await this.organizationService.deleteTeamMember(organizationId, memberId);
    return { success: true };
  }

  @Get(':organizationId/roles')
  getRoles(@Param('organizationId', ParseIntPipe) organizationId: number) {
    return this.organizationService
      .getDashboard(organizationId)
      .then((dashboard) => dashboard.roles);
  }

  @Post(':organizationId/roles/:roleId/skill-match')
  async compareTeamMemberToRoleSkills(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Param('roleId', ParseIntPipe) roleId: number,
    @Body() body: unknown,
  ) {
    const { teamMemberId } = parseSkillMatchRequest(body);
    const suggestions =
      await this.organizationService.compareTeamMemberToRoleSkills(
        organizationId,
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
  }

  @Post(':organizationId/roles')
  async createRole(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Body() body: unknown,
  ) {
    await this.organizationService.createRole(
      organizationId,
      parseCreateRole(body),
    );
    return { success: true };
  }

  @Patch(':organizationId/roles/:roleId')
  async updateRole(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Param('roleId', ParseIntPipe) roleId: number,
    @Body() body: unknown,
  ) {
    await this.organizationService.updateRole(
      organizationId,
      roleId,
      parseUpdateRole(body),
    );
    return { success: true };
  }

  @Delete(':organizationId/roles/:roleId')
  async deleteRole(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Param('roleId', ParseIntPipe) roleId: number,
  ) {
    await this.organizationService.deleteRole(organizationId, roleId);
    return { success: true };
  }

  @Put(':organizationId/roles/:roleId/assignment')
  async assignRole(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Param('roleId', ParseIntPipe) roleId: number,
    @Body() body: unknown,
  ) {
    const { teamMemberId } = parseAssignRole(body);
    await this.organizationService.assignRole(
      organizationId,
      roleId,
      teamMemberId,
    );
    return { success: true };
  }

  @Delete(':organizationId/roles/:roleId/assignment')
  async unassignRole(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Param('roleId', ParseIntPipe) roleId: number,
  ) {
    await this.organizationService.unassignRole(organizationId, roleId);
    return { success: true };
  }

  @Get(':organizationId/equipment')
  getEquipment(@Param('organizationId', ParseIntPipe) organizationId: number) {
    return this.organizationService
      .getDashboard(organizationId)
      .then((dashboard) => dashboard.equipmentItems);
  }

  @Post(':organizationId/equipment')
  async createEquipment(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Body() body: unknown,
  ) {
    await this.organizationService.createEquipment(
      organizationId,
      parseCreateEquipment(body),
    );
    return { success: true };
  }

  @Patch(':organizationId/equipment/:itemId')
  async updateEquipment(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() body: unknown,
  ) {
    await this.organizationService.updateEquipment(
      organizationId,
      itemId,
      parseUpdateEquipment(body),
    );
    return { success: true };
  }

  @Delete(':organizationId/equipment/:itemId')
  async deleteEquipment(
    @Param('organizationId', ParseIntPipe) organizationId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    await this.organizationService.deleteEquipment(organizationId, itemId);
    return { success: true };
  }
}
