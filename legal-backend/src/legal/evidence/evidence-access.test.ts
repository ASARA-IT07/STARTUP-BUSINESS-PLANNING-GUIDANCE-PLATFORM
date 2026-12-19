import { describe, expect, it } from "vitest";
import type { Role } from "../auth/current-user.js";
import { canReadEvidence } from "./evidence-access.js";

const user = (...roles: Role[]) => ({ userId: "u", roles });
const submitted = { ownsBusiness: false, versionSubmitted: true };
const draft = { ownsBusiness: false, versionSubmitted: false };

describe("who may read evidence", () => {
  it("lets the owner read their own, draft or submitted", () => {
    const own = { ownsBusiness: true, versionSubmitted: false };
    expect(canReadEvidence(user("OWNER"), own, false)).toBe(true);
  });

  it("refuses an owner of another business", () => {
    expect(canReadEvidence(user("OWNER"), submitted, true)).toBe(false);
  });

  it("never lets a Curator or Reviewer read it", () => {
    for (const role of ["CURATOR", "REVIEWER"] as const) {
      expect(canReadEvidence(user(role), submitted, true)).toBe(false);
    }
  });

  it("lets a Compliance Reviewer read only submitted evidence", () => {
    const reviewer = user("COMPLIANCE_REVIEWER");
    expect(canReadEvidence(reviewer, submitted, true)).toBe(true);
    expect(canReadEvidence(reviewer, draft, true)).toBe(false);
  });

  it("refuses the Compliance Reviewer while evidence review is off", () => {
    const reviewer = user("COMPLIANCE_REVIEWER");
    expect(canReadEvidence(reviewer, submitted, false)).toBe(false);
  });
});
