# ASARA Legal and AI Assistant blueprint

Dec 18, 2026 · @Akila

> **Change notice, 21 Dec 2026 (SRS 2.3 roles).** The Legal module now has three roles: `OWNER`, `CURATOR` and `ADMIN` (System Administrator). The `REVIEWER` role is now `ADMIN`. The `COMPLIANCE_REVIEWER` role and the whole evidence-review loop were removed to satisfy BR-37 (evidence is private to its owner): the owner confirms every requirement, and the checklist statuses `Under review` and `Needs attention` no longer exist. Where this document still says "Reviewer", "Compliance Reviewer", "evidence loop" or "accepted evidence", read the new model. Decisions D1 and D2 below are updated; see `roles-and-flows.md` and `integration-guide.md`.

## Summary

Your brief is a much bigger system than the SRS and BRD describe. The SRS and BRD give the Legal module four things: a rule-based checklist, mark-as-complete, downloadable templates and a disclaimer. They give the Assistant a grounded, cited chat, plus a Content Curator who edits knowledge documents directly. Your brief adds evidence upload, evidence review, an Administrator approval and publication workflow, an action plan, deadlines and reminders, and multiple businesses per owner. None of these appear in the SRS or BRD. **Akila accepted the recommended option for every difference on 18 Dec 2026 (section “Decisions needed”).**

The rest of the plan is ready to review: workflows, pages and routes, a shared component library, data entities, backend service boundaries and a phased roadmap. Nothing has been coded or created.

**What I read**

- Your brief (the message in this thread).
- SRS, Release 1.0, 14 pages: sections 2.5, 4.6 (REQ-LEG-1 to 4), 4.7 (REQ-ASST-1 to 7), 5 and Appendix C matter most for you.
- BRD, 37 pages: BR-23 to BR-38, BRL-01 to BRL-07, NFR-01 to NFR-23, SC-01 to SC-10.
- Your repository folder `docs/WijenayakaWMAN-legal-ai/`: the use-case diagram, `Diagrams.pdf` (use case, class, activity, 3 sequence diagrams, ERD) and `ASARA Template.pdf` (11 Figma screens).
- The team repo’s shared `frontend/src/components` (Sidebar, TopNavbar) and the Marketing screenshot you sent.

**What I could not read:** the Vercel site, because this workspace’s network blocks `vercel.app`. The plan doesn’t depend on it, because you said it doesn’t follow your flow.

**How to review:** read Scope, Conflicts and Decisions needed first. Answer each decision by commenting on the doc or replying in the thread. The workflows, pages, architecture and roadmap sections will then be adjusted to your answers.

## 1. Scope and requirements (Task 1)

Only 11 of the SRS’s functional requirements are yours: REQ-LEG-1 to 4 and REQ-ASST-1 to 7. Everything else in your brief rests on the brief alone. The table maps each feature in your brief to what the documents say, so you can see which parts the documents support and which parts are new.

### Your features against the documents

| Brief feature | SRS | BRD | Diagrams / Figma | Status |
| --- | --- | --- | --- | --- |
| A1 Compliance checklist | REQ-LEG-1 (rule-based, no LLM), REQ-LEG-2 (mark complete, track %) | BR-24 | Use case, class `LegalChecklist`, `ChecklistItem`; Figma Checklist | Supported. Status set differs (C3) |
| A2 Requirements and applicability | REQ-LEG-1, 2.5 deterministic-first rule | BR-02, BRL-02 | `LegalRequirement.applicabilityRules`, “Explain Requirement Applicability”; Figma “Why this applies to you” | Supported. Rule format undefined (G1) |
| A3 Documents and evidence | Not mentioned | Not mentioned | Not in any diagram | Brief only (C2) |
| A4 Evidence review and approval | Not mentioned | Not mentioned | Not in any diagram | Brief only (C2) |
| A5 Legal action plan | Not mentioned. REQ-DSH-3 “suggested next actions” belongs to Dashboard | BR-13 (platform-wide next actions) | “Download Legal Action Plan”, `exportActionPlan()`; Figma Export Action Plan | Partly supported as an export, not as a task tracker (C6) |
| A6 Deadlines and reminders | Not mentioned | Not mentioned | `ComplianceDeadline`, `Reminder`; activity diagram; Figma Deadlines | Supported by your diagrams only |
| A7 Content Curator | REQ-ASST-6, 5.3 RBAC | 2.3.3, BR-33, NFR-20, NFR-21 | Use case “Maintain Knowledge Documents”; Figma KB Management | Supported. No approval step (C1) |
| A8 Legal knowledge base (owner browsing) | 4.7 “curated, version-dated document base” | BR-32, BR-34 | `KnowledgeDocument` | The KB exists, but browsing it is a brief-only feature |
| A9 Source and version management | REQ-ASST-4, REQ-ASST-6 (version date, re-index) | BR-30, BR-33 | `DocumentVersion` (versionNumber, effectiveDate, contentHash) | Supported |
| A10 Review and publication workflow | Not mentioned | BR-34 “approved information” only | Use case “Review Knowledge Quality” on the Curator | Brief only (C1) |
| — Document templates | REQ-LEG-3 (Medium) | BR-24, 4.2.6 | `LegalDocument`, “Download Legal Documents” | **In the SRS but missing from your brief** (C5) |
| — Disclaimer on all legal content | REQ-LEG-4 (High) | BR-25, BRL-04, SC-09 | “Display General-Guidance Disclaimer” | Required everywhere |
| B1 Floating launcher | 3.1 “persistent or invokable chat interface” | — | Figma uses a tab, not a launcher | Supported as an idea |
| B2 Dedicated workspace | 3.1 | — | Figma AI Assistant tab (3 columns) | Supported |
| B3–B8 New, history, search, rename, archive, autosave | Not detailed | — | “View and Continue Chat History”, `AssistantConversation.save()` | History supported; search, rename and archive are brief only |
| B9 Context-aware Q&A | REQ-ASST-1, 2, 5 (streaming) | BR-27, BR-28 | Sequence “Ask the Business Assistant” | Supported |
| B10 Citations | REQ-ASST-4 (source + version date) | BR-30 | `AnswerCitation`, “Cite Source and Version Date” | Supported |
| B11 Business-specific context | — | — | `AssistantConversation` linked to `BusinessOwner`, not to the business | Brief only (C7) |
| B12 Uncertainty handling | REQ-ASST-3 explicit “not available” | BR-29, BRL-07, NFR-06 | “Return Not Available Response”; Figma “Not available” box | Supported |
| — Answer feedback / report issue | — | — | “Submit feedback about Assistant Answer”, `AnswerFeedback`; Figma “Helpful / Not helpful / Report an issue” | **In your diagrams but missing from your brief** (C5) |
| — Two LLM providers behind one interface | REQ-ASST-7 (Gemini, ChatGPT) | Assumption 6 | LLM Provider actor | Required |

### Owned by other team members

Your module only reads from these modules. It never edits them.

| Area | What Legal needs from it | Interface (to agree with the owner) |
| --- | --- | --- |
| Registration and login | Who is signed in, and their roles | Signed-in user: `userId`, `roles[]` (JWT, SRS 5.3) |
| Onboarding questionnaire / business classification | The two-axis classification and the answers that drive applicability | `BusinessClassification`: what it sells, how it earns revenue, plus any extra facts (G1) |
| Business profile | The list of the user’s businesses and the selected one | `BusinessSummary`: `businessId`, name, type, location, stage |
| Main dashboard | Shows Legal progress and next actions | Legal exposes `GET /legal/businesses/{id}/summary` for the dashboard to read |
| Tasks | May show legal actions | Decision D9 |
| Notifications / settings | Reminder delivery, email | Notification event contract (G6) |
| System administration | Assigns Curator and Reviewer roles | Roles arrive in the signed-in user |
| Products, Money, Marketing, Organization | Nothing | — |

### Gaps: information no document gives

- **G1 Applicability rules.** No document says which business facts decide whether a requirement applies (for example turnover, employee count, location, sector). It also doesn’t say what format a rule takes, or who writes it.
- **G2 Real legal content.** No document lists the Sri Lankan Acts, regulations or authorities to start with. The Figma names (VAT, EPF/ETF, Shops and Offices Act, Business Names, trade licence) must be treated as demo data until checked against official sources.
- **G3 Evidence reviewer.** No document says who reviews a business’s private evidence (see C2).
- **G4 File storage.** No document names a file storage service, size limit or allowed file types.
- **G5 Vector store, ORM, streaming transport** are all TBD in SRS Appendix C.
- **G6 Notifications.** Email provider TBD (SRS 3.4). There is no in-app notification service owned by anyone.
- **G7 Retention and deletion.** There is no data retention policy (SRS 6) and no rule for deleting evidence or conversations.
- **G8 Brand name.** The Figma says “ASARA”. The team sidebar and the Marketing screenshot say “Nova”.

## 2. Conflicts between the documents

Nine conflicts change what gets built. Each one has a decision in section 7. I have not picked a side silently. The “Plan assumes” column only shows which reading the rest of this doc is drawn on, so you can see what changes if you choose differently.

| # | Conflict | Brief says | SRS / BRD / diagrams say | Plan assumes (until you decide) |
| --- | --- | --- | --- | --- |
| C1 | Who approves legal content | A Curator drafts and submits. An Administrator or Reviewer approves and publishes. Nobody approves their own work. | A Curator can “add, update, and version-date” documents directly (REQ-ASST-6, BR-33). A System Administrator manages tenants and roles, not content (BRD 2.3.4). The use case gives “Review Knowledge Quality” to the Curator. | Brief: two-person approval. Present it as a strengthening of BR-34 (“approved information”). |
| C2 | Evidence upload and review | Owners upload evidence, Reviewers accept or return it, and only accepted evidence completes a requirement. | No evidence feature anywhere. BR-37 and BRL-03 say private business data is accessible **only to the owner**, which blocks any reviewer from seeing it. | Brief, with a role that can read evidence only when the owner submits it. This needs supervisor or client sign-off because it changes BR-37. |
| C3 | How a requirement becomes complete | 7 statuses. Completion comes only from accepted evidence. | REQ-LEG-2: the user marks an item complete themselves. | Both: a requirement that needs evidence completes on acceptance; one that needs none can be self-confirmed. |
| C4 | Where applicability data comes from | The Business Profile module provides the selected business. | Onboarding questionnaire classification, REQ-LEG-1 and REQ-QST-4. The class diagram puts `determineClassification()` on `BusinessProfile`. | One read-only `BusinessContext` contract that whoever owns these provides. |
| C5 | Features in the documents but not in the brief | Not listed | Document templates download (REQ-LEG-3), answer feedback and “report an issue” (use case, Figma), action plan PDF export (use case, Figma) | Include all three. They are cheap and examiners will look for them. |
| C6 | What the action plan is | A tracked list of actions with priority, dates, status and notes | An exportable summary document (use case, `exportActionPlan()`, Figma) | Both: a tracked list, plus an export. |
| C7 | Who a conversation belongs to | Each conversation is tied to one business | `AssistantConversation` belongs to `BusinessOwner` | Brief: a conversation has `businessId`. |
| C8 | What the assistant answers | “AI **Legal** Assistant” | “regulatory, **marketing, and business** questions” (SRS 4.7, BRD BR-27) | Legal only. Marketing knowledge content would belong to another team member. |
| C9 | Where the assistant lives | Floating launcher plus a full-page workspace | Figma: a tab inside Legal. SRS 3.1: “persistent or invokable”. | Brief: a launcher on every Legal page that opens the full workspace. A Legal tab links to the same page. |

Smaller differences that I will follow unless you object:

- The Figma puts **Knowledge Base Management** (the Curator’s screen) in the Owner’s tab bar. The plan gives the Curator and the Reviewer their own areas with their own navigation.
- The Figma shows real-looking statutory dates and requirement text (for example “EPF/ETF due 20 Oct 2026”). The plan treats all of it as labelled demo data.
- Figma deadline statuses are Overdue, Upcoming and Completed. The brief adds the statutory, internal and personal split. The plan keeps both: a type plus a computed state.

## 3. Workflows (Task 2)

The whole module runs on two loops. In the **content loop**, a Curator prepares a source, a Reviewer publishes it, and the published version feeds both the checklist and the assistant. In the **evidence loop**, an Owner submits evidence, a Reviewer accepts or returns it, and acceptance completes the requirement. The diagram under these workflows shows both loops.

### W1 Business Owner: from business selection to next steps

1. The Owner signs in through the main app. The shared sidebar shows the **current business** (from Business Profile).
2. The Owner opens **Legal**. The Legal module reads the selected `businessId`. Every request after that carries it, and the backend checks that the Owner owns it.
3. **Legal overview** shows progress, deadlines needing attention, actions due and recently updated guidance, all for this business only.
4. **Checklist.** The backend generates requirement items from *published* requirements whose applicability rules match this business’s facts. A rule that cannot be evaluated because a fact is missing shows as “Applicability unknown: tell us X”. It never shows as applicable or not applicable.
5. **Requirement detail** shows the explanation, the Act and provision (linked to the Knowledge Base version), why it applies, the required evidence, the deadline, related actions and the disclaimer.
6. **Evidence:** the Owner uploads files and adds metadata, saves a draft, then submits (W4).
7. **Action plan:** actions are suggested from gaps and the Owner can add their own. The Owner tracks status and exports a PDF.
8. **Deadlines:** the Owner views the list or calendar and sets reminders (W1a below).
9. **Knowledge Base:** the Owner searches and reads published sources.
10. **Assistant:** the Owner asks questions from the launcher on any Legal page (W7).
11. **Switching business** in the sidebar clears all cached Legal data, reloads for the new `businessId`, and starts the assistant on that business’s conversations.

**W1a Deadlines and reminders**

1. A **statutory** deadline is created only from a published requirement that carries a date rule with a citation. The Owner cannot edit its source date.
2. An **internal** deadline is set by the Owner or an authorised user, and can be linked to a requirement or action.
3. A **personal reminder** belongs to the Owner and points at a deadline, action or requirement. It has a remind-at time and channels (in-app, email).
4. A deadline’s state is computed, never stored: Upcoming (within 30 days), Due today, Overdue, Done, Later.
5. A scheduler sends due reminders through the notification service when that service exists. Until then they show in-app only.

### W2 Content Curator: preparing a legal source

1. Create a **source record** with its title, type (Act, regulation, rule, gazette, circular, guidance), issuing authority, official reference number, official URL, enactment date and effective date.
2. Upload the official file (PDF). Extracted text is shown for checking where extraction worked.
3. Build the **structure**: Parts, chapters, sections and provisions, each with its official number and text.
4. Link provisions to **requirements**: write the requirement’s plain-language explanation, applicability rule, required evidence and any date rule, all cited to provisions.
5. Save as a **draft version**. Every save adds a revision to the history.
6. **Submit for review.** The version locks and the Curator can no longer edit it.
7. If the version is **returned**, the Curator reads the comments, edits, and resubmits as a new revision of the same version.
8. To amend a published source, the Curator starts a **new version** from it. The published version stays live until the new one is published.

### W3 Administrator / Reviewer: approving a legal source

1. The review queue lists submitted versions. The Reviewer’s own submissions are hidden and blocked.
2. The Reviewer compares the version with the official file and with the previous published version (diff).
3. They **Approve** or **Return** with comments. Comments are required on Return.
4. **Publish** an approved version: set the effective-from date and choose what happens to the old version (superseded, or archived).
5. Publishing writes an audit entry, makes the version visible in the Knowledge Base and triggers re-indexing (W6).
6. The Reviewer can unpublish or archive, with a required reason. Nothing is deleted.

### W4 Evidence review

1. The Owner creates evidence for a requirement in **Draft**: file, title, description, reference number, issue date, expiry date and category.
2. **Submit** moves it to **Submitted** and records a timestamp. Drafts are never visible to Reviewers.
3. A Reviewer opens it, which moves it to **Under review**.
4. **Accept** moves it to **Accepted**, and the requirement becomes **Completed** if all the evidence it needs is accepted. **Return** (with required comments) moves it to **Returned**, the requirement becomes **Needs attention**, and an action is suggested.
5. The Owner corrects the evidence and resubmits. This creates a new version. The old one becomes **Replaced**, and its history and comments are kept.
6. Accepted evidence with an expiry date creates an internal deadline and a reminder before expiry.
7. The interface never says “legally approved” or “compliant”. It says “Accepted by Nova reviewer”.

### W5 Legal source publication: version states

Draft, then Submitted, then In review, then either Approved or Returned (back to Draft). Approved leads to Published, and a Published version later becomes Superseded or Archived. Only one version of a source can be Published at a time.

### W6 Knowledge Base update

1. Publishing a version starts a background job (SRS: Redis queue).
2. The job splits the provisions into passages, keeping source, version, provision number and effective date on each one.
3. It creates embeddings (an AI step that turns text into numbers so similar passages can be found) and stores them in the vector store.
4. It marks the previous version’s passages as not current. The assistant only retrieves current, published passages.
5. Checklist items that cite a changed provision are flagged “Guidance updated” for affected businesses.
6. If the job fails, the version still shows in the Knowledge Base, flagged “not yet searchable by assistant”, and the Curator and Reviewer are told.

### W7 Assistant question answering

1. The Owner opens the launcher or the workspace. The active `businessId` is shown in the header.
2. They ask a question. The message is saved at once (autosave).
3. The backend checks ownership and loads the **business context**: classification facts and checklist status. It never loads evidence files.
4. It **retrieves** passages from published, current knowledge only.
5. If no passage passes the relevance threshold, it returns the explicit **Not available** answer and does not call the LLM (REQ-ASST-3).
6. Otherwise the LLM is told to answer only from those passages, with numbered citations.
7. The answer **streams** to the screen. Each citation shows the Act, provision, version and version date, and links to the Knowledge Base.
8. The backend checks that every citation matches a retrieved passage. If one doesn’t, it removes it and adds an uncertainty note.
9. Every answer shows the general-guidance disclaimer. The Owner can rate it or report an issue, and reports go to the Curator queue.
10. The conversation gets a title automatically. The Owner can rename, search, archive or start a new one.

*Diagram: Only published content and accepted evidence count (content loop and evidence loop · two reviewer gates)*

A Reviewer stands between every draft and anything an Owner relies on. Unpublished sources never reach the checklist or the assistant, and unaccepted evidence never completes a requirement.

## 4. Pages, routes and components (Task 3)

There are three role areas under `/legal`. The Owner area appears as **Legal** in the shared sidebar. The Curator and Reviewer areas appear only for those roles. Every Owner route uses the business selected in the sidebar, so there is no `businessId` in the URL. The backend still checks it on every call.

### Business Owner pages

Inside Legal, the tab bar is: Overview · Checklist · Evidence · Action plan · Deadlines · Knowledge base · Assistant.

| Route | Page | Main contents | Links to |
| --- | --- | --- | --- |
| `/legal` | Legal overview | 4 stat cards (requirements done, outstanding, deadlines in 30 days, overdue actions), progress by category, deadlines needing attention, evidence returned, recently updated guidance, “Ask the assistant” card | Every other tab |
| `/legal/checklist` | Compliance checklist | Category chips, status filter, search, progress bar, grouped list, “Applicability unknown” group, export | Requirement detail |
| `/legal/checklist/[requirementId]` | Requirement detail | Explanation, why it applies, Act and provision chip, required evidence list with status, deadline, related actions, history, disclaimer, “Ask about this” | KB provision, evidence upload, action, deadline, assistant (with this requirement as context) |
| `/legal/evidence` | Evidence library | Table of all evidence for the business: status, requirement, expiry; filters | Evidence detail |
| `/legal/evidence/new?requirement=` | Upload evidence | File drop, metadata form, Save draft / Submit | Detail |
| `/legal/evidence/[evidenceId]` | Evidence detail | File preview, metadata, status timeline, reviewer comments, versions, Replace / Resubmit / Withdraw | Requirement |
| `/legal/action-plan` | Action plan | Board or list by status, priority and due, “why this is urgent” reason, add or edit action, Export PDF | Requirement, evidence, deadline |
| `/legal/action-plan/export` | Export preview | Sections to include, preview, Download PDF / Print | — |
| `/legal/deadlines` | Deadlines | List and calendar toggle; filter by type, state and category; add internal deadline; reminders panel | Requirement, action |
| `/legal/knowledge` | Knowledge base home | Search, browse by category and authority, recently updated | Source |
| `/legal/knowledge/[sourceId]` | Source detail | Metadata, status badge (Current, Amended, Archived), table of contents, version picker | Provision |
| `/legal/knowledge/[sourceId]/provisions/[provisionId]` | Provision reader | Provision text, previous and next, related provisions, “requirements that cite this” | Requirement |
| `/legal/templates` | Document templates | Templates for this business type, version date, download | — |
| `/legal/assistant` | Assistant workspace | Left: new, search, history (active and archived). Centre: messages, composer, disclaimer. Right: sources panel and business context card | KB provision from a citation |
| `/legal/assistant/[conversationId]` | One conversation | Same layout | — |

### Content Curator pages

| Route | Page | Main contents |
| --- | --- | --- |
| `/legal/curator` | Curator home | My drafts, returned to me, awaiting review, issue reports, stale sources (not reviewed in 12 months) |
| `/legal/curator/sources` | Sources list | Table: title, type, authority, live version, draft status, last reviewed |
| `/legal/curator/sources/new` | New source | Metadata form and file upload |
| `/legal/curator/sources/[sourceId]` | Source workspace | Tabs: Details · Structure (provision tree editor) · Requirements · Versions · History |
| `/legal/curator/sources/[sourceId]/versions/[versionId]` | Version editor | Extracted text beside the structure, edit provisions, Submit for review |
| `/legal/curator/requirements/[requirementId]` | Requirement editor | Explanation, category, applicability rule builder, required evidence, date rule, cited provisions |
| `/legal/curator/templates` | Template manager | Upload templates and add versions |
| `/legal/curator/reports` | Answer issue reports | Owner reports on assistant answers, resolve |

### Reviewer / Administrator pages

| Route | Page | Main contents |
| --- | --- | --- |
| `/legal/review` | Review home | Counts: sources awaiting review, evidence awaiting review |
| `/legal/review/sources` | Source review queue | Submitted versions; your own are greyed out with “You submitted this” |
| `/legal/review/sources/[versionId]` | Source review | Official file, the version, diff with live version, Approve / Return with comments, Publish |
| `/legal/review/evidence` | Evidence review queue | Submitted evidence that this reviewer is allowed to see (D2) |
| `/legal/review/evidence/[evidenceId]` | Evidence review | File, metadata, the requirement’s evidence rule, Accept / Return with comments |
| `/legal/review/audit` | Audit log | Filter by actor, entity and action; read only |

### Shared across pages

- **Assistant launcher:** a circular button you can drag, on every Owner page except the workspace. It remembers its position. Clicking it opens `/legal/assistant`, carrying the current page as context.
- **Business switch:** when the business changes, show a short “Switched to X” toast and go back to the Legal overview.
- **Disclaimer banner** on the Legal overview, requirement detail, KB pages and every assistant answer.
- **Demo data ribbon** on any record marked `isDemo`.

### Reusable components

| Group | Components |
| --- | --- |
| Layout | `LegalShell` (uses the team Sidebar + TopNavbar), `PageHeader`, `TabNav`, `RoleGate`, `SplitPane`, `EmptyState`, `ErrorState`, `LoadingSkeleton` |
| Data display | `Card`, `StatCard`, `ProgressBar`, `ProgressRing`, `DataTable` (sort, paginate), `KeyValueList`, `Timeline`, `CalendarMonth`, `DiffView` |
| Status | `StatusBadge` (one colour map for every status set), `DeadlineChip` (Overdue / Due in N days), `PriorityTag`, `SourceStatusBadge`, `DemoRibbon`, `Disclaimer` |
| Input | `TextField`, `TextArea` (with counter), `Select`, `DatePicker`, `Checkbox`, `Toggle`, `SearchInput`, `FilterChips`, `FileDropzone` (type and size checks, progress), `FormSection`, `RuleBuilder` (Curator) |
| Overlays | `Modal`, `ConfirmDialog` (for every destructive action, NFR-17), `Drawer`, `Toast`, `Tooltip`, `Popover` |
| Review | `ReviewPanel` (Approve / Return + comment), `CommentThread`, `VersionHistory`, `AuditList` |
| Legal content | `CitationChip`, `ProvisionViewer`, `SourceMetaCard`, `RequirementCard`, `EvidenceCard`, `ActionItem` |
| Assistant | `AssistantLauncher`, `ConversationList`, `ConversationItem` (rename, archive menu), `MessageList`, `MessageBubble`, `StreamingText`, `CitationList`, `NotAvailableCard`, `UncertaintyNote`, `Composer`, `FeedbackBar`, `BusinessContextCard` |

The main interactions are: save a draft, submit, return with comments, resubmit, publish, rename and archive conversations, drag the launcher, toggle list and calendar, filter and search, upload with progress, export PDF, and confirm before any delete, withdraw or archive.

## 5. Architecture (Task 4)

The SRS already fixes the stack (section 2.5), so the plan follows it. The frontend is **Next.js with TypeScript and Tailwind**, matching your teammates (Next 16, React 19, Tailwind 4). The backend is **NestJS** with Zod, Swagger, PostgreSQL, Redis, LangChain and the Vercel AI SDK, with Gemini and OpenAI as LLM providers. The key idea for a beginner: **pages never fetch data directly**. They call a typed *service* (for example `evidenceService.submit(id)`). During frontend work that service returns realistic mock data. When the backend exists, we swap in an HTTP version with the same function names. Pages don’t change.

*Diagram: Pages talk only to typed services, so mock data can be swapped for the real API (frontend, backend and stores · Release 1)*

The backend checks business ownership on every call, even though the frontend already scopes everything to the selected business.

### Frontend layers

| Layer | Folder | Job |
| --- | --- | --- |
| Routes | `src/app/legal/...` | One folder per route in section 4. Pages stay thin. |
| Features | `src/features/{checklist,evidence,action-plan,deadlines,knowledge,assistant,curator,review}` | Feature components, hooks and forms |
| Design system | `src/components/ui`, `src/components/legal` | Reusable components from section 4 |
| Services | `src/services/*.service.ts` + `src/services/mock/*` + `src/services/http/*` | The contract the backend must satisfy. Mock and HTTP versions are switched by one environment setting. |
| Types | `src/types/*.ts` | Entities and request and response shapes. Later these become Zod schemas shared with the backend. |
| Context | `src/context/BusinessContext`, `AuthContext` | The selected business and the user’s roles. Mocked until teammates’ modules connect. |
| Data fetching | TanStack Query (recommended, D7) | Caching, loading and error states, refetch on business switch |
| Forms | React Hook Form + Zod | Validation shared with the backend |

### Data entities

Every entity has a UUID `id`, `createdAt`, `updatedAt` and `createdBy`. Every business-owned row has a `businessId`.

| Entity | Owned by | Key fields | Notes |
| --- | --- | --- | --- |
| `LegalSource` | Platform | title, type, authority, officialRef, officialUrl, category | One per Act or regulation |
| `SourceVersion` | Platform | sourceId, versionNo, status, effectiveFrom, effectiveTo, fileId, contentHash, submittedBy, reviewedBy, publishedAt | W5 states. Only one Published per source. |
| `Provision` | Platform | versionId, parentId, kind (part, chapter, section, subsection), number, heading, text, order | A tree |
| `LegalRequirement` | Platform | code, title, category, explanation, applicabilityRule (JSON), evidenceRules, dateRule, status, isDemo | Versioned with its source |
| `RequirementCitation` | Platform | requirementId, provisionId | Many-to-many |
| `BusinessContext` | **Teammates** (read only) | businessId, ownerId, classification, facts | Received, not stored by Legal (except a snapshot on each checklist run) |
| `ChecklistItem` | Business | businessId, requirementId, status, applicability (applies, unknown, n/a), reasonText, completedAt | Generated, never typed by the Owner |
| `Evidence` | Business | businessId, checklistItemId, title, description, category, referenceNo, issueDate, expiryDate, status, currentVersionId | Private |
| `EvidenceVersion` | Business | evidenceId, fileId, versionNo, submittedAt | Replacement history |
| `ReviewDecision` | Shared | targetType (sourceVersion, evidence), targetId, reviewerId, decision, comment, decidedAt | One table for both review flows |
| `StoredFile` | Shared | storageKey, mimeType, sizeBytes, sha256, visibility (private, public) | Files never sit in the database |
| `LegalAction` | Business | businessId, title, description, origin (gap, returned evidence, deadline, manual), requirementId, evidenceId, priority, startDate, dueDate, status, notes, completedAt |  |
| `Deadline` | Business | businessId, type (statutory, internal), title, dueDate, requirementId, actionId, citationId | Statutory only from a dateRule |
| `Reminder` | User + business | businessId, userId, targetType, targetId, remindAt, channels, status | Personal |
| `DocumentTemplate` + `TemplateVersion` | Platform | title, businessTypes, fileId, versionDate | REQ-LEG-3 |
| `KnowledgeChunk` | Platform | versionId, provisionId, text, embedding, isCurrent | For the assistant only |
| `Conversation` | Business | businessId, userId, title, archivedAt, lastMessageAt | C7 |
| `Message` | Business | conversationId, role, content, status (streaming, done, failed, not\_available), modelUsed |  |
| `MessageCitation` | Business | messageId, chunkId, versionId, provisionId, label | Points at exact versions |
| `AnswerFeedback` | Business | messageId, rating, issueType, comment, status | Goes to the Curator queue |
| `AuditEntry` | Shared | actorId, role, action, entityType, entityId, businessId, before, after, at | Append-only |

### Backend service boundaries (NestJS modules)

| Module | Responsibility | Example endpoints |
| --- | --- | --- |
| `business-context` | Reads the selected business from teammates’ modules and checks ownership | internal only |
| `legal-sources` | Sources, versions, provisions, workflow states | `POST /legal/sources`, `POST /legal/source-versions/{id}/submit` |
| `legal-review` | Approve, return and publish for sources and evidence. Blocks self-approval. | `POST /legal/reviews` |
| `requirements` | Requirements, applicability engine, checklist generation (deterministic, REQ-LEG-1) | `GET /legal/businesses/{id}/checklist` |
| `evidence` | Evidence, versions, file upload URLs | `POST /legal/businesses/{id}/evidence` |
| `actions-deadlines` | Actions, deadlines, reminders, scheduler | `GET /legal/businesses/{id}/deadlines` |
| `files` | Private storage, signed download links, virus and type checks | internal |
| `knowledge` | Published KB reads, search, templates, indexing jobs | `GET /legal/knowledge/search?q=` |
| `assistant` | Conversations, RAG pipeline, LLM provider interface, streaming, feedback | `POST /legal/businesses/{id}/conversations/{cid}/messages` (stream) |
| `audit` | Writes and reads the audit log | `GET /legal/audit` |

These endpoint names are placeholders that show the boundaries. They are not API contracts. The real contracts get written during the frontend phases, as typed services, and are then frozen into an OpenAPI file before backend work starts.

### Rules the architecture enforces

- **Isolation:** every business-owned query filters by `businessId`, and the user must own it. This is checked in a NestJS guard and tested with two businesses.
- **Private files:** evidence files go in private storage and are reached only through short-lived signed links. They are never indexed for the assistant.
- **Separation of duties:** the reviewer of a source version must not be its submitter. This is checked on the server, not only hidden in the interface.
- **No invented law:** the assistant answers only from retrieved published passages. There is a relevance threshold, a citation check, the Not available path and an LLM temperature near 0.
- **Audit:** every status change, review, publish, upload and role-sensitive read is written to `AuditEntry`.

## 6. Roadmap (Task 5)

There are 12 frontend phases (F0 to F11) and 9 backend phases (B1 to B9). Each phase ends with you reviewing and approving it before the next one starts. The backend phases cover all 18 steps in your brief. The order puts the shared pieces first (design system, types and mock services), so every feature page after that is built the same way.

### Frontend

| Phase | What gets built | Why | Depends on | Output | How to test | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| F0 | Decisions answered; create the Next.js app in your project folder; Git, ESLint, Prettier, folder structure | Nothing else can start without it | Section 7 answers | An empty app that runs at `localhost:3000/legal` | `npm run dev`, `npm run lint` | You can run it on your PC |
| F1 | Design tokens copied from the team look (greens, radius, Sidebar, TopNavbar), UI components, `LegalShell`, tab bar, dev-only role switcher and business switcher | Every page reuses these | F0 | A `/legal/dev/components` gallery page | Visual check at 375, 768 and 1440 px; keyboard tab-through | Gallery approved by you |
| F2 | All TypeScript types, mock services with two demo businesses (every record labelled demo), `BusinessContext`, TanStack Query | Lets pages run on realistic data now and real data later | F1 | `src/types`, `src/services` | Unit tests (Vitest): business A’s data never appears for business B | Tests pass; types reviewed |
| F3 | Legal overview, checklist, requirement detail | The core Owner flow | F2 | 3 pages | Click-through of W1 steps 3 to 5; filters and search work | You approve the flow |
| F4 | Evidence: upload, draft, submit, detail, versions, returned state | W4 from the Owner side | F3 | 4 pages | Draft is not submitted; returned shows comments; resubmit creates a version | All 8 evidence rules in your brief hold in the mock |
| F5 | Action plan and PDF export | W1 step 7 | F3, F4 | 2 pages | Urgency reason shown; export contains the chosen sections | Approved |
| F6 | Deadlines list and calendar, reminders | W1a | F3 | 1 page and modals | Statutory dates cannot be edited; overdue is computed | Approved |
| F7 | Knowledge base, provision reader, templates | Owner reading | F2 | 4 pages | Only published versions appear; version picker works | Approved |
| F8 | Assistant: launcher, workspace, history, search, rename, archive, mock streaming, citations, Not available, feedback | W7 | F7 (citations link to KB) | Launcher and 2 routes | Switching business switches the history; Not available looks distinct (NFR-06) | Approved |
| F9 | Curator workspace | W2 | F7 | 8 pages | Submit locks the version; a returned version shows comments | Approved |
| F10 | Reviewer workspace and audit log | W3, W4 reviewer side | F4, F9 | 6 pages | Own submission cannot be approved; Return requires a comment | Approved |
| F11 | Accessibility pass, loading, empty and error states everywhere, Playwright tests for W1 to W7, **API contract written as OpenAPI** | Locks the contract before the backend | F3 to F10 | Test report and `openapi.yaml` | `npx playwright test` | Contract approved = frontend done |

### Backend

| Phase | What gets built | Covers brief steps | How to test | Done when |
| --- | --- | --- | --- | --- |
| B1 | NestJS project, Docker Desktop with PostgreSQL and Redis, config, Swagger | 1, 2 | `GET /health`, Swagger page opens | Runs on your PC |
| B2 | ORM schema for every entity, migrations, demo seed | 3, 4, 5 | Migrate an empty DB, seed, inspect it | Schema reviewed |
| B3 | Auth integration (team JWT or a temporary stub), roles guard, business ownership guard | 6, 7, 8 | Tests: wrong business gives 403; Curator cannot read evidence | Isolation tests pass |
| B4 | Sources, versions, provisions, review, publish, audit | 11, 12 | Self-approval is rejected; publish supersedes the old version | Workflow tests pass |
| B5 | Requirements and the checklist engine (deterministic) | part of 9 | Unit tests per rule: applies, not applicable, unknown | Tests pass |
| B6 | Evidence, file storage, evidence review | 10 | Uploads stay private; signed link expires; accept completes the item | Tests pass |
| B7 | Actions, deadlines, reminders, scheduler | part of 9 | Overdue logic; a reminder fires once | Tests pass |
| B8 | Indexing jobs, retrieval, LLM provider interface (Gemini, OpenAI), streaming, citation check | 13, 14 | Grounding tests: known question gives a correct citation; an unknown one gives Not available (SRS 5.4) | Tests pass |
| B9 | Swap frontend services to HTTP, full end-to-end tests, security checks, deployment | 15, 16, 17, 18 | Playwright against the real API; OWASP checklist | Deployed demo |

## 7. Decisions needed (Task 6)

Akila accepted the recommended option for all 14 decisions on 18 Dec 2026. The last column is now the decision the build follows. The blueprint, `CLAUDE.md` and the prompts in section 8 all follow these decisions. BRD 6.6 still says scope changes need stakeholder approval, so D1 to D4 should be shown to the supervisor and Nova Solutions.

| # | Question | Options | Decision (accepted 18 Dec 2026) |
| --- | --- | --- | --- |
| D1 | Should a second person approve legal content before it is published? (C1) | **A** Curator submits, System Administrator approves and publishes, no self-approval. (Chosen; Reviewer renamed ADMIN on 21 Dec 2026.) **B** Curator publishes directly, as the SRS says. | **A.** It is safer, and it matches BR-34’s “approved information”. It adds about 6 pages. |
| D2 | Who may see a business’s private evidence, and does evidence review stay in scope? (C2, G3) | **A** (not built, removed 21 Dec 2026) A separate “Compliance Reviewer” role sees evidence only after the Owner submits it, and every view is logged. **B** Evidence is stored privately and the Owner confirms requirements themselves, with no review. **C** Drop evidence from Release 1. | **A**, but only if your supervisor agrees to amend BR-37. Otherwise **B**. |
| D3 | How does a requirement become Completed? (C3) | **A** Accepted evidence if the requirement needs evidence; otherwise the Owner confirms it. **B** Accepted evidence only. **C** The Owner marks it complete (SRS). | **A** |
| D4 | Which teammate provides the selected business and its classification, and will they agree the `BusinessContext` contract? (C4) | Name the teammate (onboarding, Business Profile, or both) | Agree a one-page contract with them in F2 |
| D5 | Add document templates, answer feedback and action plan PDF export? (C5) | Yes / No for each | Yes to all three |
| D6 | Does the assistant answer only legal questions? (C8) | **A** Legal only. **B** Legal plus other modules’ curated content later. | **A** now, and design the retrieval so B can be added |
| D7 | Frontend tools: TanStack Query, React Hook Form + Zod, Vitest, Playwright? | Accept / change | Accept |
| D8 | Where does the code live? | **A** `C:\Users\TUF\Asara\legal-frontend` and `\legal-backend` in one Git repo of your own, then copied into the team repo. **B** Clone the team repo into `C:\Users\TUF\Asara` and add `legal-frontend/` and `legal-backend/` folders, like your teammates’ `marketing-frontend/`. | **B.** It is one Git history, your teammates see your work, and merging later is simpler. |
| D9 | Should legal actions also appear in the team’s Tasks module? | Yes (Legal exposes an endpoint) / No | Yes, read-only, later |
| D10 | What is the product name in the interface: ASARA or Nova? (G8) | ASARA / Nova | **Nova** (decided 19 Dec 2026), kept in one constant |
| D11 | Backend choices left TBD in the SRS (G4, G5) | ORM: Prisma or TypeORM. Vector store: pgvector or a separate vector DB. Streaming: SSE or WebSocket. Files: local disk in dev, then S3-compatible storage. | Prisma, pgvector, SSE, local disk then S3-compatible |
| D12 | Who supplies and checks real Sri Lankan legal sources? (G2) | You / Nova Solutions (BRD 2.1 says they review Legal content) / both | Build only on labelled demo data until Nova Solutions confirms a source list |
| D13 | Reminder delivery for Release 1 (G6) | In-app only / in-app and email | In-app only. Email comes when the team picks a provider. |
| D14 | Shared Sidebar and TopNavbar: import the team files, or copy their look into your own shell? | Import / Copy look | Copy the look into `LegalShell` now (the team Sidebar is static, with no links or active state). Merge later. |

Accepted decisions that needed one more fact (D10 is now settled). None of them blocks Phases F0 or F1.

- [x] **D2:** resolved on 21 Dec 2026 by choosing option B: no evidence review, so no supervisor sign-off is needed.
- [ ] **D4:** name the teammate who provides the selected business and classification, and agree the `BusinessContext` contract. Needed in F2.
- [x] **D10:** the name is **Nova** (decided 19 Dec 2026). It lives in one constant.

Also confirm two smaller points:

- Business Owners can own several businesses. Your class diagram already shows one owner with zero or more `BusinessProfile`s, so the plan treats this as confirmed.
- Status lists: checklist (7), evidence (6), action (4) exactly as your brief lists them.

## 8. Using Claude Code in VS Code

The most effective setup is a **`CLAUDE.md` file** at the root of your copy of the team repo, plus this blueprint saved in your docs folder. Claude Code reads `CLAUDE.md` automatically at the start of every session. You then send one short prompt per phase. `CLAUDE.md` starts with a scope note, so a teammate using Claude Code elsewhere in the repo is told to ignore it. The decisions from section 7 are already written into it.

### Phase F0 steps (Windows PowerShell)

1. **Check your tools.** Run `node -v` (Next.js 16 needs 20.9 or newer), `npm -v` and `git --version`. If any is missing, install Node.js LTS from nodejs.org or Git from git-scm.com, then close and reopen PowerShell. Install the Claude Code extension in VS Code.
2. **Check the folder is empty.** Run `cd C:\Users\TUF\Asara`, then `Get-ChildItem -Force`. It should print nothing. If it lists files, stop and tell me what is there.
3. **Copy the team repo into it.** Run `git clone https://github.com/ASARA-IT07/STARTUP-BUSINESS-PLANNING-GUIDANCE-PLATFORM.git .` The final dot means “into this folder”. Your teammates’ folders appear, along with your existing `docs\WijenayakaWMAN-legal-ai\`.
4. **Make your own branch** so your work never lands on `main` by accident. Run `git checkout -b feature/legal-frontend`.
5. **Add the documents.** Save `blueprint.md`, and the SRS and BRD PDFs renamed to `SRS.pdf` and `BRD.pdf`, into `C:\Users\TUF\Asara\docs\WijenayakaWMAN-legal-ai\`.
6. **Add the rules file.** Save `CLAUDE.md` as `C:\Users\TUF\Asara\CLAUDE.md`.
7. **Open VS Code** by running `code .` Open Claude Code and paste the Phase F0 prompt below. Check its 10-line summary, then reply `go`.
8. **Test F0.** Run `cd C:\Users\TUF\Asara\legal-frontend`, then `npm run dev`, and open http://localhost:3000/legal. You should see “ASARA Legal — Phase F0”. Press Ctrl+C to stop the server, then run `npm run lint`. It should report no errors.
9. **Save your work.** Run `cd C:\Users\TUF\Asara`, then `git add CLAUDE.md legal-frontend docs/WijenayakaWMAN-legal-ai`, then `git commit -m "Legal F0: set up legal-frontend"`. Push with `git push -u origin feature/legal-frontend` only when you’re ready to share it.
10. **Tell me what you saw** in step 8, including any error text, and we move on to F1 (design system and Legal shell).

### `CLAUDE.md` (paste as the whole file)

```markdown
# ASARA Legal — rules for Claude Code

> Scope of this file: these rules are for the Legal module only — the folders `legal-frontend/`, `legal-backend/` and `docs/WijenayakaWMAN-legal-ai/`, owned by Akila. If you are working in any other folder of this team repository, ignore this file.

## Who I am
I am Akila, a beginner developer. I own ONLY the Legal Documentation & Compliance module and the AI Legal Assistant of the ASARA platform (team project, University of Moratuwa, client Nova Solutions). Act as my senior architect and technical mentor, not just a code generator.

## Source of truth (read before any work)
- docs/WijenayakaWMAN-legal-ai/blueprint.md — approved scope, workflows, routes, entities, roadmap and decisions D1–D14 (section 7, accepted 18 Dec 2026).
- docs/WijenayakaWMAN-legal-ai/SRS.pdf and BRD.pdf — whole-platform requirements; only REQ-LEG-*, REQ-ASST-*, BR-23..BR-38 are mine.
- If the blueprint, SRS and BRD disagree, STOP and ask me. Never choose silently.

## Not mine — never build or edit
Login/registration, user accounts, business profile editing, onboarding questionnaire, main dashboard, tasks, products & services, money, marketing, organization. Never change files in frontend/, MendisMMSS-frontend/, marketing-frontend/ or other teammates' folders. I only READ the selected business and roles through a BusinessContext interface (mocked until teammates connect).

## Decisions already made (blueprint section 7)
- D1 Legal sources: Curator drafts and submits; a System Administrator (ADMIN, formerly Reviewer) approves and publishes; nobody approves their own submission.
- D2 Evidence: there is no evidence review. Evidence is private to the Owner, who confirms requirements themselves. The COMPLIANCE_REVIEWER role and the EVIDENCE_REVIEW setting were removed on 21 Dec 2026 to satisfy BR-37 and SRS 2.3.
- D3 Completion: a requirement that needs evidence completes only when its evidence is accepted; one that needs no evidence is confirmed by the Owner.
- D4 BusinessContext comes from teammates (teammate still to be named); agree the contract in Phase F2.
- D5 Include document templates, answer feedback / report issue, and action plan PDF export.
- D6 Assistant answers legal questions only; keep retrieval generic so other curated content can be added later.
- D7 TanStack Query, React Hook Form + Zod, Vitest, Playwright.
- D8 Code lives in this team repo: legal-frontend/ and legal-backend/ at the repo root, on branch feature/legal-frontend (then feature/legal-backend).
- D9 Legal actions will later be exposed read-only to the team Tasks module.
- D10 Product name is "Nova" (decided 19 Dec 2026): keep it in ONE constant (src/config/brand.ts).
- D11 Prisma, PostgreSQL + pgvector, SSE streaming, local disk storage in dev then S3-compatible storage.
- D12 Labelled demo legal content only, until Nova Solutions confirms official sources.
- D13 Reminders are in-app only for Release 1.
- D14 Copy the team look (Sidebar, TopNavbar) into our own LegalShell; do not import or edit the team files.

## Stack
- Frontend: legal-frontend/ — Next.js (App Router, src/ folder) + TypeScript + Tailwind CSS 4 + ESLint, lucide-react icons. Match the team look: greens #2F6B4F / #739472 / #436E58, sidebar background #F4F4F2, rounded-xl cards, left sidebar with a CURRENT BUSINESS card, white top bar with profile and bell buttons.
- Backend (later): legal-backend/ — NestJS, Zod, Swagger/OpenAPI, PostgreSQL + Prisma + pgvector, Redis, LangChain, Vercel AI SDK, Gemini + OpenAI behind one interface.

## Architecture rules
- Pages never fetch directly. They call typed services in src/services/*.service.ts. Mock implementations live in src/services/mock, HTTP ones in src/services/http, switched by NEXT_PUBLIC_API_MODE=mock|http.
- Every business-owned record has businessId. Every service call takes businessId. Switching business clears cached data. Never show one business's data under another.
- Roles (SRS 2.3): OWNER, CURATOR, ADMIN. A guest has no Legal role (401). Curators and administrators never see private evidence. Nobody approves their own source submission.
- Status sets exactly as in the blueprint (checklist 7, evidence 6, action 4, source version W5).
- Uploading or saving a draft never completes a requirement.
- Statutory deadlines only come from a published requirement's dateRule with a citation. Never invent dates.
- Never invent Sri Lankan laws, sections, authorities, dates or citations. All sample legal content is fictional, has isDemo: true, and shows a visible "Demo data" label.
- The assistant answers only from published sources, always cites source + version date, shows an explicit "Not available" state, and always shows the general-guidance disclaimer. It never says a business is "compliant" or that evidence is "legally approved".
- Every destructive action uses a confirm dialog. Every page has loading, empty and error states. Responsive at 375 / 768 / 1440 px. Keyboard accessible, visible focus, labelled inputs.
- Record every data shape and service function the backend must implement in docs/WijenayakaWMAN-legal-ai/api-contract.md as you go.

## How to work with me
1. Work on ONE roadmap phase at a time (blueprint section 6). Never start the next phase until I say "approved".
2. Before coding: explain what we are building and why, list every file you will create or change, then wait for my OK.
3. Keep changes small and related. Do not touch unrelated files.
4. Give Windows PowerShell commands, and say which folder to run them in.
5. Explain the purpose of each important file in plain words. Do not assume I know a concept — explain it briefly.
6. After coding: tell me exactly how to run it and how to test it by hand, and run lint, type check and tests yourself.
7. Never say something is tested if you only read the code. Say "inspected, not run" when that is the case.
8. When an error happens, explain the cause in plain words before fixing it.
9. Keep docs/WijenayakaWMAN-legal-ai/progress.md updated: completed, in progress, remaining, open questions.
10. Suggest a git commit (with a clear message) at the end of each step, but never push without asking me.
11. If something important is unclear, ask me a clear question with the options and your recommendation.
```

### First prompt (Phase F0)

```text
Read CLAUDE.md and docs/WijenayakaWMAN-legal-ai/blueprint.md fully. Then:
1. Summarise in 10 lines what my module is and what it is not, so I can confirm you understood.
2. Confirm the decisions D1 to D14 you will follow, and list the two still-open facts (D2 supervisor confirmation, D4 teammate name).
3. Propose Phase F0 only (blueprint section 6):
   - the exact PowerShell command to create legal-frontend at the repo root with Next.js + TypeScript + Tailwind + ESLint, App Router, src/ folder, import alias @/*;
   - the empty folder structure from blueprint section 5 (app/legal, features, components/ui, components/legal, services/mock, services/http, types, context, config);
   - a placeholder /legal page that says "ASARA Legal — Phase F0";
   - docs/WijenayakaWMAN-legal-ai/progress.md and api-contract.md.
   Explain each command and each file in plain words.
Do not run anything or create files until I reply "go".
```

### Prompt for every later phase

```text
We are starting Phase [F1] from docs/WijenayakaWMAN-legal-ai/blueprint.md section 6. Read docs/WijenayakaWMAN-legal-ai/progress.md first.
1. Explain what this phase builds, why, and which workflow steps (section 3) it covers.
2. List every file you will create or modify, and the components from section 4 you will reuse or add.
3. List the service functions and types this phase needs, and add them to docs/WijenayakaWMAN-legal-ai/api-contract.md.
4. Wait for my OK, then build it in small steps, explaining each.
5. Finish with: how to run it, a manual test checklist that matches the phase's "How to test" column, results of lint, type check and tests, a suggested commit message, and an update to progress.md.
Stop there and wait for my approval.
```
