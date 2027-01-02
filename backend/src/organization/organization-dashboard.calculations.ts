import {
  COST_DECIMAL_MULTIPLIER,
  WORKLOAD_OVERLOAD_THRESHOLD,
} from './organization.constants.js';
import type {
  EquipmentRecord,
  GapView,
  OrganizationDashboard,
  RolePriority,
  RoleRecord,
  RoleView,
  TeamMemberRecord,
  TeamMemberView,
} from './organization.types.js';
import type { SkillMatchSuggestion } from './gemini-skill-matching.service.js';

const rolePriorityRank: Record<RolePriority, number> = {
  Urgent: 0,
  Medium: 1,
  Low: 2,
};

function normalizeSkillName(value: string): string {
  return value.trim().toLowerCase();
}

export function findMissingRequiredSkills(
  requiredSkills: string[],
  memberSkills: string[],
): string[] {
  const available = new Set(memberSkills.map(normalizeSkillName));
  return requiredSkills.filter(
    (skill) => !available.has(normalizeSkillName(skill)),
  );
}

export function buildTeamMemberViews(
  members: TeamMemberRecord[],
  roles: RoleRecord[],
): TeamMemberView[] {
  const roleCounts = new Map<string, number>();
  for (const role of roles) {
    if (role.assignedMemberId !== null) {
      roleCounts.set(
        role.assignedMemberId,
        (roleCounts.get(role.assignedMemberId) ?? 0) + 1,
      );
    }
  }

  return members.map((member) => ({
    ...member,
    roleCount: roleCounts.get(member.id) ?? 0,
  }));
}

export function buildRoleViews(
  roles: RoleRecord[],
  semanticMatchesByRole: ReadonlyMap<string, SkillMatchSuggestion[]> =
    new Map(),
): RoleView[] {
  return roles.map((role) => {
    const deterministicMissingSkills = findMissingRequiredSkills(
      role.requiredSkills,
      role.assignedMemberSkills,
    );
    const availableMemberSkills = new Set(
      role.assignedMemberSkills.map(normalizeSkillName),
    );
    const matchedRequiredSkills = new Set(
      (semanticMatchesByRole.get(role.id) ?? [])
        .filter(
          (suggestion) =>
            availableMemberSkills.has(
              normalizeSkillName(suggestion.memberSkill),
            ) &&
            deterministicMissingSkills.some(
              (skill) =>
                normalizeSkillName(skill) ===
                normalizeSkillName(suggestion.requiredSkill),
            ),
        )
        .map((suggestion) => normalizeSkillName(suggestion.requiredSkill)),
    );
    const missingSkills = deterministicMissingSkills.filter(
      (skill) => !matchedRequiredSkills.has(normalizeSkillName(skill)),
    );
    const unassigned = role.assignedMemberId === null;
    const match = unassigned
      ? 'Gap'
      : missingSkills.length === 0
        ? 'Good match'
        : 'Partial match';
    const matchTone = unassigned
      ? role.priority === 'Urgent'
        ? 'danger'
        : role.priority === 'Medium'
          ? 'warning'
          : 'neutral'
      : missingSkills.length === 0
        ? 'good'
        : 'warning';

    return {
      id: role.id,
      title: role.title,
      priority: role.priority,
      assignedMemberId: role.assignedMemberId,
      assignedTo: role.assignedMemberName ?? 'Unassigned',
      requiredSkills: role.requiredSkills,
      missingSkills,
      match,
      matchTone,
    };
  });
}

export function calculateMissingEquipmentCost(
  equipmentItems: EquipmentRecord[],
): number {
  const missingEquipment = equipmentItems.filter(
    (item) => item.status === 'Missing',
  );
  return (
    Math.round(
      missingEquipment.reduce(
        (total, item) => total + item.unitCost * item.quantity,
        0,
      ) * COST_DECIMAL_MULTIPLIER,
    ) / COST_DECIMAL_MULTIPLIER
  );
}

export function buildDashboardGaps(
  roles: RoleView[],
  equipmentItems: EquipmentRecord[],
): GapView[] {
  const gaps: GapView[] = [];
  for (const role of roles) {
    if (role.assignedMemberId === null) {
      gaps.push({
        id: `role-${role.id}`,
        description: `No one is assigned to ${role.title}`,
        type: 'Role',
        priority: role.priority,
        estimatedCost: null,
      });
    } else if (role.missingSkills.length > 0) {
      gaps.push({
        id: `skill-${role.id}`,
        description: `${role.assignedTo} is missing ${role.missingSkills.join(', ')} for ${role.title}`,
        type: 'Skill mismatch',
        priority: role.priority,
        estimatedCost: null,
      });
    }
  }

  const missingEquipment = equipmentItems.filter(
    (item) => item.status === 'Missing',
  );
  for (const item of missingEquipment) {
    gaps.push({
      id: `equipment-${item.id}`,
      description: `Missing equipment: ${item.name}`,
      type: 'Equipment',
      priority: item.priority,
      estimatedCost: item.unitCost * item.quantity,
    });
  }

  gaps.sort(
    (first, second) =>
      rolePriorityRank[first.priority] - rolePriorityRank[second.priority] ||
      first.description.localeCompare(second.description),
  );
  return gaps;
}

export function buildDashboardSummary(
  members: TeamMemberView[],
  roles: RoleView[],
  gaps: GapView[],
  equipmentItems: EquipmentRecord[],
): OrganizationDashboard['summary'] {
  const missingEquipment = equipmentItems.filter(
    (item) => item.status === 'Missing',
  );
  const assignedRoles = roles.filter(
    (role) => role.assignedMemberId !== null,
  ).length;
  const skillMismatches = roles.filter(
    (role) => role.assignedMemberId !== null && role.missingSkills.length > 0,
  ).length;
  const gapsByPriority: Record<RolePriority, number> = {
    Urgent: 0,
    Medium: 0,
    Low: 0,
  };
  for (const gap of gaps) gapsByPriority[gap.priority] += 1;

  return {
    teamMembers: members.length,
    roles: roles.length,
    assignedRoles,
    unassignedRoles: roles.length - assignedRoles,
    missingEquipment: missingEquipment.length,
    missingEquipmentCost: calculateMissingEquipmentCost(equipmentItems),
    overloadedMembers: members.filter(
      (member) => member.workload > WORKLOAD_OVERLOAD_THRESHOLD,
    ).length,
    skillMismatches,
    gapsByPriority,
  };
}
