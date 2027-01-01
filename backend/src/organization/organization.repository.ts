import type {
  CreateEquipmentInput,
  CreateRoleInput,
  CreateTeamMemberInput,
  UpdateEquipmentInput,
  UpdateRoleInput,
  UpdateTeamMemberInput,
} from './organization.dto.js';
import type {
  OrganizationWorkspace,
} from './organization.types.js';

export const ORGANIZATION_REPOSITORY = Symbol('ORGANIZATION_REPOSITORY');

export interface OrganizationRepository {
  getWorkspace(businessId: string): Promise<OrganizationWorkspace | null>;
  hasTeamMember(businessId: string, memberId: string): Promise<boolean>;
  createTeamMember(
    businessId: string,
    input: CreateTeamMemberInput,
  ): Promise<void>;
  updateTeamMember(
    businessId: string,
    memberId: string,
    input: UpdateTeamMemberInput,
  ): Promise<boolean>;
  deleteTeamMember(businessId: string, memberId: string): Promise<boolean>;
  createRole(businessId: string, input: CreateRoleInput): Promise<void>;
  updateRole(
    businessId: string,
    roleId: string,
    input: UpdateRoleInput,
  ): Promise<boolean>;
  deleteRole(businessId: string, roleId: string): Promise<boolean>;
  createEquipment(
    businessId: string,
    input: CreateEquipmentInput,
  ): Promise<void>;
  updateEquipment(
    businessId: string,
    itemId: string,
    input: UpdateEquipmentInput,
  ): Promise<boolean>;
  deleteEquipment(businessId: string, itemId: string): Promise<boolean>;
}
