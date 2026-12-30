import { describe, expect, it } from "vitest";
import { fileError } from "@/legal/features/evidence/rules";
import { NotFoundError } from "@/legal/services/errors";
import { createMockServices } from "@/legal/services/mock";
import {
  EVIDENCE_MAX_BYTES,
  type EvidenceDetails,
} from "@/legal/types/evidence";

const TODAY = new Date("2030-06-15T00:00:00Z");
const [A, B] = ["demo-biz-a", "demo-biz-b"];
const fresh = () => createMockServices(() => TODAY);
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
const upload = (services: Pick<ReturnType<typeof fresh>, "evidence">) =>
  services.evidence.createEvidence(A, "req-premises", details, pdf());

describe("evidence rules", () => {
  it("1: uploading and saving never complete", async () => {
    const services = fresh();
    const created = await upload(services);
    await services.evidence.updateEvidence(A, created.id, details);
    const { item } = await services.requirements.getChecklistEntry(
      A,
      "req-premises",
    );
    expect(item.status).toBe("Evidence required");
  });

  it("2: another business cannot see or change it", async () => {
    const { evidence } = fresh();
    for (const call of [
      () => evidence.getEvidence(B, "evd-a2"),
      () => evidence.updateEvidence(B, "evd-a2", details),
      () => evidence.replaceFile(B, "evd-a2", pdf()),
      () => evidence.deleteEvidence(B, "evd-a2"),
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
      fresh().evidence.replaceFile(A, "evd-a2", pdf("a.exe")),
    ).rejects.toThrow("PDF");
  });

  it("4: needs a title, and expiry cannot precede issue", async () => {
    const { evidence } = fresh();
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

  it("5: the owner confirms, and nobody else reviews evidence", async () => {
    const services = fresh();
    const done = await services.requirements.confirmRequirement(
      A,
      "req-premises",
    );
    expect(done.item.status).toBe("Completed");
    const reopened = await services.requirements.reopenRequirement(
      A,
      "req-premises",
    );
    expect(reopened.item.status).not.toBe("Completed");
  });

  it("6: evidence can always be changed or deleted by its owner", async () => {
    const { evidence } = fresh();
    await evidence.updateEvidence(A, "evd-a2", details);
    const next = await evidence.replaceFile(A, "evd-a2", pdf("new.pdf"));
    expect(next.versions.map((v) => v.versionNo)).toEqual([1, 2]);
    await evidence.deleteEvidence(A, "evd-a2");
    await expect(evidence.getEvidence(A, "evd-a2")).rejects.toThrow(
      NotFoundError,
    );
  });

  it("7: every change is recorded and old files stay available", async () => {
    const { evidence } = fresh();
    const { id } = await upload({ evidence });
    await evidence.updateEvidence(A, id, details);
    await evidence.replaceFile(A, id, pdf("two.pdf"));
    const last = await evidence.getEvidence(A, id);
    expect(last.history).toHaveLength(3);
    expect(await evidence.getFile(A, id, last.versions[0].id)).toBeTruthy();
    await evidence.deleteEvidence(A, id);
    await expect(evidence.getEvidence(A, id)).rejects.toThrow(NotFoundError);
  });
});
