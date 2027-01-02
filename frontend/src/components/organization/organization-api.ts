import { backendRequest } from "@/lib/backend-api";
import type { EquipmentItem } from "./organization-equipment-data";
import type { Role, TeamMember } from "./organization-types";
import type { BusinessSummary } from "@/legal/types/business";

export type OwnedBusiness = Pick<BusinessSummary, "businessId" | "name">;

export type BusinessRecord = {
  id: string;
  name: string;
  currency: string;
};

export type SkillMatchSuggestion = {
  memberSkill: string;
  requiredSkill: string;
  explanation: string;
};

export type SkillMatchResponse = {
  suggestions: SkillMatchSuggestion[];
  message: string;
};

export type OrganizationDashboard = {
  business: BusinessRecord;
  members: TeamMember[];
  roles: Role[];
  equipmentItems: EquipmentItem[];
  gaps: {
    id: string;
    description: string;
    type: "Role" | "Equipment" | "Skill mismatch";
    priority: Role["priority"];
    estimatedCost: number | null;
  }[];
  summary: {
    teamMembers: number;
    roles: number;
    assignedRoles: number;
    unassignedRoles: number;
    missingEquipment: number;
    missingEquipmentCost: number;
    overloadedMembers: number;
    skillMismatches: number;
    gapsByPriority: Record<Role["priority"], number>;
  };
};

const businessPath = (businessId: string, suffix = "") =>
  `/businesses/${encodeURIComponent(businessId)}/organization${suffix}`;

export const organizationApi = {
  listBusinesses(): Promise<OwnedBusiness[]> {
    return backendRequest("/legal/businesses");
  },

  getDashboard(businessId: string): Promise<OrganizationDashboard> {
    return backendRequest(businessPath(businessId, "/dashboard"));
  },

  createTeamMember(
    businessId: string,
    input: Omit<TeamMember, "id" | "roleCount">,
  ): Promise<void> {
    return backendRequest(businessPath(businessId, "/team-members"), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateTeamMember(
    businessId: string,
    memberId: string,
    input: Partial<Omit<TeamMember, "id" | "roleCount">>,
  ): Promise<void> {
    return backendRequest(
      businessPath(businessId, `/team-members/${encodeURIComponent(memberId)}`),
      { method: "PATCH", body: JSON.stringify(input) },
    );
  },

  deleteTeamMember(businessId: string, memberId: string): Promise<void> {
    return backendRequest(
      businessPath(businessId, `/team-members/${encodeURIComponent(memberId)}`),
      { method: "DELETE" },
    );
  },

  createRole(
    businessId: string,
    input: Omit<Role, "id" | "assignedTo" | "missingSkills" | "match" | "matchTone">,
  ): Promise<void> {
    return backendRequest(businessPath(businessId, "/roles"), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateRole(
    businessId: string,
    roleId: string,
    input: Partial<Omit<Role, "id" | "assignedTo" | "missingSkills" | "match" | "matchTone">>,
  ): Promise<void> {
    return backendRequest(
      businessPath(businessId, `/roles/${encodeURIComponent(roleId)}`),
      { method: "PATCH", body: JSON.stringify(input) },
    );
  },

  deleteRole(businessId: string, roleId: string): Promise<void> {
    return backendRequest(
      businessPath(businessId, `/roles/${encodeURIComponent(roleId)}`),
      { method: "DELETE" },
    );
  },

  assignRole(
    businessId: string,
    roleId: string,
    teamMemberId: string,
  ): Promise<void> {
    return backendRequest(
      businessPath(
        businessId,
        `/roles/${encodeURIComponent(roleId)}/assignment`,
      ),
      { method: "PUT", body: JSON.stringify({ teamMemberId }) },
    );
  },

  matchRoleSkills(
    businessId: string,
    roleId: string,
    teamMemberId: string,
    signal?: AbortSignal,
  ): Promise<SkillMatchResponse> {
    return backendRequest(
      businessPath(
        businessId,
        `/roles/${encodeURIComponent(roleId)}/skill-match`,
      ),
      {
        method: "POST",
        body: JSON.stringify({ teamMemberId }),
        signal,
      },
    );
  },

  unassignRole(businessId: string, roleId: string): Promise<void> {
    return backendRequest(
      businessPath(
        businessId,
        `/roles/${encodeURIComponent(roleId)}/assignment`,
      ),
      { method: "DELETE" },
    );
  },

  createEquipment(
    businessId: string,
    input: Omit<EquipmentItem, "id">,
  ): Promise<void> {
    return backendRequest(businessPath(businessId, "/equipment"), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateEquipment(
    businessId: string,
    itemId: string,
    input: Partial<Omit<EquipmentItem, "id">>,
  ): Promise<void> {
    return backendRequest(
      businessPath(businessId, `/equipment/${encodeURIComponent(itemId)}`),
      { method: "PATCH", body: JSON.stringify(input) },
    );
  },

  deleteEquipment(businessId: string, itemId: string): Promise<void> {
    return backendRequest(
      businessPath(businessId, `/equipment/${encodeURIComponent(itemId)}`),
      { method: "DELETE" },
    );
  },
};
