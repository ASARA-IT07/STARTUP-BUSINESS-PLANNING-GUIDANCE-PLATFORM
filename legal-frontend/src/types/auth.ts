// The roles of the SRS 2.3 that Legal knows. A visitor without an account (the
// guest) has no role at all.
export const ROLES = ["OWNER", "CURATOR", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const isRole = (value: string): value is Role =>
  (ROLES as readonly string[]).includes(value);

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Business owner",
  CURATOR: "Content curator",
  ADMIN: "System Administrator",
};
