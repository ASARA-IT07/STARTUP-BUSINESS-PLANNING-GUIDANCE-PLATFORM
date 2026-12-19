export const ROLES = [
  "OWNER",
  "CURATOR",
  "REVIEWER",
  "COMPLIANCE_REVIEWER",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Business owner",
  CURATOR: "Content curator",
  REVIEWER: "Reviewer (Admin)",
  COMPLIANCE_REVIEWER: "Compliance reviewer",
};
