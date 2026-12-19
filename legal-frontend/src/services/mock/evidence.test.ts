import { describe, expect, it } from "vitest";
import { canDelete, fileError } from "@/features/evidence/rules";
import { NotFoundError } from "@/services/errors";
import { createMockServices } from "@/services/mock";
import { EVIDENCE_MAX_BYTES, type EvidenceDetails } from "@/types/evidence";

const TODAY = new Date("2030-06-15T00:00:00Z");
const [A, B] = ["demo-biz-a", "demo-biz-b"];
const fresh = (review: boolean) =>
  createMockServices(
    () => TODAY,
    () => review,
  );
const pdf = (name = "proof.pdf") =>
  new File(["demo"], name, { type: "application/pdf" });
const details: EvidenceDetails = {
  ruleId: "ev-premises",
  title: "Proof",
  description: "",
  category: "Certificate",
  referenceNo: "",
  issueDate: "2030-01-01",
  expiryDate: null,
};
const upload = (services: ReturnType<typeof fresh>) =>
  services.evidence.createEvidence(A, "req-premises", details, pdf());

describe("evidence rules", () => {
  it.each([true, false])(
    "1: uploading and saving never complete (review %s)",
    async (review) => {
      const services = fresh(review);
      const created = await upload(services);
      await services.evidence.updateEvidence(A, created.id, details);
      const { item } = await services.requirements.getChecklistEntry(
        A,
        "req-premises",
      );
      expect(item.status).toBe("Evidence required");
    },
  );

  it("2: another business cannot see or change it", async () => {
    const { evidence } = fresh(true);
    for (const call of [
      () => evidence.getEvidence(B, "evd-a2"),
      () => evidence.updateEvidence(B, "evd-a2", details),
      () => evidence.replaceFile(B, "evd-a2", pdf()),
      () => evidence.deleteEvidence(B, "evd-a2"),
      () => evidence.submitEvidence(B, "evd-a2"),
      () => evidence.getFile(B, "evd-a2", "evd-a2-v1"),
    ]) {
      await expect(call()).rejects.toThrow(NotFoundError);
    }
  });

  it("3: accepts only the four file types up to 10 MB", async () => {
    for (const name of ["a.pdf", "a.JPG", "a.jpeg", "a.png", "a.docx"])
      expect(fileError({ name, size: 1 })).toBeNull();
    for (const name of ["a.exe", "a.pdf.exe", "pdf", "a.doc"])
      expect(fileError({ name, size: 1 })).toBeTruthy();
    expect(fileError({ name: "a.pdf", size: 0 })).toBeTruthy();
    expect(fileError({ name: "a.pdf", size: EVIDENCE_MAX_BYTES })).toBeNull();
    expect(
      fileError({ name: "a.pdf", size: EVIDENCE_MAX_BYTES + 1 }),
    ).toBeTruthy();
    await expect(
      fresh(false).evidence.replaceFile(A, "evd-a2", pdf("a.exe")),
    ).rejects.toThrow("PDF");
  });

  it("4: needs a title, and expiry cannot precede issue", async () => {
    const { evidence } = fresh(false);
    await expect(
      evidence.updateEvidence(A, "evd-a2", { ...details, title: "  " }),
    ).rejects.toThrow("title");
    await expect(
      evidence.updateEvidence(A, "evd-a2", {
        ...details,
        expiryDate: "2029-12-31",
      }),
    ).rejects.toThrow("before");
  });

  it("5: review off means no submit, and the owner confirms", async () => {
    const services = fresh(false);
    await expect(services.evidence.submitEvidence(A, "evd-a2")).rejects.toThrow(
      "not switched on",
    );
    const done = await services.requirements.confirmRequirement(
      A,
      "req-premises",
    );
    expect(done.item.status).toBe("Completed");
    const rows = await services.evidence.listEvidence(B);
    expect(rows.map((r) => r.status)).toEqual(["Draft"]);
  });

  it("6: submitted evidence is locked, and withdraw returns it", async () => {
    const services = fresh(true);
    const { evidence } = services;
    const status = async () =>
      (await services.requirements.getChecklistEntry(A, "req-premises")).item
        .status;
    await evidence.submitEvidence(A, "evd-a2");
    expect(await status()).toBe("Under review");
    await expect(evidence.updateEvidence(A, "evd-a2", details)).rejects.toThrow(
      "cannot be changed",
    );
    await expect(evidence.replaceFile(A, "evd-a2", pdf())).rejects.toThrow();
    await expect(evidence.deleteEvidence(A, "evd-a2")).rejects.toThrow();
    const back = await evidence.withdrawEvidence(A, "evd-a2");
    expect(back.status).toBe("Draft");
    expect(await status()).toBe("Evidence required");
    await expect(evidence.withdrawEvidence(A, "evd-a2")).rejects.toThrow();
    await expect(evidence.updateEvidence(A, "evd-a1", details)).rejects.toThrow(
      "Accepted",
    );
    await expect(
      services.requirements.confirmRequirement(A, "req-premises"),
    ).rejects.toThrow("accepted");
  });

  it("7: a returned comment stays on the replaced version", async () => {
    const { evidence } = fresh(true);
    const next = await evidence.replaceFile(B, "evd-b1", pdf("better.pdf"));
    expect(next.status).toBe("Draft");
    expect(next.versions.map((v) => v.versionNo)).toEqual([1, 2]);
    expect(next.versions[0].reviewComment).toBeTruthy();
    expect(next.versions[1].reviewComment).toBeNull();
    // Version 1 was submitted, so the record must be kept.
    expect(canDelete(next)).toBe(false);
  });

  it("8: every change is recorded, and unsubmitted records delete", async () => {
    const { evidence, ...services } = fresh(true);
    const { id } = await upload({ evidence, ...services });
    await evidence.updateEvidence(A, id, details);
    await evidence.replaceFile(A, id, pdf("two.pdf"));
    await evidence.submitEvidence(A, id);
    const last = await evidence.withdrawEvidence(A, id);
    expect(last.history).toHaveLength(5);
    expect(await evidence.getFile(A, id, last.versions[1].id)).toBeTruthy();
    await evidence.deleteEvidence(A, id);
    await expect(evidence.getEvidence(A, id)).rejects.toThrow(NotFoundError);
  });
});
