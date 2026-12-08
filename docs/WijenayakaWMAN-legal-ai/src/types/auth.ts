export type UserRole =
  | "BUSINESS_OWNER"
  | "CONTENT_CURATOR"
  | "ADMINISTRATOR";

export type PreviewUser = {
  id: string;
  role: UserRole;
  displayName: string;
  email: string;
};

export const previewOwner: PreviewUser = {
  id: "owner-preview",
  role: "BUSINESS_OWNER",
  displayName: "Business Owner",
  email: "owner@example.test",
};

export const previewCurator: PreviewUser = {
  id: "curator-preview",
  role: "CONTENT_CURATOR",
  displayName: "Content Curator",
  email: "curator@example.test",
};

export const previewAdministrator: PreviewUser = {
  id: "administrator-preview",
  role: "ADMINISTRATOR",
  displayName: "Administrator",
  email: "administrator@example.test",
};

export const previewUsers: PreviewUser[] = [
  previewOwner,
  previewCurator,
  previewAdministrator,
];

export function getPreviewUser(role: UserRole): PreviewUser {
  const user = previewUsers.find((candidate) => candidate.role === role);
  if (!user) {
    throw new Error(`No preview user is configured for role "${role}".`);
  }
  return user;
}
