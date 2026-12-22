import type { Role, TeamMember } from "./organization-types";
import type { EquipmentItem } from "./organization-equipment-data";

export type OrganizationSummary = {
  id: number;
  name: string;
  currency: string;
};

export type OrganizationDashboard = {
  organization: OrganizationSummary;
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

export type CreateOrganizationInput = {
  name: string;
  currency: string;
};

const API_BASE_URL =
  process.env.NEXT_PUBLIC_ASARA_API_URL?.replace(/\/+$/, "") ??
  "http://localhost:3001";

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
  } catch {
    throw new Error(
      `Could not reach the ASARA backend at ${API_BASE_URL}. Start the backend and try again.`,
    );
  }

  const rawBody = await response.text();
  let payload: unknown = null;
  // The backend normally returns JSON, including NestJS message fields, but the
  // parser retains plain-text responses as a fallback.
  if (rawBody) {
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = rawBody;
    }
  }

  if (!response.ok) {
    const bodyMessage =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload
        ? payload.message
        : payload;
    const message = Array.isArray(bodyMessage)
      ? bodyMessage.filter((value): value is string => typeof value === "string").join(", ")
      : typeof bodyMessage === "string"
        ? bodyMessage
        : `The backend request failed (${response.status}).`;
    throw new Error(message);
  }

  if (!rawBody) return undefined as T;
  return payload as T;
}

function organizationPath(organizationId: number, suffix = ""): string {
  return `/organizations/${organizationId}${suffix}`;
}

export const organizationApi = {
  listOrganizations(): Promise<OrganizationSummary[]> {
    return request("/organizations");
  },

  getDashboard(organizationId: number): Promise<OrganizationDashboard> {
    return request(organizationPath(organizationId, "/dashboard"));
  },

  createOrganization(input: CreateOrganizationInput): Promise<OrganizationSummary> {
    return request("/organizations", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateOrganization(
    organizationId: number,
    input: Partial<CreateOrganizationInput>,
  ): Promise<OrganizationSummary> {
    return request(organizationPath(organizationId), {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  createTeamMember(
    organizationId: number,
    input: Omit<TeamMember, "id" | "roleCount">,
  ): Promise<void> {
    return request(organizationPath(organizationId, "/team-members"), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateTeamMember(
    organizationId: number,
    memberId: number,
    input: Partial<Omit<TeamMember, "id" | "roleCount">>,
  ): Promise<void> {
    return request(organizationPath(organizationId, `/team-members/${memberId}`), {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  deleteTeamMember(organizationId: number, memberId: number): Promise<void> {
    return request(organizationPath(organizationId, `/team-members/${memberId}`), {
      method: "DELETE",
    });
  },

  createRole(
    organizationId: number,
    input: Omit<Role, "id" | "assignedTo" | "missingSkills" | "match" | "matchTone">,
  ): Promise<void> {
    return request(organizationPath(organizationId, "/roles"), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateRole(
    organizationId: number,
    roleId: number,
    input: Partial<Omit<Role, "id" | "assignedTo" | "missingSkills" | "match" | "matchTone">>,
  ): Promise<void> {
    return request(organizationPath(organizationId, `/roles/${roleId}`), {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  deleteRole(organizationId: number, roleId: number): Promise<void> {
    return request(organizationPath(organizationId, `/roles/${roleId}`), {
      method: "DELETE",
    });
  },

  assignRole(
    organizationId: number,
    roleId: number,
    teamMemberId: number,
  ): Promise<void> {
    return request(
      organizationPath(organizationId, `/roles/${roleId}/assignment`),
      { method: "PUT", body: JSON.stringify({ teamMemberId }) },
    );
  },

  unassignRole(organizationId: number, roleId: number): Promise<void> {
    return request(
      organizationPath(organizationId, `/roles/${roleId}/assignment`),
      { method: "DELETE" },
    );
  },

  createEquipment(
    organizationId: number,
    input: Omit<EquipmentItem, "id">,
  ): Promise<void> {
    return request(organizationPath(organizationId, "/equipment"), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateEquipment(
    organizationId: number,
    itemId: number,
    input: Partial<Omit<EquipmentItem, "id">>,
  ): Promise<void> {
    return request(organizationPath(organizationId, `/equipment/${itemId}`), {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  deleteEquipment(organizationId: number, itemId: number): Promise<void> {
    return request(organizationPath(organizationId, `/equipment/${itemId}`), {
      method: "DELETE",
    });
  },
};
