# Legal API contract

What the backend must provide. It grows with each frontend phase and becomes `openapi.yaml` in F11.

## Rules for every call
- Pages call typed services in `src/services`; they never fetch directly.
- `NEXT_PUBLIC_API_MODE=mock|http` selects the implementation (from F2).
- Every business-owned call takes `businessId`, and the backend checks that the user owns it.
- The backend checks the user's role on every action.
- Sign-in: `Authorization: Bearer <token>`. Missing or unknown gives 401; a role that is not allowed gives 403.
- A business that is not yours gives 403, the same as one that does not exist. A record that is not in your own business gives 404.
- `GET /me` returns `userId` and `roles`. All Legal addresses start with `/api/legal`.
- A request that does not fit the record's state (for example editing a submitted version) gives 409. Wrong input gives 400.
- Any signed-in user may read the published knowledge base.
- The checklist is worked out from the live profile each time it is read; publishing does not add items by itself. `confirm` and `reopen` return the updated entry.
- Evidence uploads are multipart: `requirementId`, `details` (JSON text) and `file`. Over 10 MB gives 413.
- `evidence.getFile` and `review.getEvidenceFile` return `{ url, expiresAt }`; the link downloads the file for 5 minutes. Both are written to the audit log.
- The Compliance Reviewer gets submitted versions only, and only history lines about submitting, opening and deciding.
- `createSource` and `saveTemplate` are multipart: `details` (JSON text) and `file`. This replaces the JSON-only `createSource` of B4. A source needs a PDF; a template takes PDF, DOCX or TXT.
- `knowledge.getTemplateFile` returns `{ url, expiresAt }`.
- `curator.uploadVersionFile` uploads or replaces a draft's PDF; `review.getVersionFile` and `review.getTemplateFile` return download links.
- `saveTemplate` without a file keeps the one it has. `enactmentDate` may be empty.
- The server accepts browser calls only from `FRONTEND_ORIGINS`.
- Submitting a source version without its PDF gives 400.
- Statutory and renewal deadlines and automatic reminders are brought up to date when the owner reads deadlines or reminders. Changing a statutory deadline or a renewal gives 409.
- Statutory deadlines count from the business's optional `registeredOn` date (D4, to be agreed). Without it there are none.
- `review.listAudit` shows evidence and action entries without titles or file names.
- `assistant.ask` and `retry` answer with server-sent events: `start` `{conversationId}`, `text` `{text}` (the whole answer so far) and `done` (the saved Message). Use `done` as the final text: the citation check may change it. Refusals are ordinary errors before the stream. Too many questions gives 429.
- A source version has `searchPending`: true from publishing until the assistant can search it by meaning (W6.6). It is always false with the demo provider and in the public knowledge base.
- Until the Business Profile module connects, the Legal backend serves stand-in `/businesses` and `/businesses/:id` itself.

## Data shapes

### Role
`OWNER`, `CURATOR`, `REVIEWER`, `COMPLIANCE_REVIEWER`. A user may hold several.

### BusinessSummary (D4: agreed in principle, field names to be confirmed with a sample JSON)
Owned by the Business Profile module. Legal only reads it.

| Field | Value |
|---|---|
| `businessId` | text, never changes |
| `name` | text |
| `type` | from a fixed list; the values are placeholders (`Food retail`, `Services`, `Other`) until the sample JSON |
| `location`, `stage` | text |
| `classification` | object, below |

`classification`: `sells` (`products`, `services` or `both`), `revenueModel` (text), `employeeCount` (number), `handlesFood`, `handlesAlcohol`, `importsExports`, `handlesCustomerData` (yes/no). Any of them may be empty (`null`). A rule that needs an empty one gives "Applicability unknown".

| Endpoint | Who |
|---|---|
| `GET /businesses` | The signed-in user's own businesses |
| `GET /businesses/:id` | The owner of that business only |

Legal never saves a copy to use later: the backend reads the profile when it needs it and checks ownership from that answer. The one exception is a snapshot of the business facts on each checklist run, kept **only as history** (why something applied on that date). It is never used to decide applicability or ownership.

### Common fields
Every record: `id`, `createdAt`, `updatedAt`, `createdBy`, `isDemo`. Business-owned records add `businessId`. Dates are ISO text.
Citation: `sourceId`, `versionId`, `provisionId`, `label`.

### Records
The field lists are the TypeScript files in `legal-frontend/src/types`:

| File | Shapes |
|---|---|
| `requirement.ts` | LegalRequirement (applicability, evidence and date rules), ChecklistItem, ChecklistEntry |
| `evidence.ts` | Evidence, EvidenceVersion (PDF, JPG, PNG, DOCX, up to 10 MB) |
| `action.ts` | LegalAction |
| `deadline.ts` | Deadline, Reminder |
| `source.ts` | LegalSource, SourceVersion, Provision |
| `template.ts` | DocumentTemplate |
| `assistant.ts` | Conversation, Message, AnswerFeedback |
| `review.ts` | ReviewDecision, AuditEntry |

Added in F3: `LegalRequirement.stepOrder` (number or null) and `ChecklistItem.history` (`id`, `at`, `text`).

## Service functions

| Function | Returns | Rule |
|---|---|---|
| `business.listBusinesses()` | BusinessSummary[] | Only the signed-in user's |
| `business.getBusiness(businessId)` | BusinessSummary | Owner only; not found otherwise |
| `requirements.listChecklist(businessId)` | ChecklistEntry[] | |
| `requirements.getChecklistEntry(businessId, requirementId)` | ChecklistEntry | Not found for another business |
| `requirements.confirmRequirement(businessId, requirementId)` | ChecklistEntry | Owner only; applies, needs no evidence, not yet completed; adds history |
| `requirements.reopenRequirement(businessId, requirementId)` | ChecklistEntry | Owner only; only one the owner could confirm |
| `evidence.listEvidence(businessId)` | Evidence[] | Owner view, drafts included |
| `evidence.getEvidence(businessId, evidenceId)` | Evidence | Not found for another business |
| `evidence.createEvidence(businessId, requirementId, details, file)` | Evidence | Requirement applies and takes evidence; validates title, dates, type and size; status Draft; never completes |
| `evidence.updateEvidence(businessId, evidenceId, details)` | Evidence | Draft or Returned only |
| `evidence.replaceFile(businessId, evidenceId, file)` | Evidence | Draft or Returned only; adds a version, keeps older ones, status Draft |
| `evidence.deleteEvidence(businessId, evidenceId)` | nothing | Never-submitted evidence only; noted in the requirement history |
| `evidence.submitEvidence(businessId, evidenceId)` | Evidence | Review on; Draft only; item becomes Under review unless Completed |
| `evidence.withdrawEvidence(businessId, evidenceId)` | Evidence | Review on; Submitted only; back to Draft, counted as never submitted |
| `evidence.getFile(businessId, evidenceId, versionId)` | file or null | Same business only; the server must check file content, not just the name |

### Actions

`ActionDetails` = title, description, priority, startDate, dueDate, requirementId, notes. `LegalAction` adds origin, evidenceId, status, completedAt.

| Function | Returns | Server rules |
|---|---|---|
| `actions.listActions(businessId)` | LegalAction[] | Owner only |
| `actions.createAction(businessId, details, source?)` | LegalAction | Title required; due date not before start; requirement must be on this business's checklist |
| `actions.updateAction(businessId, actionId, details)` | LegalAction | Same checks; not found for another business |
| `actions.setActionStatus(businessId, actionId, status)` | LegalAction | Sets or clears completedAt; never changes a requirement |
| `actions.deleteAction(businessId, actionId)` | nothing | Not found for another business |

### Deadlines and reminders

| Function | Returns | Server rules |
|---|---|---|
| `deadlines.listDeadlines(businessId)` | Deadline[] | Statutory from published date rules only, done while the requirement is completed; includes renewals from evidence expiry dates |
| `deadlines.createDeadline(businessId, details)` | Deadline | Internal only; title and date required; linked requirement and action must belong to the business |
| `deadlines.updateDeadline / setDeadlineDone / deleteDeadline` | Deadline or nothing | Owner's own internal deadlines only; never statutory or evidence renewals |
| `deadlines.listReminders(businessId)` | Reminder[] | The signed-in owner's; omits those whose target is gone |
| `deadlines.createReminder(businessId, reminder)` | Reminder | Target belongs to the business; date today or later; in-app only |
| `deadlines.dismissReminder / deleteReminder(businessId, reminderId)` | Reminder or nothing | Not found for another business |

### Knowledge base and templates

Only versions that have been published may be returned, by any of these.

| Function | Returns | Server rules |
|---|---|---|
| `knowledge.listSources()` | KnowledgeSource[] | Current published version of each source |
| `knowledge.getSource(sourceId, versionId?)` | KnowledgeSourceDetail | Provisions in order, published versions newest first, state Current, Amended or Archived |
| `knowledge.getProvision(sourceId, provisionId)` | ProvisionDetail | The version that holds the provision; not found if unpublished |
| `knowledge.search(query)` | SearchResult[] | Titles, references, headings and text of current versions only |
| `knowledge.listTemplates(businessType)` | DocumentTemplate[] | Approved and published, for that type; `requirementIds` links forms to requirements |
| `knowledge.getTemplateFile(templateId, businessType)` | file | Same filter as the list |

`Provision` has `parentId` and `kind` (part or section).

### Assistant

| Function | Returns | Server rules |
|---|---|---|
| `assistant.listConversations(businessId)` | Conversation[] | Owner's own, for that business |
| `assistant.listMessages(businessId, conversationId)` | Message[] | Not found for another business |
| `assistant.ask(businessId, question, events)` | conversationId | Saves the question first; streams (SSE); answers only from current published passages with numbered citations and version dates; no match gives status not_available without calling the model; never reads evidence files; never says compliant or legally approved |
| `assistant.retry(businessId, messageId, onText)` | nothing | Failed answers only |
| `assistant.renameConversation / setArchived` | Conversation | Title 1 to 80 characters |
| `assistant.pinConversation / unpinConversation(businessId, conversationId)` | Conversation | Sets `pinned`; pinned conversations are listed first |
| `assistant.deleteConversation(businessId, conversationId)` | nothing | Removes the conversation, its messages, citations, feedback and reports for good; not found for another business |
| `assistant.saveFeedback(businessId, messageId, input)` | AnswerFeedback | Assistant answers only; one per answer; an issue needs a comment; goes to the Curator queue |
| `assistant.listFeedback(businessId)` | AnswerFeedback[] | Owner's own |

`Message` has `facts` (checklist records, shown apart from legal claims) and `requirementId`. A question is at most 1000 characters and may carry `localHour` (0 to 23, the user's clock).

Greetings, thanks and goodbyes (at most 6 words, all of them greeting words) are answered by fixed rules before any search or model call: status `done`, no citations, saved and streamed like any answer. They name the business when known. Anything mixed with a question goes to the search.

The general-guidance disclaimer was removed from the assistant on Akila's request (20 December 2026).

### Curator (role CURATOR only, checked on every call)

| Function | Returns | Server rules |
|---|---|---|
| `curator.listSources()` / `getSource(sourceId)` | CuratorSource[] / CuratorSourceDetail | All versions, newest first; draft requirements included |
| `curator.createSource(details, fileName)` | LegalSource | PDF only; starts version 1 as Draft |
| `curator.updateSource(sourceId, details)` | LegalSource | Refused once any version is published or while locked |
| `curator.saveProvisions(versionId, provisions)` | nothing | Draft or Returned only; a cited section cannot be removed; raises the revision and adds history |
| `curator.saveRequirement(versionId, requirementId, input)` / `deleteRequirement(id)` | RequirementDraft / nothing | Draft or Returned only; at least one citation from that version; a date rule cites one of them |
| `curator.submitVersion` / `withdrawVersion(versionId)` | nothing | Submit needs a section with text and locks the version and its requirements; withdraw only before review |
| `curator.newVersion(sourceId)` | versionId | Copies provisions and requirements; one open version at a time; the published one stays live |
| `curator.listRequirementOptions()` | {id, title}[] | Published requirements; no business data |
| `curator.listTemplates()` / `saveTemplate(templateId, details, fileName)` | DocumentTemplate[] / DocumentTemplate | PDF, DOCX or TXT; Draft or Returned only |
| `curator.newTemplateVersion` / `submitTemplate` / `withdrawTemplate` | DocumentTemplate / nothing | The published template stays visible until its replacement is published |
| `curator.listReports()` / `resolveReport(id)` | IssueReport[] / nothing | No business, no checklist facts |

No curator call returns evidence. Drafted and submitted content never reaches owner calls or the assistant.

### Review (checked on every call)

| Function | Role | Server rules |
|---|---|---|
| `review.listSourceQueue()` | REVIEWER | Submitted, In review and Approved versions, Published versions, submitted templates; marks the caller's own |
| `review.getVersionReview(versionId)` | REVIEWER | Drafts are not found; returns the live version to compare |
| `review.startReview(versionId)` | REVIEWER | Submitted becomes In review; not for the submitter |
| `review.approveVersion` / `returnVersion(versionId, comment)` | REVIEWER | Never the submitter; Return needs a comment |
| `review.publishVersion(versionId, {effectiveFrom, previous})` | REVIEWER | Approved only; date not in the future; old version becomes Superseded or Archived; one Published version per source; updates requirements, checklists and statutory deadlines; re-indexes |
| `review.archiveVersion(versionId, reason)` | REVIEWER | Published only; reason required; its requirements leave checklists; nothing is deleted |
| `review.approveTemplate` / `returnTemplate(templateId, comment)` | REVIEWER | Submitted only, never the submitter; approving publishes and supersedes the replaced one |
| `review.archiveTemplate(templateId, reason)` | REVIEWER | Published only, never the submitter; reason required |
| `review.listEvidenceQueue()` | COMPLIANCE_REVIEWER | Submitted and Under review only; empty while review is off |
| `review.openEvidence(id)` / `getEvidenceFile(id, versionId)` | COMPLIANCE_REVIEWER | Never drafts or own evidence; each opening is written to the audit log |
| `review.acceptEvidence(id)` / `returnEvidence(id, comment)` | COMPLIANCE_REVIEWER | Accept completes the requirement when every required rule has accepted evidence; Return needs a comment and sets Needs attention |
| `review.listAudit()` | REVIEWER | Append only, newest first |

Evidence carries `ruleId`, one of its requirement's evidence rules, checked on create and update. An evidence rule keeps its ID across edits and new versions.

The full list of paths and shapes is in `openapi.yaml`.

Publishing keeps a carried-over requirement's ID, so owners keep their progress, and sets `guidanceUpdated` when cited wording changed. A removed requirement becomes Archived: off the checklist, still readable.

The server writes an audit entry for every submit, withdraw, review decision, publish, upload, confirmation and evidence view.

Evidence review setting (D2, off by default): the server must apply it too. Off: submit and withdraw are refused, and the owner may confirm a requirement that needs evidence. On: such a requirement completes only when evidence is accepted.
| `actions.listActions(businessId)` | LegalAction[] | |
| `deadlines.listDeadlines(businessId)` | Deadline[] | Statutory only from a date rule, with citation |
| `deadlines.listReminders(businessId)` | Reminder[] | |
| `knowledge.listSources()` | KnowledgeSource[] | Published versions only |
| `knowledge.getSource(sourceId)` | KnowledgeSourceDetail | Published only |
| `knowledge.listTemplates(businessType)` | DocumentTemplate[] | Approved only |
| `assistant.listConversations(businessId)` | Conversation[] | |
| `assistant.listMessages(businessId, conversationId)` | Message[] | Not found for another business |
