import type {
  CreateEquipmentInput,
  CreateOrganizationInput,
  CreateRoleInput,
  CreateTeamMemberInput,
  UpdateEquipmentInput,
  UpdateOrganizationInput,
  UpdateRoleInput,
  UpdateTeamMemberInput,
} from './organization.dto';
import type {
  OrganizationRecord,
  OrganizationWorkspace,
} from './organization.types';

export const ORGANIZATION_REPOSITORY = Symbol('ORGANIZATION_REPOSITORY');

export interface OrganizationRepository {
  listOrganizations(): Promise<OrganizationRecord[]>;
  getOrganization(organizationId: number): Promise<OrganizationRecord | null>;
  createOrganization(
    input: CreateOrganizationInput,
  ): Promise<OrganizationRecord>;
  updateOrganization(
    organizationId: number,
    input: UpdateOrganizationInput,
  ): Promise<OrganizationRecord | null>;
  getWorkspace(organizationId: number): Promise<OrganizationWorkspace | null>;
  hasTeamMember(organizationId: number, memberId: number): Promise<boolean>;
  createTeamMember(
    organizationId: number,
    input: CreateTeamMemberInput,
  ): Promise<void>;
  updateTeamMember(
    organizationId: number,
    memberId: number,
    input: UpdateTeamMemberInput,
  ): Promise<boolean>;
  deleteTeamMember(organizationId: number, memberId: number): Promise<boolean>;
  createRole(organizationId: number, input: CreateRoleInput): Promise<void>;
  updateRole(
    organizationId: number,
    roleId: number,
    input: UpdateRoleInput,
  ): Promise<boolean>;
  deleteRole(organizationId: number, roleId: number): Promise<boolean>;
  createEquipment(
    organizationId: number,
    input: CreateEquipmentInput,
  ): Promise<void>;
  updateEquipment(
    organizationId: number,
    itemId: number,
    input: UpdateEquipmentInput,
  ): Promise<boolean>;
  deleteEquipment(organizationId: number, itemId: number): Promise<boolean>;
}
