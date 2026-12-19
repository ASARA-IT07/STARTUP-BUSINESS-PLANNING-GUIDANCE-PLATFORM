import type { CurrentUser } from "../auth/current-user.js";

// Who may read one version of a piece of private evidence (D2, BR-37).
// Curators and Reviewers never can. B6 must use this for every read.
export function canReadEvidence(
  user: CurrentUser,
  evidence: { ownsBusiness: boolean; versionSubmitted: boolean },
  reviewOn: boolean,
): boolean {
  if (user.roles.includes("OWNER") && evidence.ownsBusiness) return true;
  return (
    reviewOn &&
    evidence.versionSubmitted &&
    user.roles.includes("COMPLIANCE_REVIEWER")
  );
}
