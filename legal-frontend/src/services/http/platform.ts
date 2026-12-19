import type { CuratorService } from "@/services/curator.service";
import { download, id, request, upload } from "@/services/http/client";
import type { KnowledgeService } from "@/services/knowledge.service";
import type { ReviewService } from "@/services/review.service";

// Legal content, which belongs to the platform and not to a business.
const query = (values: Record<string, string | undefined>) => {
  const given = Object.entries(values).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  );
  return given.length ? `?${new URLSearchParams(given).toString()}` : "";
};

// Any signed-in user may read what is published.
const any = null;

export const knowledge: KnowledgeService = {
  listSources: () => request("/knowledge/sources", { role: any }),
  getSource: (sourceId, versionId) =>
    request(`/knowledge/sources/${id(sourceId)}${query({ versionId })}`, {
      role: any,
    }),
  getProvision: (sourceId, provisionId) =>
    request(
      `/knowledge/sources/${id(sourceId)}/provisions/${id(provisionId)}`,
      { role: any },
    ),
  search: (text) =>
    request(`/knowledge/search${query({ q: text.slice(0, 200) })}`, {
      role: any,
    }),
  listTemplates: (businessType) =>
    request(`/knowledge/templates${query({ businessType })}`, { role: any }),
  async getTemplateFile(templateId, businessType) {
    const file = await download(
      `/knowledge/templates/${id(templateId)}/file${query({ businessType })}`,
      any,
    );
    if (!file) throw new Error("This template has no file to download.");
    return file;
  },
};

const curate = "CURATOR";
const source = (sourceId: string) => `/curator/sources/${id(sourceId)}`;
const version = (versionId: string) => `/curator/versions/${id(versionId)}`;
const template = (templateId: string) => `/curator/templates/${id(templateId)}`;

export const curator: CuratorService = {
  listSources: () => request("/curator/sources", { role: curate }),
  getSource: (sourceId) => request(source(sourceId), { role: curate }),
  createSource: (details, file) =>
    request("/curator/sources", {
      method: "POST",
      role: curate,
      form: upload({ details }, file),
    }),
  updateSource: (sourceId, details) =>
    request(source(sourceId), {
      method: "PUT",
      role: curate,
      body: details,
    }),
  uploadVersionFile: (versionId, file) =>
    request(`${version(versionId)}/file`, {
      method: "PUT",
      role: curate,
      form: upload({}, file),
    }),
  saveProvisions: (versionId, provisions) =>
    request(`${version(versionId)}/provisions`, {
      method: "PUT",
      role: curate,
      body: provisions,
    }),
  saveRequirement: (versionId, requirementId, input) =>
    request(
      `${version(versionId)}/requirements${requirementId ? `/${id(requirementId)}` : ""}`,
      { method: requirementId ? "PUT" : "POST", role: curate, body: input },
    ),
  deleteRequirement: (requirementId) =>
    request(`/curator/requirements/${id(requirementId)}`, {
      method: "DELETE",
      role: curate,
    }),
  submitVersion: (versionId) =>
    request(`${version(versionId)}/submit`, { method: "POST", role: curate }),
  withdrawVersion: (versionId) =>
    request(`${version(versionId)}/withdraw`, {
      method: "POST",
      role: curate,
    }),
  async newVersion(sourceId) {
    const made = await request<{ versionId: string }>(
      `${source(sourceId)}/versions`,
      { method: "POST", role: curate },
    );
    return made.versionId;
  },
  listRequirementOptions: () =>
    request("/curator/requirement-options", { role: curate }),
  listTemplates: () => request("/curator/templates", { role: curate }),
  saveTemplate: (templateId, details, file) =>
    request(templateId ? template(templateId) : "/curator/templates", {
      method: templateId ? "PUT" : "POST",
      role: curate,
      form: upload({ details }, file),
    }),
  newTemplateVersion: (templateId) =>
    request(`${template(templateId)}/versions`, {
      method: "POST",
      role: curate,
    }),
  submitTemplate: (templateId) =>
    request(`${template(templateId)}/submit`, {
      method: "POST",
      role: curate,
    }),
  withdrawTemplate: (templateId) =>
    request(`${template(templateId)}/withdraw`, {
      method: "POST",
      role: curate,
    }),
  listReports: () => request("/curator/reports", { role: curate }),
  resolveReport: (reportId) =>
    request(`/curator/reports/${id(reportId)}/resolve`, {
      method: "POST",
      role: curate,
    }),
};

const check = "REVIEWER";
const comply = "COMPLIANCE_REVIEWER";
const reviewed = (versionId: string) => `/review/versions/${id(versionId)}`;
const reviewedTemplate = (templateId: string) =>
  `/review/templates/${id(templateId)}`;
const submitted = (evidenceId: string) => `/review/evidence/${id(evidenceId)}`;
const post = (path: string, role: "REVIEWER" | typeof comply, body?: unknown) =>
  request<void>(path, { method: "POST", role, body });

export const review: ReviewService = {
  listSourceQueue: () => request("/review/queue", { role: check }),
  getVersionReview: (versionId) =>
    request(reviewed(versionId), { role: check }),
  getVersionFile: (versionId) => download(`${reviewed(versionId)}/file`, check),
  getTemplateFile: (templateId) =>
    download(`${reviewedTemplate(templateId)}/file`, check),
  startReview: (versionId) => post(`${reviewed(versionId)}/start`, check),
  approveVersion: (versionId) => post(`${reviewed(versionId)}/approve`, check),
  returnVersion: (versionId, comment) =>
    post(`${reviewed(versionId)}/return`, check, { comment }),
  publishVersion: (versionId, choice) =>
    post(`${reviewed(versionId)}/publish`, check, choice),
  archiveVersion: (versionId, reason) =>
    post(`${reviewed(versionId)}/archive`, check, { reason }),
  approveTemplate: (templateId) =>
    post(`${reviewedTemplate(templateId)}/approve`, check),
  returnTemplate: (templateId, comment) =>
    post(`${reviewedTemplate(templateId)}/return`, check, { comment }),
  archiveTemplate: (templateId, reason) =>
    post(`${reviewedTemplate(templateId)}/archive`, check, { reason }),
  listEvidenceQueue: () => request("/review/evidence", { role: comply }),
  openEvidence: (evidenceId) =>
    request(submitted(evidenceId), { role: comply }),
  getEvidenceFile: (evidenceId, versionId) =>
    download(`${submitted(evidenceId)}/versions/${id(versionId)}/file`, comply),
  acceptEvidence: (evidenceId) =>
    post(`${submitted(evidenceId)}/accept`, comply),
  returnEvidence: (evidenceId, comment) =>
    post(`${submitted(evidenceId)}/return`, comply, { comment }),
  listAudit: () => request("/review/audit", { role: check }),
};
