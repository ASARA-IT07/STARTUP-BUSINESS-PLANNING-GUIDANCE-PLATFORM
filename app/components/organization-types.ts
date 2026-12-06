export type EmploymentType = "Full-time" | "Part-time" | "Contract";

export type TeamMember = {
  id: number;
  name: string;
  contact: string;
  skills: string[];
  weeklyCapacity: number;
  employmentType: EmploymentType;
  workload: number;
  roleCount: number;
};

export type Role = {
  id: number;
  title: string;
  requiredSkills: string[];
  assignedMemberId: number | null;
  assignedTo: string;
  priority: "Urgent" | "Medium" | "Low";
  match: "Good match" | "Partial match" | "Gap";
  matchTone: "good" | "warning" | "danger" | "neutral";
  missingSkills: string[];
};
