import {
  EMPLOYMENT_TYPES,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  ROLE_PRIORITIES,
} from "./organization-constants";

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type RolePriority = (typeof ROLE_PRIORITIES)[number];
export type EquipmentCategory = (typeof EQUIPMENT_CATEGORIES)[number];
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export type TeamMember = {
  id: string;
  name: string;
  contact: string;
  skills: string[];
  weeklyCapacity: number;
  employmentType: EmploymentType;
  workload: number;
  roleCount: number;
};

export type Role = {
  id: string;
  title: string;
  requiredSkills: string[];
  assignedMemberId: string | null;
  assignedTo: string;
  priority: RolePriority;
  match: "Good match" | "Partial match" | "Gap";
  matchTone: "good" | "warning" | "danger" | "neutral";
  missingSkills: string[];
};
