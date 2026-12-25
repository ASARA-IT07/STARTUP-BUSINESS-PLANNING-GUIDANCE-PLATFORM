# User workflows report: the four SRS user classes in the Legal module

Written for: a student explaining the Legal module to a lecturer panel.

Branch: `feature/legal-srs-roles`. Paths are from `C:\Users\TUF\Asara`. **BE** = `legal-backend/src/legal/`, **FE** = `legal-frontend/src/`.

## How this report was made (inspected versus run)

- **Inspected (read the real code, did not run for this report):** all controllers and their `@Roles(...)`, the three guards, the services named below, `legal-backend/prisma/schema.prisma`, the migrations, and the frontend files `FE/config/navigation.ts`, `FE/components/legal/LegalShell.tsx`, `RoleGate.tsx`, `Sidebar.tsx`, `DemoSignIn.tsx`, `FE/services/http/client.ts`, `FE/context/AuthContext.tsx`.
- **Run earlier in this working session (real output, not re-run for this report):**
  - On a live server, with each demo token against the route groups: owner, other owner, curator, admin, curator+admin, no token, a wrong token.
  - One assistant question over the streaming (SSE) route.
  - Backend: 24 test files, 185 tests passed. Frontend: 16 files, 155 unit tests passed.
  - Browser tests: 35 passed with mock data, 10 passed against the real server.
- **Not run:** no page was clicked through by hand for this report. Where I say "the page shows X", that comes from reading the page code or from the browser tests, and I say so.

Short names used below:
- **Guards** (registered in `BE/auth/auth.module.ts`, in this order): `AuthGuard` (401 "Sign in to continue."), `RolesGuard` (403 "Your role does not allow this."), `BusinessOwnerGuard` (403 "This business is not yours.").
- **Audit** = table `AuditEntry` (append only: triggers `AuditEntry_no_change`, `AuditEntry_no_truncate` in the init migration).
- **History** = table `HistoryEntry` (the visible timeline of a record).

---

## 1. Founder / Business Owner = `OWNER`

### a. Who, sign-in, first page
- The person who owns one or more businesses. Role name `OWNER` (`BE/auth/current-user.ts`).
- Demo sign-in tokens: `dev-owner` (user `demo-user`, businesses `demo-biz-a` Demo Bakery and `demo-biz-b` Demo Design Studio) and `dev-other-owner` (user `demo-other-user`, business `demo-biz-c`). Defined in `BE/auth/dev-auth.provider.ts`; businesses come from `BE/business/mock-business-context.ts`.
- In the Docker demo the switcher `FE/components/legal/DemoSignIn.tsx` offers "Business owner" and "Second business owner"; both land on `/legal`. In normal development the "Test settings" panel (`DevSwitcher.tsx`) picks the role and person. `devToken()` in `FE/services/http/client.ts` turns that into a token.
- First page: `/legal` (Overview).

### b. Menu and pages
Tabs (`OWNER_TABS` in `FE/config/navigation.ts`): **Overview** `/legal`, **Checklist** `/legal/checklist`, **Evidence** `/legal/evidence`, **Action plan** `/legal/action-plan`, **Deadlines** `/legal/deadlines`, **Knowledge base** `/legal/knowledge`, **Assistant** `/legal/assistant`.
Other owner pages (found under `FE/app/legal`): `/legal/checklist/[requirementId]`, `/legal/evidence/new`, `/legal/evidence/[evidenceId]`, `/legal/action-plan/export` (print view), `/legal/knowledge/[sourceId]`, `/legal/knowledge/[sourceId]/provisions/[provisionId]`, `/legal/templates`, `/legal/assistant/[conversationId]`, and `/legal/settings` (open to every role). The sidebar shows the "CURRENT BUSINESS" card, the team menu items, **Legal**, and **Settings** (`FE/components/legal/Sidebar.tsx`).

### c. Step-by-step workflow
All business routes start `/api/legal/businesses/:businessId/...`, so Guard 3 runs first and a business that is not yours stops here.

| # | What the owner does (page) | API call | Database | What they see |
|---|---|---|---|---|
| 1 | Opens the app; the business list loads (sidebar card) | `GET /businesses` (`BE/business/business.controller.ts`, `@Roles("OWNER")`) | none; read through `BusinessContext.listOwnedBy` | their businesses |
| 2 | Overview `/legal` loads progress, deadlines, actions | `GET .../checklist`, `.../deadlines`, `.../actions` | reads `ChecklistItem`, `Deadline`, `LegalAction` | counts and lists |
| 3 | **Checklist** `/legal/checklist` | `GET .../checklist` → `ChecklistService.list()` → `sync()` (`BE/checklist/checklist.service.ts`) | creates or updates `ChecklistItem` (applicability, status), writes `ChecklistRun`, `HistoryEntry` | one row per published requirement, "applies / unknown / not applicable", "Guidance updated" label when published wording changed |
| 4 | Opens one requirement `/legal/checklist/[id]` | `GET .../checklist/:requirementId` | reads `LegalRequirement`, `RequirementRevision`, `EvidenceRule`, `RequirementCitation` | what the law asks, citations, evidence asked for, history |
| 5 | **Evidence → New** `/legal/evidence/new?requirement=...`, picks a rule, adds a file and title | `POST .../evidence` (multipart: `requirementId`, `details`, `file`) → `EvidenceService.create()` (`BE/evidence/evidence.service.ts`) | `StoredFile`, `Evidence` (`visibility` defaults to `private`), `EvidenceVersion` (versionNo 1), `HistoryEntry`, `AuditEntry` | the evidence page. **Saving evidence never completes the requirement** |
| 6 | Edits details, replaces the file, or deletes (`/legal/evidence/[id]`) | `PATCH .../evidence/:id`, `POST .../evidence/:id/versions`, `DELETE .../evidence/:id` | `Evidence`, `EvidenceVersion` (older versions are kept), `StoredFile` | version list; a confirm dialog before delete |
| 7 | Opens or downloads a file | `GET .../evidence/:id/versions/:versionId/file` → returns `{url, expiresAt}`; then `GET /files/:fileId?expires&signature` | audit entry; reads `StoredFile` | a 5-minute signed link (`LINK_SECONDS = 300` in `BE/files/file-links.ts`) |
| 8 | **Confirm complete** on the requirement page (with a confirm dialog) | `POST .../checklist/:requirementId/confirm` → `ChecklistService.setCompletion()` | `ChecklistItem.status = Completed`, `completedAt`; `HistoryEntry` "Confirmed complete by owner"; `AuditEntry` role `OWNER` | status "Completed" |
| 9 | **Reopen** | `POST .../checklist/:requirementId/reopen` | status back to `Not started`, `completedAt = null`; history; audit | status "Not started" |
| 10 | **Action plan**: add, edit, set status, delete; accept a suggested action | `GET/POST .../actions`, `PUT .../actions/:id`, `PUT .../actions/:id/status`, `DELETE .../actions/:id` (`BE/actions/actions.controller.ts`) | `LegalAction` (origin `gap`, `deadline` or `manual`) | board in four columns To do, In progress, Completed, Cancelled; "Export" opens a print view `/legal/action-plan/export` (PDF through the browser) |
| 11 | **Deadlines**: view the list or calendar, add own deadline, mark done, delete | `GET/POST .../deadlines`, `PUT .../deadlines/:id`, `PUT .../deadlines/:id/done`, `DELETE .../deadlines/:id` (`BE/deadlines/deadlines.controller.ts`) | `Deadline` (type `statutory` or `internal`) | statutory dates (from a published requirement's date rule, with citation), evidence renewals, own dates |
| 12 | **Reminders**: set an in-app reminder on a deadline, action or requirement; dismiss | `GET/POST .../reminders`, `POST .../reminders/:id/dismiss`, `DELETE .../reminders/:id` | `Reminder` | bell count in the top bar (in-app only, decision D13) |
| 13 | **Knowledge base** and **Templates**: read published sources, search, download templates | `GET /knowledge/sources`, `/knowledge/sources/:id`, `.../provisions/:id`, `/knowledge/search`, `/knowledge/templates`, `/knowledge/templates/:id/file` | reads published rows only | sources with version picker, official text, downloadable templates |
| 14 | **Assistant**: asks a question (optionally about one requirement) | `POST .../questions` (server-sent events: `start`, `text`, `done`) → `AssistantService.ask()` then `stream()` (`BE/assistant/assistant.service.ts`) | `Conversation`, `Message` (question `done`, answer `streaming`), `MessageCitation`; Redis counters (`BE/assistant/rate-limit.ts`) | an answer with citations (source and version date), or "Not available. I found no published source that answers this. I only answer legal questions from published sources." (`BE/assistant/answer.ts`) |
| 15 | Rates an answer or reports a problem | `PUT .../messages/:messageId/feedback`, `GET .../feedback` (`BE/assistant/feedback.service.ts`) | `AnswerFeedback` (a new report is `open`) | thanks message; the Curator later sees the report |
| 16 | Tidies conversations: rename, archive, pin, delete (confirm dialog) | `PUT .../conversations/:id/title`, `PUT .../archived`, `PATCH`/`DELETE .../pin`, `DELETE .../conversations/:id` | `Conversation` (delete cascades to its messages) | history list |
| 17 | If the answer failed: **Retry** | `POST .../messages/:messageId/retry` | `Message` | new answer (counts as a question) |

### d. Rules that apply
- **Checklist status** (`ChecklistStatus` enum): Not started, In progress, Evidence required, Completed, Not applicable. Under the real server only `Not started`, `Completed` and `Not applicable` are ever set: a search of `BE` finds no code that writes `In progress` or `Evidence required` (only the mock in `FE/services/mock` shows them). See gap 4.
- **Completion (decision D3, changed 21 Dec 2026):** only the owner completes a requirement, with or without evidence. Allowed only if the requirement is published, applies, and is not "Not applicable"; completing something already completed is 409 "It is already completed."; reopening something not completed is 409 "It is not completed." The database CHECK `ChecklistItem_completed_at` ties `completedAt` to the status.
- **Evidence:** only for a requirement that is published, applies and has evidence rules (else 409 "This requirement does not take evidence."); the rule must be one of that requirement's (400 "Choose one of this requirement's evidence rules."). File types PDF, JPG, PNG, DOCX; up to **10 MB** (`MAX_BYTES` in `BE/files/file-check.ts`); the content is checked, not only the name; over 10 MB gives 413 (test `test/evidence.e2e.test.ts`); a wrong type or empty file gives 400.
- **Statutory deadlines:** only worked out from a published requirement's date rule that is anchored on the business's `registeredOn` date, with a citation (`DeadlinesService.statutory()`; CHECK `Deadline_statutory_cited`). Without `registeredOn` there are none. A statutory deadline cannot be edited (409 "Statutory deadlines cannot be changed."); an evidence renewal is changed through the evidence's expiry date (409 "Change the evidence's expiry date instead.").
- **Reminders:** the date must be today or later (400 "Choose today or a later date."). Reminders belong to the person who created them.
- **Assistant limits:** 10 questions a minute and 100 a day per person (`ASSISTANT_PER_MINUTE`, `ASSISTANT_PER_DAY` in `BE/config/env.ts`); over the limit gives **429** "Too many questions at once. Wait a minute and try again." or "You have reached today's limit of questions." If Redis is down the answer is refused with 503 (`RateLimit.count`). Answers only come from published sources (SQL filter `v."status" = 'Published'` in `BE/assistant/retrieval.ts`).
- **JSON bodies** are limited to 2 MB (`BE/../app.setup.ts`).

### e. What an owner may NOT do (real answers)
| Attempt | Result |
|---|---|
| Any call with no token or a wrong token | **401** "Sign in to continue." |
| Another owner's business, e.g. `dev-other-owner` on `/businesses/demo-biz-a/checklist` | **403** "This business is not yours." (same answer for a business that does not exist) |
| `/curator/...` or `/review/...` | **403** "Your role does not allow this." |
| A record id that is not in your business | **404** |
| Confirm a requirement that does not apply | **409** "This requirement does not currently apply." |
| Evidence for a requirement without evidence rules | **409** |
| Edit a statutory deadline | **409** |
| Too many assistant questions | **429** |
| Open an expired or forged file link | **403** "This link has expired or is not valid." |

(Run earlier: owner got 200, other owner 403, curator 403, admin 403, no token 401 on the checklist, evidence, actions, deadlines and conversations routes. Evidence and checklist wrong-business tests are in `test/security.e2e.test.ts`.)

### f. Links to other roles
- **Receives** from the Curator and the Administrator: published sources, requirements and templates. The owner's checklist is recalculated from what is published whenever it is opened (`ChecklistService.sync()`), so a newly published requirement appears as a new item and a changed one gets the "Guidance updated" label.
- **Gives** the Curator: an open answer report (`AnswerFeedback`, status `open`) that the Curator can resolve. The Curator sees no business identity.
- **Never gives** the Administrator or Curator anything private: evidence stays with the owner.

### g. Problems and gaps
1. **Medium:** in a normal production build with no demo sign-in, the frontend treats everyone as an owner (stored roles default to `"OWNER"` in `FE/context/AuthContext.tsx`, and `TEST_VALUES` is off in `FE/config/features.ts`, so `devToken()` returns `dev-owner`). This is the stand-in for the team's login. The server is the real protection, and in production it refuses to start with `AUTH_MODE=dev` (`BE/config/env.ts`), so it is safe, but the connection to the real login is still to do.
2. **Low:** the saved checklist status never becomes "In progress" or "Evidence required" on the real server (see 4).
3. **Low:** `Evidence.visibility` is a column defaulting to `private`; nothing in the code ever changes it, so it is not used for access control (the access control is the owner-only route and `businessId`). Not a risk, only unused.
4. **Low:** the enum values `In progress` and `Evidence required` exist in the database and the mock but are not written by the server, so the mock demo and the real server show slightly different statuses.
5. **Info:** reminders are in-app only (decision D13), and email is not available.

---

## 2. Prospective / Guest User = no Legal role

### a. Who, sign-in, first page
- Anyone who is not signed in. There is **no `GUEST` role** (`enum Role { OWNER CURATOR ADMIN }` in `legal-backend/prisma/schema.prisma`; `ROLES` in `FE/types/auth.ts`).
- "Sign in" for a guest is the absence of a token. In the frontend demo, ticking no role makes `devToken()` return the unknown token `no-role` (`FE/services/http/client.ts`), so the server treats the caller as a guest. The real sign-in and registration pages belong to teammates.
- First page: none in Legal. The SRS says guests see public/marketing content only; that content is in the marketing module, not in Legal.

### b. Menu and pages
- None in Legal. The frontend has no public page. The tab list for a person with no role is empty, and every Legal page is wrapped in `RoleGate` (`FE/components/legal/LegalShell.tsx`, `RoleGate.tsx`), which shows `NoPermission` ("You don't have access to this page") when no allowed role matches. Browser tests check this for the wrong-role cases (`e2e/pages.spec.ts`).

### c. Step-by-step workflow (what a guest can actually do)
| # | Action | API | Result |
|---|---|---|---|
| 1 | Check that the server is alive | `GET /health` (`@Public()`, `BE/../health/health.controller.ts`) | **200** `{"status":"ok","database":"up","redis":"up"}` (run earlier) |
| 2 | Open a file from a signed link someone gave them | `GET /api/legal/files/:fileId?expires=...&signature=...` (`@Public()`, `BE/files/files.controller.ts`) | the file downloads if the link is valid and under 5 minutes old, else **403** "This link has expired or is not valid."; a missing file is **404** |
| 3 | Try anything else | any other `/api/legal/...` route | **401** "Sign in to continue." |

### d. Rules that apply
- `@Public()` is set on exactly two handlers: `/health` and `GET /files/:fileId` (searched in `BE`). The signed link is the permission: it carries an expiry and an HMAC signature (`FileLinks.isValid`). Files are sent with `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` and as a download, not displayed inline.
- Swagger `/api/docs` and `/api/docs-json` are not behind the guards (see gap).

### e. What a guest may NOT do
| Attempt | Result (run earlier unless noted) |
|---|---|
| Any Legal route with no token (checked: businesses, checklist, evidence, actions, deadlines, knowledge, curator, review, audit, conversations, queue) | **401** "Sign in to continue." |
| Any route with a wrong token (`bogus`) | **401** |
| A token whose user has none of OWNER, CURATOR, ADMIN (for example an old `REVIEWER`) | **403** "Your role does not allow this." (inspected in `BE/auth/auth.guard.ts`; tested in `test/roles.e2e.test.ts` with a fake `AuthProvider`) |
| Read the published knowledge base | **401**. Guests are *refused*, not allowed read-only access (see gap 1) |

### f. Links to other roles
- None. A guest becomes an Owner only through registration and login, which belong to the team's modules, and then `AuthProvider` returns `OWNER`.

### g. Problems and gaps
1. **Medium, SRS mismatch:** SRS 2.3 says a guest has "read-only access to public/marketing content". Legal gives guests nothing, not even the published knowledge base (`/knowledge/*` answers 401). This is the safest reading of BR-35 to BR-37, but if the supervisor wants public Legal guidance it needs a decision and a public route. It is only in Legal's scope if the lecturer expects it.
2. **Low:** the frontend has no "please sign in" screen. A guest sees "You don't have access to this page" or an error state. A real sign-in redirect needs the team's login.
3. **Low:** Swagger `/api/docs` is not protected. It shows no data, only route names, but it should be closed or protected in production. Inspected only (`BE/../app.setup.ts`).
4. **Low:** the signed link is an unauthenticated download of a private file for 5 minutes. Anyone who has the link can read the file. That is the design (the link is a short-lived secret), but links must not be shared.

---

## 3. Content Curator = `CURATOR`

### a. Who, sign-in, first page
- A person who prepares legal sources, requirements and templates. Role `CURATOR`. Token `dev-curator` (user `demo-curator`, no business). In the Docker demo: "Content curator" in `DemoSignIn.tsx`; the person who is both is "Curator and administrator" (`dev-curator-admin`, user `demo-both`).
- First page: `/legal/curator` (home of `CURATOR_TABS`).

### b. Menu and pages
Tabs (`CURATOR_TABS`, `FE/config/navigation.ts`): **Home** `/legal/curator`, **Sources** `/legal/curator/sources`, **Templates** `/legal/curator/templates`, **Reports** `/legal/curator/reports`. Other pages: `/legal/curator/sources/new`, `/legal/curator/sources/[sourceId]`, `/legal/curator/sources/[sourceId]/versions/[versionId]`, `/legal/curator/requirements/[requirementId]`, and `/legal/settings`. In the sidebar: "Legal curator". The curator has no business card (no business).

### c. Step-by-step workflow
All routes are `/api/legal/curator/...` with `@Roles("CURATOR")`.

| # | Action (page) | API call | Database | Result |
|---|---|---|---|---|
| 1 | Home `/legal/curator` | `GET /curator/sources`, `GET /curator/templates`, `GET /curator/reports` | reads `LegalSource`, `SourceVersion`, `TemplateVersion`, `AnswerFeedback` | counts of drafts, returned versions, open reports |
| 2 | **New source** `/legal/curator/sources/new`: title, type, authority, dates, and the **official PDF** | `POST /curator/sources` (multipart) → `CuratorSourcesService.create()` (`BE/sources/curator-sources.service.ts`) | `StoredFile`, `LegalSource` (`isDemo`), `SourceVersion` (versionNo 1, status `Draft`, `fileId`), `HistoryEntry` "Draft created", `AuditEntry` "Official file uploaded" | the source workspace |
| 3 | Edit source details | `PUT /curator/sources/:sourceId` | `LegalSource`; `SourceVersion.revision` +1 | refused once any version was published |
| 4 | Replace the PDF of a draft | `PUT /curator/versions/:versionId/file` | `StoredFile`, `SourceVersion.fileId` | new file |
| 5 | **Structure**: enter sections with their official text | `PUT /curator/versions/:versionId/provisions` → `saveProvisions()` | `Provision` rows | the structure editor |
| 6 | **Requirements**: add or edit a requirement with applicability rule, evidence rules, citations, optional date rule (page `/legal/curator/requirements/[id]`) | `GET /curator/requirement-options`, `POST /curator/versions/:versionId/requirements`, `PUT /curator/versions/:versionId/requirements/:id`, `DELETE /curator/requirements/:id` (`BE/requirements/curator-requirements.controller.ts`) | `LegalRequirement`, `RequirementRevision`, `EvidenceRule`, `RequirementCitation` | requirement list on the version |
| 7 | **Submit for review** (confirm dialog) | `POST /curator/versions/:versionId/submit` → `submit()` | `SourceVersion.status` Draft or Returned → `Submitted`, `submittedBy = curator`, `reviewedBy = null`; `HistoryEntry`; `AuditEntry` role `CURATOR` | "Structure (locked)"; the version and its requirements cannot be edited |
| 8 | **Withdraw** (only while Submitted) | `POST /curator/versions/:versionId/withdraw` | `Submitted → Draft`, `submittedBy = null` | editable again |
| 9 | If returned: reads the administrator's comment (shown as "Administrator comments" in `FE/features/curator/parts.tsx`), fixes, submits again | `GET /curator/sources/:sourceId`, then step 5–7 | `SourceVersion.comment` | the cycle repeats |
| 10 | **Amend a published source**: "New version" | `POST /curator/sources/:sourceId/versions` → `newVersion()` | new `SourceVersion` (versionNo + 1, `Draft`), copies provisions and requirements; the published one stays live | a new draft |
| 11 | **Templates**: create, edit, new version, submit, withdraw | `GET/POST /curator/templates`, `PUT /curator/templates/:id`, `POST .../versions`, `POST .../submit`, `POST .../withdraw` (`BE/templates/templates.controller.ts`) | `DocumentTemplate`, `TemplateVersion` (file: PDF, DOCX or TXT) | the template list with statuses |
| 12 | **Reports**: read owners' reported answers and resolve them | `GET /curator/reports`, `POST /curator/reports/:reportId/resolve` (`BE/assistant/reports.controller.ts`) | `AnswerFeedback.status` open → resolved | the report shows the question, the answer and the owner's comment, with **no business identity** and no "From your records" facts (`FeedbackService.reports()`) |

### d. Rules that apply
- **Version status path** (`VersionStatus`): Draft → Submitted → In review → Approved → Published → Superseded or Archived; a version can be Returned (then back to Draft work and submit again). The curator only moves Draft/Returned → Submitted and Submitted → Draft. Editing is allowed only in the editable states: `changeVersion()` and `reviseVersion()` (`BE/sources/version-change.ts`) answer **409** "This version is Submitted." (the real status name is shown) otherwise.
- **To submit**, `submit()` requires (400 with the message): "Upload the official PDF before submitting.", at least one section ("Add at least one section before submitting."), every section with text ("Every section needs its official text."), a valid structure, and requirements citing only sections.
- **Files:** the source needs a PDF; templates take PDF, DOCX or TXT; all up to 10 MB with content check.
- **New versions:** 409 "An unpublished version already exists." if a draft is already open.
- **Two-person rule:** the person who submits is stored as `submittedBy`. A curator cannot approve, return or publish anything at all (role), and even if they also hold ADMIN, `notOwn()` blocks their own submission.
- **Demo content:** every row is created with `isDemo: true` and the UI shows "Demo data" (decision D12). No real law is invented.

### e. What a curator may NOT do
| Attempt | Result |
|---|---|
| `POST /review/versions/:id/approve`, `/publish`, `/return`, `GET /review/queue`, `GET /review/audit` | **403** "Your role does not allow this." (run earlier: curator got 403 on all of them) |
| Any `/businesses/...` route (checklist, evidence, actions, deadlines, conversations) | **403** "Your role does not allow this." (run earlier). The curator can never read a business's evidence |
| `GET /businesses` | **403** (run earlier) |
| Edit a submitted version | **409** "This version is Submitted." |
| Submit without PDF or sections | **400** with the reason |
| Open a draft of another kind of record that does not exist | **404** |
| No token | **401** |
| Pages: any owner page or `/legal/review/**` | the screen shows "You don't have access to this page" (`RoleGate`); the server also refuses |

### f. Links to other roles
- **Hands over to the Administrator:** a `Submitted` source version or template. It appears in the Administrator's queue (`GET /review/queue`) with the curator's own submissions marked.
- **Receives from the Administrator:** a `Returned` version with a comment, or `Published`.
- **Receives from Owners:** answer reports (`/curator/reports`), without business details.
- **Feeds the Owner indirectly:** after publishing, the Owner's checklist, deadlines and the assistant use the curator's content.

### g. Problems and gaps
1. **Medium, SRS difference:** SRS 2.3 gives the Curator "admin access to the knowledge base module", and REQ-ASST-6 / BR-33 say the curator adds and updates documents directly. In Legal the curator **cannot publish**; a second person (the Administrator) must. This is decision D1 and still needs supervisor confirmation (`stakeholder-questions.md`).
2. **Low:** a curator can call `GET /me` and the owner-facing `/knowledge/*` API (they have no `@Roles`, so any signed-in person can read published content), but the frontend shows no Knowledge tab to curators. API and screen do not match. Harmless because only published content is returned.
3. **Low:** the same person can hold CURATOR and ADMIN (`dev-curator-admin`). The two-person rule uses user ids, so one real person with two accounts would not be caught (needs the real login).
4. **Low:** a curator sees owner answer reports. The code removes the business identity, but the question text typed by the owner is shown, and it may contain private words. Worth a look in the privacy review (BR-37).

---

## 4. System Administrator = `ADMIN`

### a. Who, sign-in, first page
- The second person who approves legal content. Role `ADMIN` (replaces the old `REVIEWER`). Token `dev-admin` (user `demo-admin`, no business). In the Docker demo: "System Administrator" in `DemoSignIn.tsx`; first page `/legal/review`.
- Outside Legal, the SRS also gives this class tenant management, role assignment and system health. Those belong to the platform team (see gap 1).

### b. Menu and pages
Tabs (`REVIEW_TABS`, `FE/config/navigation.ts`): **Home** `/legal/review`, **Sources** `/legal/review/sources`, **Audit log** `/legal/review/audit`. Other page: `/legal/review/sources/[versionId]`, and `/legal/settings`. In the sidebar the item is "Administration"; the top bar title is "Admin" (`FE/components/legal/Sidebar.tsx`, `TopNavbar.tsx`). The URLs kept the `/legal/review` prefix.

### c. Step-by-step workflow
Routes are `@Roles("ADMIN")` on `ReviewController` (`/review/...`), `ReviewTemplatesController` (`/review/templates/...`) and `AuditController` (`/review/audit`).

| # | Action (page) | API call | Database | Result |
|---|---|---|---|---|
| 1 | Home `/legal/review` shows counts | `GET /review/queue` → `ReviewService.queue()` (`BE/review/review.service.ts`) | reads `SourceVersion` in Submitted, In review, Approved, Published, and submitted templates; **drafts are never shown** | "Sources awaiting review", "Templates awaiting review" |
| 2 | **Sources** list `/legal/review/sources`: opens a submitted version | `GET /review/versions/:versionId` → `detail()` | reads the version and the live published version for comparison; a Draft is **404** | side-by-side comparison and diff |
| 3 | Opens the official PDF | `GET /review/versions/:versionId/file` → `fileLink()`, then `GET /files/:fileId?...` | `StoredFile` | a 5-minute signed link, downloaded as a file |
| 4 | **Start review** | `POST /review/versions/:versionId/start` → `start()` | `SourceVersion.status` Submitted → `In review`; history; audit role `ADMIN` | does nothing silently for your own submission |
| 5a | **Approve** (confirm dialog) | `POST /review/versions/:versionId/approve` → `approve()` | In review → `Approved`, `reviewedBy`; `ReviewDecision` (`approved`); history; audit | "Approved" and the **Publish** button |
| 5b | **Return** with a required comment | `POST /review/versions/:versionId/return` → `sendBack()` | In review or Approved → `Returned`, `comment`; `ReviewDecision` (`returned`; CHECK `ReviewDecision_return_needs_comment`) | back to the curator |
| 6 | **Publish**: chooses the effective-from date and what happens to the old version (Superseded or Archived) | `POST /review/versions/:versionId/publish` → `publish()` | one transaction: old version → Superseded/Archived with `effectiveTo`; this one → `Published` (`effectiveFrom`, `publishedAt`, `searchPending`); `LegalSource.lastReviewedAt`; `applyPublication()` updates requirements; `indexVersion()` writes `KnowledgeChunk`; `retirePassages()`; a queue job later adds embeddings (`IndexQueue.add`) | the source is live. Unique index `SourceVersion_one_published` allows only one Published version per source |
| 7 | **Archive** a published version, with a required reason | `POST /review/versions/:versionId/archive` → `archive()` | Published → `Archived`; `applyArchive()`; `retirePassages()` | removed from owners' checklists and the assistant; nothing is deleted |
| 8 | **Templates**: approve, return, archive | `GET /review/templates/:id/file`, `POST /review/templates/:id/approve`, `/return`, `/archive` (`BE/templates/templates.service.ts`) | `TemplateVersion`; approving publishes it and sets the older published one to `Superseded`; audit | template visible to owners |
| 9 | **Audit log** `/legal/review/audit` | `GET /review/audit` → `AuditService.list()` (`BE/audit/audit.service.ts`) | reads `AuditEntry`, newest first, last 500 | who, what, when, role. Evidence and action titles are replaced by "Private evidence" / "Private action", and file names are removed |

### d. Rules that apply
- **Two-person rule:** `notOwn()` in `BE/review/review.service.ts` returns **403** "You submitted this, so someone else must review it." on approve, return, publish and archive; the database refuses the same with CHECKs `SourceVersion_no_self_review`, `TemplateVersion_no_self_review`, `ReviewDecision_no_self_review`. (Test: `test/roles.e2e.test.ts`, run earlier.)
- **Status path:** approve needs `In review`, publish needs `Approved`, archive needs `Published`; a wrong state gives **409** "This version is <status>." (`changeVersion()`).
- **Publish date:** not in the future, else **400** "The effective-from date cannot be in the future." (checked against Sri Lanka's date).
- **Return** needs a comment; **archive** needs a reason; both are validated by the request schema (`BE/review/review.schemas.ts`), answer 400.
- **Audit is append only:** the database triggers refuse update, delete and truncate.
- **No business data:** every `/businesses/:id/...` route is `@Roles("OWNER")`.

### e. What an administrator may NOT do
| Attempt | Result |
|---|---|
| Approve, return, publish or archive their own submission (when they are also a curator) | **403** "You submitted this, so someone else must review it." (server) and the database CHECK refuses too |
| Any owner route, e.g. `/businesses/demo-biz-a/checklist`, `/evidence`, `/actions`, `/deadlines`, conversations | **403** "Your role does not allow this." (run earlier). The administrator **cannot read private evidence** (BR-37) |
| `GET /businesses` | **403** (run earlier) |
| Any `/curator/...` route (create or edit sources or templates, submit) | **403** (run earlier: `/curator/sources`, `/curator/templates`, `/curator/reports` all 403 for `dev-admin`) |
| Open a Draft version | **404** |
| Publish a version that is not Approved | **409** |
| No token | **401** |
| Old routes `/review/evidence/...` | **404** (removed with the evidence review) |
| Change or delete an audit entry | refused by the database trigger |

### f. Links to other roles
- **Receives from the Curator:** submitted versions and templates.
- **Hands back:** `Returned` with a comment, or `Published`. Publishing is what the Owner sees: new and changed requirements in the checklist, new statutory deadlines, a new knowledge base page, and fresh passages for the assistant.
- **Hands nothing to the Owner directly.** The Administrator cannot see the Owner's data at all.

### g. Problems and gaps
1. **Medium, SRS difference:** SRS 2.3 says the System Administrator "manages tenants, monitors system health, full administrative access". In Legal the `ADMIN` role does only content approval and the audit log. Tenant and role management and system health belong to other modules. `GET /health` exists but there is no dashboard. If the lecturer expects those in Legal, it is not built.
2. **Low:** the audit list for evidence keeps the actor, the action and the `businessId` (the row is returned with `...row` in `AuditService.list()`), only hiding titles and file names. An administrator can therefore see *that* a business uploaded evidence and when. Titles are hidden. Worth confirming with BR-37.
3. **Low:** the audit log shows only the newest 500 entries and has no filter on the server (`take: 500`).
4. **Low:** `start()` silently does nothing for your own submission instead of an error; approve then answers 403. Fine, but the message differs by step.
5. **Low:** one real person with two accounts bypasses the two-person rule (user-id based).
6. **Info:** `publish()` runs indexing for the assistant after the transaction (`IndexQueue.add`), so the assistant may need a moment to find the new text. The version shows `searchPending` until then.

---

## 5. End-to-end story: a new law reaches the Owner and the assistant

All names are fictional demo data, as the project rules require.

1. **Curator** signs in as `dev-curator`, opens `/legal/curator/sources/new`, enters "Demo Signs Act (fictional)" and uploads a PDF. → `POST /curator/sources`; `SourceVersion` v1 is `Draft`.
2. **Curator** adds a section with its official text (`PUT /curator/versions/:id/provisions`) and a requirement "Display a demo sign" with an applicability rule (for example "applies if the business sells products"), one evidence rule and a citation to the section (`POST /curator/versions/:id/requirements`). The requirement may carry a date rule such as "30 days after registration".
3. **Curator** clicks **Submit for review** → `POST /curator/versions/:id/submit`. Status `Submitted`, `submittedBy = demo-curator`. The version and its requirements are now locked.
4. **Administrator** signs in as `dev-admin`, opens `/legal/review`; the queue (`GET /review/queue`) lists the version. They open it (`GET /review/versions/:id`), download the PDF (`GET .../file`) and compare the text.
5. **Administrator** clicks **Start review**, then **Approve** (`POST .../start`, `.../approve`). If the text is wrong, **Return** with a comment sends it back to step 2.
6. **Administrator** clicks **Publish** with an effective-from date (`POST .../publish`). In one transaction the version becomes `Published`, the requirement becomes `Published`, and the text is indexed for search.
7. **Owner** signs in as `dev-owner` and opens `/legal/checklist`. `GET .../checklist` runs `ChecklistService.sync()`, which checks the business profile against the requirement's rule and **creates a new checklist item** (applicability `applies`, status `Not started`). If it did not apply, the item shows "Not applicable".
8. **Owner** sees the requirement, its citation and what evidence is asked for. If the requirement has a date rule and the business has a `registeredOn` date, `/legal/deadlines` shows a **statutory deadline with the citation** (`DeadlinesService.statutory()`); without `registeredOn`, nothing is invented.
9. **Owner** uploads evidence (`POST .../evidence`), and **confirms** the requirement (`POST .../confirm`). Nobody else checks it.
10. **Owner** asks the assistant "Do I need a sign?" (`POST .../questions`). `retrieval.ts` searches only passages of `Published` versions, finds the new section, and the answer cites "Demo Signs Act (fictional)" with its version date. Before step 6 the same question returned "Not available...".
11. **If the owner thinks the answer is wrong,** they report it (`PUT .../messages/:id/feedback`); the **Curator** sees it under `/legal/curator/reports` (without the business identity) and resolves it, possibly starting a new version (back to step 1, `POST /curator/sources/:id/versions`).

The browser tests W2 (curator submits), W3 (the administrator publishes, but not their own work) and W5/W6 (a new version is returned, then published, then found by the checklist and the assistant) in `legal-frontend/e2e/workflows.spec.ts` and `e2e-real/workflows.spec.ts` follow this same path. They passed earlier (35 with mock data, 10 against the real server).

---

## 6. Feature by role

| Feature | Owner | Curator | Administrator | Guest |
|---|---|---|---|---|
| See own businesses | Own-business-only | No (403) | No (403) | No (401) |
| Checklist (view) | Own-business-only | No | No | No |
| Confirm / reopen a requirement | Own-business-only | No | No | No |
| Upload, edit, delete own evidence | Own-business-only | No | No | No |
| Read private evidence | Own-business-only | No | No | No |
| Action plan, deadlines, reminders | Own-business-only | No | No | No |
| Ask the assistant, rate or report answers | Own-business-only | No | No | No |
| Read published knowledge base (API) | Yes | Yes (API only, no screen) | Yes (API only, no screen) | No (401) |
| Download published templates | Yes | Yes (API) | Yes (API) | No |
| Create / edit sources, requirements, templates | No | Yes | No | No |
| Submit / withdraw a version | No | Yes | No | No |
| Read owners' answer reports (no business identity) | No | Yes | No | No |
| Review queue, start, approve, return | No | No | Yes (not own work) | No |
| Publish / archive sources and templates | No | No | Yes (not own work) | No |
| Audit log | No | No | Yes | No |
| `GET /health`, signed file links | Yes | Yes | Yes | Yes (public) |

---

## 7. Check against the SRS and BRD

| Requirement | Does Legal match? | Where / note |
|---|---|---|
| **SRS 2.3 Founder / Business Owner:** full access to own tenant's data | **Yes** | `@Roles("OWNER")` on every `businesses/:id/...` controller plus `BusinessOwnerGuard` |
| **SRS 2.3 Guest:** read-only public/marketing content | **Partly.** Guests are refused (401) everywhere, with no public Legal content. Safe, but stricter than the SRS wording | gap 2.g.1 |
| **SRS 2.3 Content Curator:** admin access to the knowledge base module only | **Yes, with one departure.** Curators have access to the content module only (no business data). They cannot publish themselves | gap 3.g.1 (D1) |
| **SRS 2.3 System Administrator:** manages tenants, monitors health, full admin access | **Partly.** Content approval, publish, archive and audit log are in Legal. Tenant management, role assignment and a health dashboard are not (other modules) | gap 4.g.1 |
| **SRS 5.3 authentication for tenant data** | **Yes, with a stand-in login** | `AuthGuard`; real login via `AuthProvider` (see `integration-guide.md`) |
| **SRS 5.3 tenant isolation** | **Yes** | `BusinessOwnerGuard`, `businessId` on every business table, composite foreign keys, tests `test/security.e2e.test.ts` |
| **SRS 5.3 Curator and Administrator access-controlled separately from Owners** | **Yes** | different `@Roles` per controller; run earlier: each role is refused on the others' routes |
| **SRS 5.3 LLM endpoints rate-limited** | **Yes** | `RateLimit` (10 a minute, 100 a day); 429 |
| **BR-35 distinguish authenticated and guest users** | **Yes** | no token = 401; a user with no known role = 403 |
| **BR-36 guests only public information** | **Yes (no Legal data is public)** | only `/health` and signed file links are public |
| **BR-37 private information only for its owner** | **Yes for evidence, checklist, plans, conversations** | owner-only routes; evidence has no review role. Two small notes: the audit log shows that evidence activity happened (titles hidden), and curators read owners' reported question text |
| **BR-38 role-restricted administration for content curation and system administration** | **Yes** | `CURATOR` and `ADMIN` separated; `ADMIN` cannot edit content, `CURATOR` cannot approve |
| **SRS 5.3 TLS and encryption at rest** | **Not covered** | hosting is still undecided |

---

## 8. Final verdict (plain words)

The Legal module now has the right shape: three roles that map to three of the four SRS classes (Owner, Curator, System Administrator), and the fourth class, the Guest, is "not signed in" and gets 401 everywhere. The server, not only the screen, enforces this: three guards run on every request, the two-person rule is checked in both the code and the database, and an owner's evidence can be read by nobody except the owner.

The workflow from a Curator's draft to the Owner's checklist and the assistant works end to end and is covered by passing tests (backend 185, frontend 155, browser 35 and 10).

What is **not** perfectly aligned with the SRS wording, and should be decided or explained, in order of importance:
1. **Curators cannot publish** by themselves (the SRS says they manage the knowledge base). This was my own choice (D1) and needs the supervisor's written approval.
2. **The Administrator's tenant, role and system-health duties are not in Legal.** They belong to the platform.
3. **Guests get nothing from Legal** (the SRS says read-only public content). This is the safer choice.
4. **The login is still a stand-in**, so the frontend treats a normal production visitor as an owner until the team's login is connected (the server is protected anyway).

Smaller items to fix later: protect Swagger in production, tidy the unused statuses "In progress" and "Evidence required" on the real server, and consider hiding the business id in the audit list.

Verdict: **mostly compliant with SRS 2.3, 5.3 and BR-35 to BR-38, with three clearly named differences that need your supervisor's decision.**
