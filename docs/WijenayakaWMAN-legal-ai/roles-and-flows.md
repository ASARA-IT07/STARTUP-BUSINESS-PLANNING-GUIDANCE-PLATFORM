# Roles, permissions and flows — Legal module and Assistant

Written for: a student who must explain the Legal module's roles and security to a lecturer panel.

This file was written by reading the real code (20–21 Dec 2026), not only the documents. Every claim gives a file path and a function or class name so you can open it. Nothing was run for this file: it is **inspected, not run**. All paths are from the repository root (`C:\Users\TUF\Asara`).

Short names used below:

- **BE** = `legal-backend/src/legal/` (the NestJS server)
- **FE** = `legal-frontend/src/` (the Next.js pages)
- All server addresses start with `/api/legal` (see `FE/services/http/client.ts`, `ORIGIN`). Below I write only the part after it.

---

## 0. The big picture in 8 sentences

1. A request carries a token: `Authorization: Bearer <token>`.
2. **Guard 1, `AuthGuard`** (`BE/auth/auth.guard.ts`) asks the sign-in provider who the token is. No user → **401 "Sign in to continue."**
3. **Guard 2, `RolesGuard`** (`BE/auth/roles.guard.ts`) compares the user's roles with the `@Roles(...)` label on the controller. No match → **403 "Your role does not allow this."**
4. **Guard 3, `BusinessOwnerGuard`** (`BE/business/business-owner.guard.ts`) runs for every address that contains `:businessId`. Not your business (or no such business) → **403 "This business is not yours."**
5. The three guards are registered once, for the whole app, as `APP_GUARD` in `BE/auth/auth.module.ts`, in that order. A new endpoint cannot forget them. The only way out is `@Public()` (`BE/auth/decorators.ts`), used only on `GET /files/:fileId` (`BE/files/files.controller.ts`, `download`), where a signed, expiring link is the permission.
6. After the guards, the service function checks the **state** of the record (e.g. "only Submitted can be approved") and the **business** again in its SQL `where`.
7. Last line of defence: the database itself (CHECK constraints, unique indexes, an append-only trigger) in `legal-backend/prisma/migrations/20261219000000_init/migration.sql`.
8. The frontend (`RoleGate`, `navigation.ts`) only **hides** things. Its own comment says so: "Hides content in the interface only. The backend must check roles again." (`FE/components/legal/RoleGate.tsx`).

The four roles are the enum `Role` in `legal-backend/prisma/schema.prisma`: `OWNER, CURATOR, REVIEWER, COMPLIANCE_REVIEWER`. "Reviewer (Admin)" in `CLAUDE.md` is one role in code: `REVIEWER`. There is no separate ADMIN role.

A user has a list of roles (`CurrentUser { userId, roles: Role[] }` in `BE/auth/current-user.ts`). `RolesGuard` uses `user.roles.some(...)`: **one matching role is enough**.

---

## 1. Business owner (`OWNER`)

### 1.1 Purpose
Runs one or more businesses, sees which legal requirements apply, uploads evidence, plans actions and deadlines, and asks the Assistant questions about published legal sources.

### 1.2 Pages
| | Pages | Where it is decided |
|---|---|---|
| **Can open** | `/legal` (Overview), `/legal/checklist`, `/legal/checklist/[requirementId]`, `/legal/evidence`, `/legal/evidence/new`, `/legal/evidence/[evidenceId]`, `/legal/action-plan`, `/legal/action-plan/export`, `/legal/deadlines`, `/legal/knowledge` (+ source and provision pages), `/legal/templates`, `/legal/assistant`, `/legal/assistant/[conversationId]`, `/legal/settings` | `OWNER_TABS` in `FE/config/navigation.ts`; `rolesFor()` returns `["OWNER"]` for them (any `/legal/...` path with no tab falls back to the first tab's roles, which is OWNER); `/legal/settings` and `/legal/dev` return `null` = anyone |
| **Hidden / refused** | `/legal/curator/**`, `/legal/review/**` | `rolesFor()` returns CURATOR or REVIEWER roles; `LegalShell.tsx` (line ~27 and ~66) wraps the page in `<RoleGate allow={allowed}>`; without the role it shows `<NoPermission />` (`FE/components/ui/states`). `TabNav.tsx` also hides tabs the user's roles do not allow. |
| **Backend** | Every owner controller has `@Roles("OWNER")`: `ActionsController`, `AssistantController`, `ChecklistController`, `DeadlinesController`, `EvidenceController`, `BusinessController` |  |

Inside a page, `RoleGate allow={["OWNER"]}` also hides owner-only buttons: `FE/features/checklist/RequirementDetail.tsx` (lines ~67 and ~283).

### 1.3 Actions (route → service function → database)
All routes are under `businesses/:businessId/...`, so Guard 3 applies.

| Action | Route | Service function | Tables / fields changed |
|---|---|---|---|
| See own businesses | `GET /businesses`, `GET /businesses/:businessId` | `BusinessController.list/get` → `BusinessContext.listOwnedBy/findOwned` (`BE/business/`) | none (reads the teammates' profile through `MockBusinessContext`) |
| Open checklist | `GET .../checklist`, `GET .../checklist/:requirementId` | `ChecklistService.list/get` → `sync()` (`BE/checklist/checklist.service.ts`) | `ChecklistItem` rows created/updated (applicability, status), `ChecklistRun`, `HistoryEntry` |
| Confirm a requirement complete / reopen | `POST .../checklist/:requirementId/confirm` and `/reopen` | `ChecklistService.setCompletion()` | `ChecklistItem.status`, `completedAt`, `guidanceUpdated`; `HistoryEntry`; `AuditEntry` (role `OWNER`, "Confirmed complete" / "Reopened") |
| Create evidence (draft + file) | `POST .../evidence` (multipart) | `EvidenceService.create()` (`BE/evidence/evidence.service.ts`) via `withStoredFile()` (`BE/files/stored-file.ts`) | `StoredFile` (storageKey, sha256, sizeBytes…), `Evidence` (status `Draft`), `EvidenceVersion` (versionNo 1), `HistoryEntry`, `AuditEntry` |
| Edit / replace file / delete evidence | `PATCH .../evidence/:id`, `POST .../evidence/:id/versions`, `DELETE .../evidence/:id` | `update()`, `replaceFile()`, `remove()` | `Evidence`, `EvidenceVersion`, `StoredFile`; only while the status is in `CHANGEABLE` (Draft/Returned) |
| Submit evidence | `POST .../evidence/:id/submit` | `EvidenceService.submit()` | `Evidence.status` Draft→Submitted, `submittedBy`; `EvidenceVersion.submittedAt`; `ChecklistItem.status` → Under review; `HistoryEntry`; `AuditEntry` |
| Withdraw evidence | `POST .../evidence/:id/withdraw` | `withdraw()` | `Evidence` Submitted→Draft, `submittedBy=null`; `EvidenceVersion.submittedAt=null`; item status |
| Download own file | `GET .../evidence/:id/versions/:versionId/file` | `fileLink()` → `FileLinks.create()` | `AuditEntry` "File opened by owner" |
| Action plan | `GET/POST/PUT/DELETE .../actions`, `PUT .../actions/:id/status` | `ActionsService` (`BE/actions/`) | `LegalAction` (carries `businessId`) |
| Deadlines and reminders | `.../deadlines`, `.../reminders` (list, create, `PUT .../done`, dismiss, delete) | `DeadlinesService`, `RemindersService` (`BE/deadlines/`) | `Deadline`, `Reminder` |
| Ask the Assistant | `POST .../questions` (SSE stream) | `AssistantService.ask()` then the controller's `stream()` (`BE/assistant/`) | `Conversation` (created or updated), `Message` (the question `done` + an empty answer `streaming`), later `MessageCitation`; Redis counters in `RateLimit.take()` |
| Manage conversations | `PUT .../conversations/:id/title`, `PUT .../archived`, `PATCH`/`DELETE .../pin`, `DELETE .../conversations/:id` | `rename`, `setArchived`, `setPinned`, `remove` | `Conversation.title/archivedAt/pinned`; delete cascades to `Message`, `MessageCitation`, `AnswerFeedback` |
| Rate / report an answer | `PUT .../messages/:id/feedback`, `GET .../feedback` | `FeedbackService` (`BE/assistant/feedback.service.ts`) | `AnswerFeedback` (rating, issueType, comment, status) |
| Read the knowledge base | `GET /knowledge/sources...`, `/knowledge/templates`, `/knowledge/search` | `KnowledgeService`, `KnowledgeTemplatesController` | none; published content only (`knowledge.service.ts`: `publishedAt: { not: null }` / `status: "Published"`) |

### 1.4 What an owner must NOT do, and what the server says
| Try | Result | Where |
|---|---|---|
| Open `/api/legal/curator/...` or `/review/...` | **403 "Your role does not allow this."** | `RolesGuard` |
| Use someone else's `:businessId`, or an id that does not exist | **403 "This business is not yours."** (same answer for both, so ids cannot be guessed) | `BusinessOwnerGuard` |
| Use their own business but another business's record id (e.g. an evidence id) | **404** (no body message) | `EvidenceService.find()` has `where: { id, businessId }`; `ChecklistService.entry()` throws `NotFoundException` |
| Upload evidence for a requirement that takes none | **409 "This requirement does not take evidence."** | `EvidenceService.create()` |
| Submit evidence while Evidence review is off | **409 "Evidence review is not switched on."** | `EvidenceService.needsReview()` |
| Confirm "complete" a requirement that needs evidence while review is on | **409 "This requirement is completed when its evidence is accepted."** (D3) | `ChecklistService.setCompletion()` |
| Confirm a requirement that does not apply | **409 "This requirement does not currently apply."** | same |
| Change or delete submitted evidence | **409 "This evidence is Submitted."** / "Submitted evidence cannot be deleted." | `EvidenceService.change()`, `remove()` |
| Upload a wrong file type | **400** (message from `checkFile`) | `BE/files/file-check.ts`, called in `withStoredFile()`; evidence allows pdf, jpg, png, docx |
| Ask more than 10 questions a minute / 100 a day | **429** "Too many questions at once. Wait a minute and try again." / "You have reached today's limit of questions." | `RateLimit.count()` (`BE/assistant/rate-limit.ts`); limits from `ASSISTANT_PER_MINUTE`, `ASSISTANT_PER_DAY` in `BE/config/env.ts` |
| Ask while Redis is down | **503 "The assistant is unavailable. Try again."** | `RateLimit.count()` (no counter means no answer) |
| Read another owner's conversation | **404** | `AssistantService.conversation()` filters by `businessId` **and** `userId` (`conversations()` also filters `userId`) |
| Ask a Curator/Reviewer's data, e.g. open the audit log | **403 role message** | `AuditController` is `@Roles("REVIEWER")` |

### 1.5 Business scoping ("my business only")
1. **Schema.** Every business-owned table has a `businessId` column: `ChecklistRun`, `ChecklistItem`, `Evidence`, `EvidenceVersion`, `LegalAction`, `Deadline`, `Reminder`, `Conversation`, `Message`, `MessageCitation`, `AnswerFeedback` (`legal-backend/prisma/schema.prisma`).
2. **Composite foreign keys** stop a row pointing at another business's parent: e.g. `Evidence → ChecklistItem` uses `("checklistItemId","businessId")`, `Message → Conversation` uses `("conversationId","businessId")` (see the `ADD CONSTRAINT ... businessId_fkey` lines in the init migration).
3. **Guard 3** for every `:businessId` route (`BusinessOwnerGuard` → `BusinessContext.findOwned(userId, businessId)`).
4. **Service queries** always include `businessId` in `where` (`EvidenceService.find`, `ActionsService`, `AssistantService.conversations`).
5. **Re-check in the service** where the live profile matters: `ChecklistService.business()` calls `findOwned` again (throws 404 there).
6. **Frontend**: every service function takes `businessId`; switching business clears cached data (`FE/context/BusinessContext.tsx`, `DevSwitcher`/`DemoSignIn` call `client.resetQueries()`).

### 1.6 Flow: owner uploads and submits evidence
1. Owner opens `/legal/checklist/[id]` and clicks "Add evidence" → page `FE/app/legal/evidence/new/page.tsx`.
2. The form posts multipart `POST /api/legal/businesses/demo-biz-a/evidence` with header `Bearer dev-owner` (`FE/services/http/owner.ts`, `client.ts send()`).
3. `AuthGuard` → user `demo-user`, roles `[OWNER]`.
4. `RolesGuard` → controller has `@Roles("OWNER")` → pass.
5. `BusinessOwnerGuard` → `findOwned("demo-user","demo-biz-a")` → found → pass.
6. `EvidenceController.create` validates the body with Zod (`BE/evidence/evidence.schemas.ts`) and the file with `checkFile`.
7. `EvidenceService.create()` → `ChecklistService.get()` (does the requirement take evidence?) → `withStoredFile()` saves the file on disk, then opens one transaction.
8. In the transaction: insert `StoredFile`, `Evidence(status=Draft, businessId, createdBy)`, `EvidenceVersion(versionNo=1)`, then `record()` writes `HistoryEntry` and `AuditEntry` (role `OWNER`). If anything fails, the saved file is deleted.
9. Later `POST .../evidence/:id/submit` → `submit()` → `change()` updates only `where status in ['Draft']` → sets `Submitted`, `submittedBy`, `EvidenceVersion.submittedAt`, item `Under_review`.
10. The reviewer queue now contains it (only if Evidence review is on).

```mermaid
sequenceDiagram
  actor O as Owner (dev-owner)
  participant FE as Frontend (owner.ts)
  participant G as Guards (Auth, Roles, BusinessOwner)
  participant S as EvidenceService
  participant DB as PostgreSQL
  O->>FE: Submit evidence form
  FE->>G: POST /businesses/demo-biz-a/evidence (Bearer dev-owner)
  G->>G: AuthGuard: token to demo-user [OWNER]
  G->>G: RolesGuard: @Roles OWNER matches
  G->>G: BusinessOwnerGuard: findOwned(demo-user, demo-biz-a)
  G->>S: create(user, businessId, requirementId, details, file)
  S->>DB: BEGIN
  S->>DB: INSERT StoredFile, Evidence(Draft), EvidenceVersion(1)
  S->>DB: INSERT HistoryEntry, AuditEntry(role OWNER)
  S->>DB: COMMIT
  S-->>FE: 201 evidence view
  O->>FE: Click Submit
  FE->>S: POST .../evidence/:id/submit
  S->>DB: UPDATE Evidence SET status=Submitted WHERE id AND businessId AND status=Draft
  S-->>FE: 200 (or 409 if not Draft / review off)
```

---

## 2. Content curator (`CURATOR`)

### 2.1 Purpose
Drafts legal sources (an Act, its sections, the requirements built from them, templates) and submits them for review. Cannot publish.

### 2.2 Pages
| | Pages | Where decided |
|---|---|---|
| **Can open** | `/legal/curator`, `/legal/curator/sources`, `/legal/curator/sources/new`, `/legal/curator/sources/[sourceId]`, `/legal/curator/sources/[sourceId]/versions/[versionId]`, `/legal/curator/requirements/[requirementId]`, `/legal/curator/templates`, `/legal/curator/reports`, `/legal/settings` | `CURATOR_TABS` and `rolesFor()` in `FE/config/navigation.ts` |
| **Hidden / refused** | all Owner pages (checklist, evidence, assistant…) and `/legal/review/**` | `RoleGate` in `LegalShell.tsx` → `NoPermission` |
| **Backend** | `CuratorSourcesController`, `CuratorRequirementsController`, `CuratorTemplatesController`, `ReportsController` all `@Roles("CURATOR")` |  |

The Curator has **no** access to `businesses/:businessId/...` routes (those are `@Roles("OWNER")`), so cannot see any business data or evidence.

### 2.3 Actions
Routes under `/curator/...`. Service: `CuratorSourcesService` (`BE/sources/curator-sources.service.ts`).

| Action | Route | Function | Tables / fields |
|---|---|---|---|
| List / open sources | `GET /curator/sources`, `/curator/sources/:sourceId` | `list()`, `get()` | read `LegalSource`, `SourceVersion`, `Provision`, requirement drafts |
| Create source + draft v1 (PDF required file field) | `POST /curator/sources` (multipart) | `create()` | `StoredFile`, `LegalSource` (`isDemo: true`, `createdBy`), `SourceVersion` (`versionNo 1`, status `Draft`, `fileId`), `HistoryEntry` "Draft created", `AuditEntry` "Official file uploaded" |
| Edit details | `PUT /curator/sources/:sourceId` | `update()` | `LegalSource`; `SourceVersion.revision +1`; refused once any version was published |
| Replace the PDF | `PUT /curator/versions/:versionId/file` | `saveFile()` | `StoredFile`, `SourceVersion.fileId`, `revision` |
| Save sections (structure) | `PUT /curator/versions/:versionId/provisions` | `saveProvisions()` → `replaceProvisions()` | `Provision` rows; `SourceVersion.revision` |
| Add / edit / delete requirement | `POST/PUT /curator/versions/:versionId/requirements...`, `DELETE /curator/requirements/:id` | `CuratorRequirementsService` | `LegalRequirement`, `RequirementRevision`, `EvidenceRule`, `RequirementCitation` |
| **Submit for review** | `POST /curator/versions/:versionId/submit` | `submit()` | `SourceVersion.status` Draft/Returned → **Submitted**, `submittedBy = curator id`, `reviewedBy = null`; `HistoryEntry`; `AuditEntry` (role `CURATOR`) |
| Withdraw | `POST /curator/versions/:versionId/withdraw` | `withdraw()` | Submitted → Draft, `submittedBy = null` |
| Start an amendment | `POST /curator/sources/:sourceId/versions` | `newVersion()` | new `SourceVersion` (versionNo + 1, Draft) copying `Provision` and requirements |
| Templates | `/curator/templates...` (create, update, new version, submit, withdraw) | `TemplatesService` | `DocumentTemplate`, `TemplateVersion` |
| Answer issue reports | `GET /curator/reports`, `POST /curator/reports/:id/resolve` | `FeedbackService` (`list`, `resolve`) | `AnswerFeedback.status` open → resolved |

### 2.4 What a curator must NOT do
| Try | Result | Where |
|---|---|---|
| Approve, return, publish or archive (`/review/...`) | **403 "Your role does not allow this."** | `ReviewController` is `@Roles("REVIEWER")` |
| Read the audit log | **403** same message | `AuditController` `@Roles("REVIEWER")` |
| Read any owner's evidence / checklist | **403** same message | `EvidenceController`, `ChecklistController` are `@Roles("OWNER")` |
| Read submitted evidence as a reviewer | **403** same message (also `canReadEvidence()` never lets CURATOR in) | `EvidenceReviewController` `@Roles("COMPLIANCE_REVIEWER")`; `BE/evidence/evidence-access.ts` |
| Edit a version that is Submitted, In review, Approved, Published… | **409 "This version is Submitted."** (status text) | `reviseVersion()` → `changeVersion()` (`BE/sources/version-change.ts`), only `EDITABLE = ["Draft","Returned"]` |
| Submit without the PDF | **400 "Upload the official PDF before submitting."** | `submit()` |
| Submit with no section / empty section text | **400 "Add at least one section before submitting."** / "Every section needs its official text." | `submit()` |
| Change details of a published source | **409 "A published source's details cannot be changed."** | `update()` |
| Start an amendment when one is open | **409 "An unpublished version already exists."** | `newVersion()` (also a unique index on `[sourceId, versionNo]`) |
| Remove a section a requirement cites | **409 "A requirement still cites a section you removed."** | `replaceProvisions()` |

### 2.5 Business scoping
Curator data (sources, versions, templates) is **shared, not per business**: `LegalSource`, `SourceVersion` and `Provision` have no `businessId`. The curator is simply never given a route that reaches business tables. The only business-related thing a curator reads is `AnswerFeedback` through `FeedbackService.list` (issue reports with `issueType` set). I did **not** check exactly which fields that list exposes.

### 2.6 Flow: curator creates a source and submits it
1. Curator (token `dev-curator`) opens `/legal/curator/sources/new` and uploads the PDF.
2. `POST /api/legal/curator/sources` → `AuthGuard` (user `demo-curator`, `[CURATOR]`) → `RolesGuard` (`@Roles("CURATOR")` OK) → `BusinessOwnerGuard` (no `:businessId`, passes at once).
3. `CuratorSourcesController.create` → `CuratorSourcesService.create()` → `withStoredFile` (PDF only) → transaction inserts `StoredFile`, `LegalSource`, `SourceVersion(Draft)`, `HistoryEntry`, `AuditEntry`.
4. Curator saves sections (`PUT .../provisions`) and requirements; each save bumps `SourceVersion.revision` through `reviseVersion()`.
5. Curator clicks Submit → `submit()`: `changeVersion(... ["Draft","Returned"] → Submitted)` in one `UPDATE ... WHERE status IN (...)`, so two clicks cannot both win; then the validity checks run; if any fails the exception **rolls the status change back**.
6. `HistoryEntry` "Submitted for review (revision N)" and `AuditEntry` (role `CURATOR`, before `{status:"Draft"}`, after `{status:"Submitted", revision:N}`).

```mermaid
sequenceDiagram
  actor C as Curator (dev-curator)
  participant G as Guards
  participant S as CuratorSourcesService
  participant DB as PostgreSQL
  C->>G: POST /curator/sources (PDF + details)
  G->>G: AuthGuard: demo-curator [CURATOR]
  G->>G: RolesGuard: @Roles CURATOR ok
  G->>S: create()
  S->>DB: INSERT StoredFile, LegalSource, SourceVersion(Draft, v1)
  S->>DB: INSERT HistoryEntry, AuditEntry
  C->>G: PUT /curator/versions/:id/provisions
  G->>S: saveProvisions() (revision+1)
  C->>G: POST /curator/versions/:id/submit
  G->>S: submit()
  S->>DB: UPDATE SourceVersion SET status=Submitted, submittedBy WHERE status IN (Draft, Returned)
  S->>S: checks: PDF? sections? text? citations?
  alt a check fails
    S-->>C: 400 message (transaction rolled back)
  else all pass
    S->>DB: INSERT HistoryEntry, AuditEntry
    S-->>C: 204
  end
```

---

## 3. Reviewer (Admin) (`REVIEWER`)

### 3.1 Purpose
Checks what the curator submitted, approves or returns it, and publishes it so owners and the Assistant can rely on it. Reads the audit log.

### 3.2 Pages
| | Pages | Where decided |
|---|---|---|
| **Can open** | `/legal/review` (home), `/legal/review/sources`, `/legal/review/sources/[versionId]`, `/legal/review/audit`, `/legal/settings` | `REVIEW_TABS` in `navigation.ts`: Home = `ANY_REVIEWER`; Sources and Audit log = `REVIEWER` |
| **Hidden / refused** | Owner pages, Curator pages, `/legal/review/evidence` and `/legal/review/evidence/[id]` (COMPLIANCE only) | `rolesFor()` + `RoleGate`; `TabNav.tsx` also hides the Evidence tab unless the Evidence review switch is on |
| **Backend** | `ReviewController` (`review/...`), `ReviewTemplatesController` (`review/templates/...`), `AuditController` (`review/audit`): all `@Roles("REVIEWER")` |  |

### 3.3 Actions
Service: `ReviewService` (`BE/review/review.service.ts`). Every status change goes through `decide()`, which updates the version, writes `HistoryEntry` and `AuditEntry` (role `REVIEWER`).

| Action | Route | Function | Tables / fields |
|---|---|---|---|
| See queue | `GET /review/queue` | `queue()` | read: versions in Submitted, In_review, Approved, Published; submitted templates. Drafts are never shown. |
| Open a version | `GET /review/versions/:id` | `detail()` | read, plus the live version for comparison |
| Open the PDF | `GET /review/versions/:id/file` | `fileLink()` | signed link; Draft → 404 |
| Start review | `POST /review/versions/:id/start` | `start()` | `SourceVersion.status` Submitted → **In_review** (silently does nothing for your own submission) |
| Approve | `POST /review/versions/:id/approve` | `approve()` | In_review → **Approved**, `reviewedBy = reviewer`, `comment = null`; `ReviewDecision(approved)` |
| Return with comment | `POST /review/versions/:id/return` | `sendBack()` | In_review/Approved → **Returned**, `reviewedBy`, `comment`; `ReviewDecision(returned, comment)` |
| Publish | `POST /review/versions/:id/publish` | `publish()` | Approved → **Published**: `effectiveFrom`, `publishedAt`, `searchPending`; old version → Superseded/Archived with `effectiveTo`; `LegalSource.lastReviewedAt`; `applyPublication()` updates requirements and flags checklist items (`ChecklistItem.guidanceUpdated`); `indexVersion()` creates `KnowledgeChunk` rows; `retirePassages()` retires the old ones; queue job `IndexQueue.add` after commit for embeddings |
| Archive | `POST /review/versions/:id/archive` | `archive()` | Published → **Archived** with reason in `comment`; `applyArchive()`, `retirePassages()` |
| Template decisions | `POST /review/templates/:id/approve`, `/return`, `/archive`, `GET .../file` | `TemplatesService` | `TemplateVersion` status, `reviewedBy`, `ReviewDecision` |
| Audit log | `GET /review/audit` | `AuditService.list()` | read `AuditEntry` (last 500); evidence and action labels replaced by "Private evidence" / "Private action", file names removed |

### 3.4 What a reviewer must NOT do
| Try | Result | Where |
|---|---|---|
| Approve, return, publish or archive **a version they submitted** | **403 "You submitted this, so someone else must review it."** | `notOwn()` in `review.service.ts` (called by approve, sendBack, publish, archive) |
| Same thing straight in the database | rejected by CHECK constraints `SourceVersion_no_self_review` (`reviewedBy IS DISTINCT FROM submittedBy`) and `ReviewDecision_no_self_review` | init `migration.sql` ("Rules Prisma cannot express") |
| Return without a comment | **400** (Zod, `BE/review/review.schemas.ts`); the DB also refuses (`ReviewDecision_return_needs_comment`) | |
| Act on a version in the wrong state (e.g. approve a Draft/Published one) | **409 "This version is <status>."** | `changeVersion()` |
| See a Draft | **404** | `detail()`, `fileLink()`, `start()` |
| Publish with a future effective date | **400 "The effective-from date cannot be in the future."** | `publish()` |
| Two published versions of one source | blocked: unique index `SourceVersion_one_published` | migration |
| Edit sections or requirements | **403 role message** | `CuratorSourcesController` is `@Roles("CURATOR")` |
| Read evidence or any owner data | **403 role message** | owner and compliance controllers |
| Change or delete an audit row | database trigger `AuditEntry_no_change` raises "AuditEntry is append-only" | migration |

### 3.5 Business scoping
Reviewer routes have no `:businessId` and reach only shared legal-content tables. The reviewer cannot reach `Evidence`, `ChecklistItem`, `Conversation` etc. because those controllers need `OWNER` (or `COMPLIANCE_REVIEWER` for submitted evidence). The audit list hides private titles on purpose (`PRIVATE` map in `BE/audit/audit.service.ts`). Note: the audit list does show `businessId` and the raw `actorId` (I read the code that maps rows; it only replaces `label` and `action`).

### 3.6 Flow: approve and publish
1. Reviewer (`dev-reviewer`, user `demo-reviewer`) opens `/legal/review/sources` → `GET /review/queue`.
2. Opens the version → `GET /review/versions/:id` (Draft → 404).
3. `POST .../start` → `start()`: Submitted → In_review.
4. `POST .../approve` → in one transaction: `findVersion`, `notOwn()` (403 if same person), `decide()` In_review → Approved, then insert `ReviewDecision`.
5. `POST .../publish` with `{effectiveFrom, previous}` → one transaction: demote the old Published version, set this one Published, update `LegalSource.lastReviewedAt`, `applyPublication()`, retire old passages, `indexVersion()`; if anything fails everything rolls back and the old version stays live.
6. After commit, `IndexQueue.add(versionId)` embeds the passages in the background.

```mermaid
sequenceDiagram
  actor R as Reviewer (dev-reviewer)
  participant G as Guards
  participant S as ReviewService
  participant DB as PostgreSQL
  R->>G: POST /review/versions/:id/approve
  G->>G: AuthGuard + RolesGuard (REVIEWER ok)
  G->>S: approve(user, versionId)
  S->>DB: BEGIN, read version
  alt submittedBy == reviewer
    S-->>R: 403 You submitted this, so someone else must review it.
  else
    S->>DB: UPDATE SourceVersion SET status=Approved WHERE status=In_review
    S->>DB: INSERT HistoryEntry, AuditEntry(role REVIEWER), ReviewDecision(approved)
    S->>DB: COMMIT
    S-->>R: 204
  end
  R->>G: POST /review/versions/:id/publish
  G->>S: publish(user, id, effectiveFrom, previous)
  S->>DB: old version Published to Superseded, this one Approved to Published
  S->>DB: applyPublication, KnowledgeChunk insert/retire, lastReviewedAt
  S->>DB: COMMIT
  S-->>R: 204 (embedding job runs afterwards)
```

---

## 4. Compliance reviewer (`COMPLIANCE_REVIEWER`)

### 4.1 Purpose
Reviews private evidence **only after the owner submitted it** and only when the Evidence review switch (D2) is on. Accepts it or returns it with a comment. Still needs supervisor confirmation (D2 in `CLAUDE.md`).

### 4.2 Pages
| | Pages | Where decided |
|---|---|---|
| **Can open** | `/legal/review` (home), `/legal/review/evidence`, `/legal/review/evidence/[evidenceId]`, `/legal/settings` | `REVIEW_TABS` (Home = `ANY_REVIEWER`, Evidence = `COMPLIANCE`) |
| **Hidden / refused** | Owner, Curator pages; `/legal/review/sources`, `/legal/review/audit` (REVIEWER only) | `rolesFor()`, `RoleGate`; the Evidence tab is also hidden while the switch is off (`TabNav.tsx`) but the URL still opens (the server then returns an empty list or 409) |
| **Backend** | `EvidenceReviewController`, `@Roles("COMPLIANCE_REVIEWER")` |  |

### 4.3 Actions
Service: `EvidenceReviewService` (`BE/evidence/evidence-review.service.ts`).

| Action | Route | Function | Tables / fields |
|---|---|---|---|
| Queue | `GET /review/evidence` | `queue()` | returns `[]` when `EVIDENCE_REVIEW !== "on"`; otherwise evidence in Submitted/Under_review. Shows business name via `BusinessContext.nameOf()`. |
| Open one | `GET /review/evidence/:id` | `open()` | `Evidence.status` Submitted → **Under_review**; `HistoryEntry` "Opened by a reviewer"; **`AuditEntry` "Viewed"** every time |
| Open a file | `GET /review/evidence/:id/versions/:versionId/file` | `fileLink()` | only versions with `submittedAt`; `AuditEntry` "File opened"; 5-minute signed link |
| Accept | `POST /review/evidence/:id/accept` | `accept()` | `Evidence.status` → Accepted; `ReviewDecision(approved)`; `HistoryEntry`; if every required rule has accepted evidence and nothing is waiting → `ChecklistItem.status = Completed`, `completedAt`; `AuditEntry` |
| Return | `POST /review/evidence/:id/return` | `sendBack()` | `Evidence.status` → Returned; `EvidenceVersion.reviewComment`; `ReviewDecision(returned)`; `ChecklistItem.status` → Needs attention |

### 4.4 What they must NOT do
| Try | Result | Where |
|---|---|---|
| Any action while the switch is off | **409 "Evidence review is not switched on."** (queue returns `[]`) | `reviewable()`, `queue()` |
| Open a Draft or already-decided evidence | **404** | `reviewable()` (`status in Submitted/Under_review`, a submitted version exists, `canReadEvidence()`) |
| Review evidence they submitted themselves | **403 "You submitted this, so someone else must review it."** | `reviewable()` |
| Decide something another reviewer already decided | **409 "Someone else just decided it."** | `decide()` |
| Return without comment | **400** (Zod `returnSchema`) | `evidence.schemas.ts` |
| Use owner routes (`businesses/:id/...`) to read evidence | **403 role message** | `EvidenceController` is `@Roles("OWNER")` |
| Approve legal sources / read audit | **403 role message** | `@Roles("REVIEWER")` |

### 4.5 Business scoping
Compliance reviewers do **not** own a business, so Guard 3 does not apply (their routes have no `:businessId`). Scope is by **state**, not by business: `canReadEvidence()` (`BE/evidence/evidence-access.ts`) returns true only if (OWNER of this business) **or** (review switch on, a version was submitted, role COMPLIANCE_REVIEWER). `describe()` removes versions without `submittedAt` and history lines that do not match `SHARED = /^(Submitted|Opened|Accepted|Returned)/`, because other lines can name draft files. Every opening is audited with `businessId`.

### 4.6 Flow: accept evidence
1. Owner has submitted (section 1.6) and `EVIDENCE_REVIEW=on` on the server.
2. Compliance reviewer (`dev-compliance`) opens `/legal/review/evidence` → `GET /review/evidence` → queue.
3. Opens an item → `open()` in one transaction: `reviewable()`, Submitted → Under_review, `AuditEntry("Viewed")`.
4. Clicks Accept → `accept()`: lock the checklist item row, `decide()` (UPDATE `... WHERE status IN (Submitted, Under_review)`, insert `ReviewDecision`, audit), then decide whether the requirement is now complete (rule 3 below).
5. Rule: complete only if the requirement is published, applies, has required rules, every required rule has an `Accepted` evidence, and nothing is still Submitted/Under_review/Returned.

```mermaid
sequenceDiagram
  actor K as Compliance reviewer (dev-compliance)
  participant G as Guards
  participant S as EvidenceReviewService
  participant DB as PostgreSQL
  K->>G: GET /review/evidence/:id
  G->>G: RolesGuard: COMPLIANCE_REVIEWER ok
  G->>S: open()
  S->>S: reviewable(): switch on? submitted? not own?
  S->>DB: UPDATE Evidence Submitted to Under_review
  S->>DB: INSERT AuditEntry (Viewed, businessId)
  S-->>K: evidence view (submitted versions only)
  K->>G: POST /review/evidence/:id/accept
  G->>S: accept()
  S->>DB: UPDATE Evidence status=Accepted WHERE status IN (Submitted, Under_review)
  S->>DB: INSERT ReviewDecision(approved), HistoryEntry, AuditEntry
  S->>DB: if all required rules accepted: ChecklistItem Completed
  S-->>K: 204
```

---

## 5. A person with no role, or several roles ticked

### 5.1 In the real server
- A token that the provider does not know → `authenticate()` returns `null` → **401 "Sign in to continue."** (`DevAuthProvider`, `AuthGuard`). No `Authorization` header → same 401.
- A user with an empty `roles` list: `RolesGuard` has nothing to match → **403 "Your role does not allow this."** on every route that has `@Roles`. Routes **without** `@Roles` (`GET /me`, the `knowledge/...` routes in `KnowledgeController` and `KnowledgeTemplatesController`) work for anybody signed in. No such user exists in the dev provider; it is the behaviour of the code.
- Several roles: the server allows an action if **any** one role matches (`user.roles.some(...)`). The dev provider only has one multi-role user, `dev-curator-reviewer` (roles CURATOR + REVIEWER, userId `demo-both`). He can draft and, with the other role, review, **but not approve what he submitted himself**: `notOwn()` compares `submittedBy` with his `userId`, and the database CHECK also refuses.
- Separation of duties is by **user id**, not by person. A real person with two accounts would not be caught (see section 11).

### 5.2 In the frontend (Test settings tick-boxes)
- `AuthProvider` (`FE/context/AuthContext.tsx`) keeps the ticked roles in session storage key `legal.dev.roles` (default `OWNER`). `hasAnyRole(allowed)` is true if any ticked role is allowed.
- **No role ticked:** `rolesFor()` gives a role list, `RoleGate` fails → `<NoPermission />` on every page except Settings and the dev gallery.
- **Several ticked** (e.g. Owner + Curator): the tab bar of the area you are in shows; you can move between areas by URL; each area shows if any ticked role is allowed there.
- **How the real server sees it** (`devToken()` in `FE/services/http/client.ts`): for each call it sends the token for the role the endpoint needs (`call.role`). Owner + Curator ticked → owner calls use `dev-owner` (user `demo-user`) and curator calls use `dev-curator` (user `demo-curator`): **two different server users**. Only Curator + Reviewer both ticked sends the single token `dev-curator-reviewer`. If the needed role is not ticked, it sends another token on purpose so the server refuses it. With **no** role ticked it falls back to `"OWNER"` (`roles[0] ?? "OWNER"`) and sends `dev-owner`, so the server would treat that request as an owner (see section 11).

---

## 6. Role by feature permission table

"Own" = own business only (Guard 3 plus `businessId` in queries). "No" = server answers 403 (role) unless noted.

| Feature | Owner | Curator | Reviewer | Compliance reviewer | No role / not signed in |
|---|---|---|---|---|---|
| See own businesses | Own | No | No | No | No (401/403) |
| Checklist: view, confirm, reopen | Own | No | No | No | No |
| Evidence: create, edit, delete, submit, withdraw | Own | No | No | No | No |
| Evidence: read submitted evidence and files | Own | No | No | Yes, only if review is on and the owner submitted it (every view audited) | No |
| Evidence: accept / return | No | No | No | Yes (not own) | No |
| Action plan, deadlines, reminders | Own | No | No | No | No |
| Ask the Assistant, manage conversations | Own | No | No | No | No |
| Rate / report an answer | Own | No | No | No | No |
| See answer issue reports, resolve them | No | Yes | No | No | No |
| Read knowledge base and templates (published) | Yes (UI) | Yes (API only, no page) | Yes (API only) | Yes (API only) | Any signed-in user (401 if not signed in) |
| Create / edit source, sections, requirements | No | Yes | No | No | No |
| Submit / withdraw a version | No | Yes | No | No | No |
| Start review, approve, return a version | No | No | Yes (not own) | No | No |
| Publish / archive a version | No | No | Yes (not own) | No | No |
| Manage templates (draft, submit) | No | Yes | No | No | No |
| Approve / return / archive templates | No | No | Yes (not own) | No | No |
| Read the audit log | No | No | Yes | No | No |
| Settings page (look, text size) | Yes | Yes | Yes | Yes | Yes (browser only, no server) |
| Download a file with a signed link | Link holder | Link holder | Link holder | Link holder | Link holder (no sign-in; link expires) |

Sources for the table: the `@Roles` labels in each `*.controller.ts` under `legal-backend/src/legal/`; knowledge routes have no `@Roles`.

---

## 7. The content lifecycle (curator draft → owner sees it)

Status set `VersionStatus` in `schema.prisma`: `Draft, Submitted, In_review, Approved, Returned, Published, Superseded, Archived`.

```mermaid
stateDiagram-v2
  [*] --> Draft: Curator creates source (create) or amendment (newVersion)
  Draft --> Submitted: Curator submit()
  Returned --> Submitted: Curator submit() again (revision grows)
  Submitted --> Draft: Curator withdraw()
  Submitted --> In_review: Reviewer start() (not own)
  In_review --> Approved: Reviewer approve() (not own)
  In_review --> Returned: Reviewer sendBack(comment) (not own)
  Approved --> Returned: Reviewer sendBack(comment)
  Approved --> Published: Reviewer publish(effectiveFrom) (not own)
  Published --> Superseded: a newer version is published (previous = Superseded)
  Published --> Archived: Reviewer archive(reason), or chosen at publish
  Superseded --> [*]
  Archived --> [*]
```

Step by step, with the fields (all on `SourceVersion` unless noted):

1. **Draft.** `create()` / `newVersion()`; `createdBy`, `isDemo = true`, `versionNo`, `revision = 1`, `fileId`. Editable while `Draft` or `Returned` (`EDITABLE`). Each edit: `revision + 1` and a `HistoryEntry` line.
2. **Submit.** `status = Submitted`, `submittedBy`, `reviewedBy = null`. The version is locked (all edits give 409). A `HistoryEntry` and an `AuditEntry` (role CURATOR) are written.
3. **Reviewer starts.** `In_review`. Audit role REVIEWER.
4. **Approve or return.** `Approved` (`reviewedBy`, `comment = null`) or `Returned` (`reviewedBy`, `comment`). Both create a `ReviewDecision` row (`targetType source_version`, `submitterId`, `reviewerId`, `decision`, `comment`). A returned version goes back to the curator, who edits and resubmits.
5. **Publish.** `Published`, `effectiveFrom`, `publishedAt`; the previous Published version gets `effectiveTo` and becomes Superseded/Archived (`previous` choice); `LegalSource.lastReviewedAt` set; requirements are updated and every business's affected `ChecklistItem` gets `guidanceUpdated = true` if the meaning changed (`applyPublication()` in `BE/requirements/publication.ts`); `KnowledgeChunk` rows created and old ones retired so the Assistant switches to the new wording in the same transaction; `searchPending` stays true until the embedding job finishes.
6. **What the owner sees.** Only Published content: `ChecklistService.list()` uses `published(tx)`; `KnowledgeService` only returns versions with `publishedAt` / status Published; the Assistant retrieves from `KnowledgeChunk` of published versions only. New or changed requirements appear in a business's checklist **when the owner opens it** (`sync()`), and applicability is always decided from the live business profile. Statutory deadlines only come from a published requirement's date rule with a citation (`Deadline_statutory_cited` CHECK).
7. **Archive.** Reviewer archives with a reason; `applyArchive()` and `retirePassages()` remove it from the checklist and the Assistant. Nothing is deleted.

**Audit trail fields.** `AuditEntry`: `at, actorId, role, action, entityType, entityId, label, businessId, before, after, isDemo`. It is append-only (trigger `AuditEntry_no_change`). `HistoryEntry`: `at, targetType, targetId, businessId, text`. `ReviewDecision`: both reviewers' and submitters' ids, decision, comment. The version row keeps `submittedBy`, `reviewedBy`, `publishedAt`, `revision`, `comment`.

**Evidence statuses** (`EvidenceStatus`): `Draft → Submitted → Under_review → Accepted | Returned`, and `Replaced`.

```mermaid
stateDiagram-v2
  [*] --> Draft: Owner create()
  Draft --> Submitted: Owner submit() (review switch on)
  Submitted --> Draft: Owner withdraw()
  Submitted --> Under_review: Compliance reviewer open()
  Under_review --> Accepted: accept() (not own)
  Under_review --> Returned: sendBack(comment)
  Returned --> Draft: Owner replaceFile() (new EvidenceVersion)
  Accepted --> [*]
```

(Edit and delete are allowed only in `CHANGEABLE = ["Draft","Returned"]` in `evidence.service.ts`. `replaceFile()` sets the status back to Draft and adds an `EvidenceVersion`; editing details alone leaves a Returned item Returned. Only a Draft can be submitted.)

---

## 8. The test settings and what they change

All three live in `FE/components/legal/DevSwitcher.tsx` ("Test settings (development only)") and are read through `FE/config/features.ts`. Stored test values are only read when `TEST_VALUES` is true (not a production build, or the browser-test build).

### 8.1 Evidence review (D2)
There are **two separate switches that must agree**:

| Where | Setting | Effect |
|---|---|---|
| Server | `EVIDENCE_REVIEW=on|off` (default `off`) in `BE/config/env.ts`; Docker demo uses `DEMO_EVIDENCE_REVIEW` in `docker-compose.demo.yml` | Controls what is **allowed**. |
| Browser | `NEXT_PUBLIC_EVIDENCE_REVIEW=on` or the "Evidence review on (resets demo data)" tick-box (session key `legal.dev.review`), via `useReviewSetting()` / `isReviewOn()` | Controls what is **shown**; in mock mode also what the mock service allows. The tick-box does **not** change the real server. |

**Off (default):**
- Owner: `submit()` / `withdraw()` → 409 "Evidence review is not switched on." Evidence is stored privately. The Owner confirms a requirement themselves, even one with evidence rules (`setCompletion()` only blocks when review is on).
- Compliance reviewer: queue returns `[]`; open/accept/return → 409; the Evidence tab is hidden.
- Curator and Reviewer: no change.
- UI: evidence status badges, filters and "Submit" buttons hidden (`EvidenceList.tsx`, `EvidenceDetail.tsx`, `RequirementDetail.tsx`).

**On:**
- Owner: can submit/withdraw; requirements that need required evidence can only be completed when the Compliance reviewer accepts (409 if the owner tries to confirm).
- Compliance reviewer: sees only submitted evidence, every opening audited.
- Reviewer, Curator: still can never read evidence (`canReadEvidence()`).

### 8.2 "Assistant unavailable" (`legal.dev.assistant-down`)
- Read by `isAssistantDown()` and used only in `createMockServices()` (`FE/services/mock/index.ts`) to make the **mock** assistant fail. It affects **Owner** only (the Assistant is owner-only).
- It does **nothing** when the frontend talks to the real server (`NEXT_PUBLIC_API_MODE=http`): `FE/services/http/assistant.ts` does not read it. On the real server, "unavailable" comes from: Redis down → 503 (`RateLimit`), or a model error → the answer is saved with status `failed` and the text "Assistant unavailable, try again." (`UNAVAILABLE` in `BE/assistant/answer.ts`), with a Retry (`AssistantService.retry`, only for failed answers).

### 8.3 "Demo answers" (`legal.dev.scenario`: normal, slow, empty, error)
- Read by `currentScenario()` / `respond()` in `FE/services/mock/scenario.ts`; slow waits 2 s, error throws, empty returns an empty list. It affects the **mock** services of every role (curator, review, owner pages), because `respond()` is used across `FE/services/mock/*.ts`. It has no effect in http mode.
- The server's own "demo answers" idea is `LLM_PROVIDER=demo` (default): `DemoProvider` in `BE/assistant/llm-provider.ts` quotes the retrieved passages word by word, with no AI and no network. Other values are `gemini` / `openai` (need keys). It affects the Owner's Assistant only.

---

## 9. Demo sign-in tokens, "Person A", and replacing the login

### 9.1 Token to user to role
Defined in the `USERS` map of `BE/auth/dev-auth.provider.ts` (class `DevAuthProvider extends AuthProvider`). The provider's own comment: "TEMPORARY stand-in, not security: anyone who knows a name below is that person."

| Token | userId | Roles | Businesses (from `MockBusinessContext`) | In the frontend |
|---|---|---|---|---|
| `dev-owner` | `demo-user` | OWNER | `demo-biz-a` Demo Bakery, `demo-biz-b` Demo Design Studio | **"Person A"** (`demo-person-a`, `USERS[0]` in `FE/config/features.ts`); Docker demo: "Demo user" |
| `dev-other-owner` | `demo-other-user` | OWNER | `demo-biz-c` Demo Other Shop | **"Person B"** (`demo-person-b`); Docker demo: "Second demo user" |
| `dev-curator` | `demo-curator` | CURATOR | none | Curator tick-box |
| `dev-reviewer` | `demo-reviewer` | REVIEWER | none | Reviewer tick-box |
| `dev-curator-reviewer` | `demo-both` | CURATOR + REVIEWER | none | both ticked ("Curator and reviewer" in `DemoSignIn`) |
| `dev-compliance` | `demo-compliance` | COMPLIANCE_REVIEWER | none | Compliance tick-box; in the Docker demo shown only when `REVIEW_DEFAULT` is on |

The mapping from the screen to the token is `devToken()` in `FE/services/http/client.ts`. The Docker demo's "Demo sign-in" switcher is `FE/components/legal/DemoSignIn.tsx` (`ACCOUNTS`), shown only when `NEXT_PUBLIC_DEMO_SIGN_IN=on` (`DEMO_SIGN_IN` in `features.ts`). The server refuses to start with the dev sign-in in production: `schema.refine(... NODE_ENV !== "production")` in `BE/config/env.ts`, and `AUTH_MODE` must be set to `"dev"`.

Note the mock-mode ids in the frontend (`demo-person-a/b`, `FE/services/mock/demo-data.ts`) differ from the server's user ids (`demo-user`, `demo-other-user`). They are two separate demo worlds.

### 9.2 The one backend file to replace for a real login
Replace **`legal-backend/src/legal/auth/dev-auth.provider.ts`**. It implements the abstract `AuthProvider` (`BE/auth/auth.provider.ts`): `authenticate(token): Promise<CurrentUser | null>`. A new class that verifies the team's JWT and returns `{ userId, roles }` is all the guards need. One wiring line changes in `BE/auth/auth.module.ts`: `{ provide: AuthProvider, useClass: DevAuthProvider }`.

Related but separate (D4): the teammates' business data comes through `BusinessContext` (`BE/business/business-context.ts`); today `MockBusinessContext` (`mock-business-context.ts`) stands in. A real one must implement `listOwnedBy`, `findOwned`, `nameOf`. The frontend also needs its own change: `devToken()` and the test settings go away.

---

## 10. 20 likely lecturer questions

| # | Question | Short answer | Show this file |
|---|---|---|---|
| 1 | How do you stop a customer reaching a curator page? | Two layers: UI hides it (`RoleGate`), but the real check is `RolesGuard` with `@Roles("CURATOR")`, answering 403. | `BE/auth/roles.guard.ts`, `BE/sources/curator-sources.controller.ts` |
| 2 | What if someone edits the frontend or calls the API directly? | The frontend is not trusted: its own comment says the backend must check again. Guards run on every route. | `FE/components/legal/RoleGate.tsx`, `BE/auth/auth.module.ts` |
| 3 | Can a new endpoint forget the security check? | No. The three guards are global `APP_GUARD`s. An endpoint is unprotected only with `@Public()`, which is used once. | `BE/auth/auth.module.ts`, `BE/auth/decorators.ts` |
| 4 | How is one business kept from reading another's data? | Guard 3 for `:businessId`, `businessId` in every query, `businessId` on every table and composite foreign keys. | `BE/business/business-owner.guard.ts`, `prisma/schema.prisma` |
| 5 | Why 403 for another business but 404 for another business's record? | Same 403 for "not yours" and "does not exist" so ids cannot be probed; a record outside your business is simply "not found". | `business-owner.guard.ts`, `EvidenceService.find()` |
| 6 | Can a curator approve their own source? | No. Server check `notOwn()` gives 403, and the database CHECK `SourceVersion_no_self_review` refuses too. | `BE/review/review.service.ts`, `migration.sql` |
| 7 | And a person holding both Curator and Reviewer roles? | Same check by user id; the dev user `dev-curator-reviewer` exists to show this. | `BE/auth/dev-auth.provider.ts`, `notOwn()` |
| 8 | Who can see private evidence? | The owner, and the Compliance reviewer only after submission and only if review is on; every view is logged. Curators and Reviewers never. | `BE/evidence/evidence-access.ts`, `evidence-review.service.ts` |
| 9 | How is evidence access proven in the logs? | `AuditEntry` "Viewed" / "File opened" with `actorId`, `role`, `businessId`; the table cannot be changed or deleted. | `evidence-review.service.ts`, `migration.sql` (trigger) |
| 10 | Does uploading evidence complete a requirement? | No (D3). Review on: only accepted evidence completes it. Review off: the owner confirms. | `ChecklistService.setCompletion()`, `EvidenceReviewService.accept()` |
| 11 | How do files stay private? | Files are stored by a random key on disk; downloads need a signed, expiring link made only after an access check; `Cache-Control: no-store`. | `BE/files/file-links.ts`, `files.controller.ts` |
| 12 | The file route is `@Public`. Is that safe? | The signed link (id + expiry + signature) is the permission; expired or tampered gives 403. | `FilesController.download()` |
| 13 | What stops two people approving at the same time? | `changeVersion()` updates `WHERE status IN (...)` in one statement and throws 409 if no row changed; one published version per source is a unique index. | `BE/sources/version-change.ts`, `migration.sql` |
| 14 | Can the Assistant leak another business's data? | Its model is given only published passages, never the business name, records or evidence; conversations are filtered by `businessId` and `userId`. | `BE/assistant/llm-provider.ts`, `AssistantService.conversations()` |
| 15 | How do you limit Assistant cost and abuse? | Redis counters, 10 per minute and 100 per day per user; no counter means no answer (503). | `BE/assistant/rate-limit.ts`, `BE/config/env.ts` |
| 16 | Is the login real? | No. It is a labelled stand-in (`dev-owner` etc.). The server refuses to start with it in production. A real login replaces one provider class. | `BE/auth/dev-auth.provider.ts`, `BE/config/env.ts` |
| 17 | How do you stop invented legal dates or laws? | A statutory deadline needs a requirement and a citation (database CHECK); all sample content is `isDemo` and labelled. | `migration.sql` (`Deadline_statutory_cited`), `CLAUDE.md` |
| 18 | What is the audit log and can it be edited? | Every status change, review, publish, upload and sensitive read writes an `AuditEntry`; a trigger blocks UPDATE, DELETE and TRUNCATE. | `BE/audit/audit.service.ts`, `migration.sql` |
| 19 | What does the reviewer see in the audit log about private data? | Titles of evidence and actions are replaced ("Private evidence") and uploaded file names removed. | `BE/audit/audit.service.ts` (`PRIVATE`, `withoutFileName`) |
| 20 | What would you improve before production? | Real login and token checks, real business data through `BusinessContext`, supervisor sign-off for D2 and the disclaimer decision, and a script CSP (the theme script in `<head>` would need a nonce or hash; noted in `progress.md`). | `docs/WijenayakaWMAN-legal-ai/security-checklist.md`, `progress.md` |

---

## 11. Unclear or inconsistent points (listed, not fixed)

Code versus SRS / BRD / blueprint:

1. **Disclaimer.** SRS REQ-LEG-4 (High) and BRD BR-25 require a general-guidance disclaimer on all legal content. The blueprint says it appears on every assistant answer. It was removed from the Assistant on Akila's request (20 Dec 2026, `CLAUDE.md`). Supervisor confirmation is still pending.
2. **Private data (D2).** BRD BR-37 says private business information is accessible only to the owner. The Compliance reviewer role, who can read submitted evidence, contradicts it unless the supervisor approves a change (blueprint C2). The default is `EVIDENCE_REVIEW=off`.
3. **Who publishes content.** SRS REQ-ASST-6 / BRD BR-33 let a Content Curator add, update and version-date documents directly. The code (D1) makes the curator only submit and a Reviewer publish (blueprint C1).
4. **"Administrator".** The SRS/BRD "System Administrator" manages tenants and roles, not content (BRD 2.3.4). In the code `REVIEWER` approves content and has no user or role management. `CLAUDE.md` calls it "REVIEWER (ADMIN)" but there is no ADMIN role.
5. **Evidence and evidence review.** Not in the SRS or BRD at all (blueprint section 1); the BRD has no reviewer for private data.

Inside the code:

6. **Two evidence-review switches.** Server `EVIDENCE_REVIEW` and browser `NEXT_PUBLIC_EVIDENCE_REVIEW` / the test tick-box are separate. If they disagree in http mode, the screen and the server disagree (the tick-box does not change the server).
7. **No role ticked sends an owner token.** `devToken()` falls back to `"OWNER"`, so with no role ticked, calls go out as `dev-owner`. The screen shows "no permission" but the server would answer as an owner. Test-only, but worth knowing.
8. **Ticked roles are not one user.** In http mode, Owner + Curator ticked is two different server users (`demo-user` and `demo-curator`), which the real login will not allow to happen from one session.
9. **Knowledge routes have no `@Roles`.** `KnowledgeController` and `KnowledgeTemplatesController` accept any signed-in role (published content only), but the knowledge pages are only in the Owner tabs, so Curators, Reviewers and Compliance reviewers have no screen for them.
10. **Evidence tab hidden but URL reachable.** With review off, `TabNav` hides the tab, but `/legal/review/evidence` still opens for a Compliance reviewer; the server returns an empty list or 409.
11. **Wrong-role versus wrong-business order.** Guards run Auth, Roles, then Business, so a Curator calling a business route gets the role message first, never "not yours".
12. **403 versus 404 for a business.** The guard answers 403 "This business is not yours." for another's business, but `ChecklistService.business()` answers 404 for the same case. `BusinessController.get()` has a 404 branch the guard makes unreachable (its own comment says the guard already refused).
13. **Separation of duties is by user id.** A real person with two accounts (one Curator, one Reviewer) is not detected by `notOwn()` or the CHECK constraints. Also `ReviewService.start()` silently does nothing (no error) when the reviewer is the submitter, while approve/return/publish/archive give 403.
14. **Evidence submitter versus reviewer.** `EvidenceReviewService.reviewable()` refuses when `row.submittedBy === user.userId`, but only owners submit, and owners cannot hold COMPLIANCE_REVIEWER in the dev provider, so this check can only trigger if one person holds both roles.
15. **Audit list content.** `AuditService.list()` hides titles and file names for evidence and actions, but still returns `businessId` and raw `actorId` to every Reviewer. Whether that matches BR-37 is not decided.
16. **Curator issue reports.** `FeedbackService.list` for the Curator returns reports across all businesses. I did not read which fields (comment text, business id) it exposes; check against BR-37.
17. **Demo ids differ between mock and server.** Mock mode uses `demo-person-a/b`; the server uses `demo-user` / `demo-other-user`. Fine for demos, confusing for an explanation.
18. **Rate limit counts greetings.** Small-talk replies still use `RateLimit.take()` (noted in `progress.md`).
19. **Edit versus resubmit.** A Returned evidence item can have its details edited and stay Returned, but `submit()` accepts only Draft, so the owner must replace the file (which sets Draft) before resubmitting. Details-only edits cannot be resubmitted.
20. **Not checked in detail.** I read the services for sources, review, evidence, checklist (completion), assistant ask and rate limit, but only the controllers and schema (not the function bodies) for actions, deadlines, reminders and templates, so their exact field-level changes are described from the schema model names only.
