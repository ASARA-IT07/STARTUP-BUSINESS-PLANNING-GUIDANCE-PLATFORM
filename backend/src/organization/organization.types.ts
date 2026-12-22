export type EmploymentType = 'Full-time' | 'Part-time' | 'Contract';
export type RolePriority = 'Urgent' | 'Medium' | 'Low';
export type EquipmentCategory =
  'Sales' | 'Operations' | 'Marketing' | 'Finance';
export type EquipmentStatus = 'Missing' | 'Owned';
export type Match = 'Good match' | 'Partial match' | 'Gap';
export type MatchTone = 'good' | 'warning' | 'danger' | 'neutral';

export interface OrganizationRecord {
  id: number;
  name: string;
  currency: string;
}

export interface TeamMemberRecord {
  id: number;
  organizationId: number;
  name: string;
  contact: string;
  weeklyCapacity: number;
  workload: number;
  employmentType: EmploymentType;
  skills: string[];
}

export interface RoleRecord {
  id: number;
  organizationId: number;
  title: string;
  priority: RolePriority;
  assignedMemberId: number | null;
  assignedMemberName: string | null;
  assignedMemberSkills: string[];
  requiredSkills: string[];
}

export interface EquipmentRecord {
  id: number;
  organizationId: number;
  name: string;
  category: EquipmentCategory;
  priority: RolePriority;
  status: EquipmentStatus;
  quantity: number;
  unitCost: number;
  notes: string;
}

export interface OrganizationWorkspace {
  organization: OrganizationRecord;
  members: TeamMemberRecord[];
  roles: RoleRecord[];
  equipmentItems: EquipmentRecord[];
}

export interface TeamMemberView extends TeamMemberRecord {
  roleCount: number;
}

export interface RoleView {
  id: number;
  title: string;
  priority: RolePriority;
  assignedMemberId: number | null;
  assignedTo: string;
  requiredSkills: string[];
  missingSkills: string[];
  match: Match;
  matchTone: MatchTone;
}

export interface GapView {
  id: string;
  description: string;
  type: 'Role' | 'Equipment' | 'Skill mismatch';
  priority: RolePriority;
  estimatedCost: number | null;
}

export interface OrganizationDashboard {
  organization: OrganizationRecord;
  members: TeamMemberView[];
  roles: RoleView[];
  equipmentItems: EquipmentRecord[];
  gaps: GapView[];
  summary: {
    teamMembers: number;
    roles: number;
    assignedRoles: number;
    unassignedRoles: number;
    missingEquipment: number;
    missingEquipmentCost: number;
    overloadedMembers: number;
    skillMismatches: number;
    gapsByPriority: Record<RolePriority, number>;
  };
}
