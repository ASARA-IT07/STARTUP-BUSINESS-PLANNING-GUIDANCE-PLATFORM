import type { ActionService } from "@/services/action.service";
import type { BusinessService } from "@/services/business.service";
import type { DeadlineService } from "@/services/deadline.service";
import type { EvidenceService } from "@/services/evidence.service";
import { download, id, request, upload } from "@/services/http/client";
import type { RequirementService } from "@/services/requirement.service";

// What a business owner does with their own business.
const role = "OWNER";
const base = (businessId: string) => `/businesses/${id(businessId)}`;

export const business: BusinessService = {
  listBusinesses: () => request("/businesses", { role }),
  getBusiness: (businessId) => request(base(businessId), { role }),
};

const item = (businessId: string, requirementId: string) =>
  `${base(businessId)}/checklist/${id(requirementId)}`;

export const requirements: RequirementService = {
  listChecklist: (businessId) =>
    request(`${base(businessId)}/checklist`, { role }),
  getChecklistEntry: (businessId, requirementId) =>
    request(item(businessId, requirementId), { role }),
  confirmRequirement: (businessId, requirementId) =>
    request(`${item(businessId, requirementId)}/confirm`, {
      method: "POST",
      role,
    }),
  reopenRequirement: (businessId, requirementId) =>
    request(`${item(businessId, requirementId)}/reopen`, {
      method: "POST",
      role,
    }),
};

const proof = (businessId: string, evidenceId: string) =>
  `${base(businessId)}/evidence/${id(evidenceId)}`;

export const evidence: EvidenceService = {
  listEvidence: (businessId) =>
    request(`${base(businessId)}/evidence`, { role }),
  getEvidence: (businessId, evidenceId) =>
    request(proof(businessId, evidenceId), { role }),
  createEvidence: (businessId, requirementId, details, file) =>
    request(`${base(businessId)}/evidence`, {
      method: "POST",
      role,
      form: upload({ requirementId, details }, file),
    }),
  updateEvidence: (businessId, evidenceId, details) =>
    request(proof(businessId, evidenceId), {
      method: "PATCH",
      role,
      body: details,
    }),
  replaceFile: (businessId, evidenceId, file) =>
    request(`${proof(businessId, evidenceId)}/versions`, {
      method: "POST",
      role,
      form: upload({}, file),
    }),
  deleteEvidence: (businessId, evidenceId) =>
    request(proof(businessId, evidenceId), { method: "DELETE", role }),
  submitEvidence: (businessId, evidenceId) =>
    request(`${proof(businessId, evidenceId)}/submit`, {
      method: "POST",
      role,
    }),
  withdrawEvidence: (businessId, evidenceId) =>
    request(`${proof(businessId, evidenceId)}/withdraw`, {
      method: "POST",
      role,
    }),
  getFile: (businessId, evidenceId, versionId) =>
    download(
      `${proof(businessId, evidenceId)}/versions/${id(versionId)}/file`,
      role,
    ),
};

const action = (businessId: string, actionId: string) =>
  `${base(businessId)}/actions/${id(actionId)}`;

export const actions: ActionService = {
  listActions: (businessId) => request(`${base(businessId)}/actions`, { role }),
  createAction: (businessId, details, source) =>
    request(`${base(businessId)}/actions`, {
      method: "POST",
      role,
      body: { details, source },
    }),
  updateAction: (businessId, actionId, details) =>
    request(action(businessId, actionId), {
      method: "PUT",
      role,
      body: details,
    }),
  setActionStatus: (businessId, actionId, status) =>
    request(`${action(businessId, actionId)}/status`, {
      method: "PUT",
      role,
      body: { status },
    }),
  deleteAction: (businessId, actionId) =>
    request(action(businessId, actionId), { method: "DELETE", role }),
};

const deadline = (businessId: string, deadlineId: string) =>
  `${base(businessId)}/deadlines/${id(deadlineId)}`;
const reminder = (businessId: string, reminderId: string) =>
  `${base(businessId)}/reminders/${id(reminderId)}`;

export const deadlines: DeadlineService = {
  listDeadlines: (businessId) =>
    request(`${base(businessId)}/deadlines`, { role }),
  createDeadline: (businessId, details) =>
    request(`${base(businessId)}/deadlines`, {
      method: "POST",
      role,
      body: details,
    }),
  updateDeadline: (businessId, deadlineId, details) =>
    request(deadline(businessId, deadlineId), {
      method: "PUT",
      role,
      body: details,
    }),
  setDeadlineDone: (businessId, deadlineId, done) =>
    request(`${deadline(businessId, deadlineId)}/done`, {
      method: "PUT",
      role,
      body: { done },
    }),
  deleteDeadline: (businessId, deadlineId) =>
    request(deadline(businessId, deadlineId), { method: "DELETE", role }),
  listReminders: (businessId) =>
    request(`${base(businessId)}/reminders`, { role }),
  createReminder: (businessId, details) =>
    request(`${base(businessId)}/reminders`, {
      method: "POST",
      role,
      body: details,
    }),
  dismissReminder: (businessId, reminderId) =>
    request(`${reminder(businessId, reminderId)}/dismiss`, {
      method: "POST",
      role,
    }),
  deleteReminder: (businessId, reminderId) =>
    request(reminder(businessId, reminderId), { method: "DELETE", role }),
};
