# Roles, permissions and flows — Legal module and Assistant

Written for: a student who must explain the Legal module's roles and security to a lecturer panel.

Updated 21 Dec 2026 to the SRS 2.3 role model. It replaces the older version that described `REVIEWER` and `COMPLIANCE_REVIEWER`. `BE` = `backend/src/legal`, `FE` = `frontend/src/legal`.

## 0. The big picture

1. The Legal module knows exactly **three roles**: `OWNER`, `CURATOR`, `ADMIN` (System Administrator). They come from the SRS 2.3 user classes.
2. A **guest** (not signed in) has no Legal role. Every Legal route returns **401**. Only `GET /health` and signed file links (`GET /files/:fileId`) are public. There is no `GUEST` role.
3. A signed-in person whose roles are none of the three gets **403** "Your role does not allow this."
4. Three global guards run on every request, in this order: `AuthGuard` (401), `RolesGuard` (403), `BusinessOwnerGuard` (403 "This business is not yours."). Source: `BE/auth/auth.module.ts`.
5. The **two-person rule** is enforced twice: the server (`notOwn()` in `BE/review/review.service.ts`, 403 "You submitted this, so someone else must review it.") and the database (CHECK constraints `SourceVersion_no_self_review`, `TemplateVersion_no_self_review`, `ReviewDecision_no_self_review`).
6. **Evidence is private to the owner (BR-37).** There is no evidence review and no role that can open someone else's evidence, including `ADMIN`.
7. Only the `AuthProvider` and the `BusinessContext` touch the rest of the platform. See `integration-guide.md`.

## 1. Business owner (`OWNER`)

**Purpose:** works on their own businesses: checklist, evidence, action plan, deadlines, templates, assistant.

**Pages:** `/legal`, `/legal/checklist` (+ requirement), `/legal/evidence` (+ new, detail), `/legal/action-plan` (+ export), `/legal/deadlines`, `/legal/knowledge` (+ source and provision pages), `/legal/templates`, `/legal/assistant` (+ conversation). Decided by `OWNER_TABS` and `rolesFor()` in `FE/config/navigation.ts`; `RoleGate` shows `NoPermission` to anyone else.

**Actions** (all under `businesses/:businessId/...`, so the business guard applies):

| Action | Route | Notes |
|---|---|---|
| Own businesses | `GET /businesses`, `GET /businesses/:id` | via `BusinessContext` |
| Checklist | `GET .../checklist`, `.../checklist/:requirementId` | worked out from the live profile |
| Confirm / reopen a requirement | `POST .../checklist/:id/confirm`, `/reopen` | owner decides, with or without evidence; audit entry role `OWNER` |
| Evidence | `POST/GET/PATCH/DELETE .../evidence...`, `POST .../evidence/:id/versions` | always editable by the owner; saving never completes a requirement |
| Own file link | `GET .../evidence/:id/versions/:versionId/file` | signed link, 5 minutes, audited |
| Action plan, deadlines, reminders | `.../actions`, `.../deadlines`, `.../reminders` | |
| Assistant | `POST .../questions` (SSE), conversations, feedback | 10 questions a minute, 100 a day |
| Knowledge base | `GET /knowledge/...` | published content only |

**Must not:** open `/curator/*` or `/review/*` (403); use another owner's `businessId` (403); read an unpublished source (404).

## 2. Content curator (`CURATOR`)

**Purpose:** prepares legal sources, requirements and templates, and submits them for approval.

**Pages:** `/legal/curator`, `/sources`, `/sources/new`, `/sources/[id]`, `/sources/[id]/versions/[id]`, `/requirements/[id]`, `/templates`, `/reports`.

**Actions** (`/curator/...`, `@Roles("CURATOR")`): create and edit sources, upload the official PDF, save sections, add requirements, **submit** and **withdraw** a version, start an amendment, manage templates, answer issue reports.

**Must not:** approve, return, publish or archive anything (403 on every `/review/*` route); approve their own work, even when they also hold `ADMIN`; see any business data or evidence (`businesses/:id/...` is owner-only).

## 3. System Administrator (`ADMIN`)

**Purpose:** the second person. Reviews and publishes legal content, and reads the audit log. Replaces the former `REVIEWER`.

**Pages:** `/legal/review` (home, shown as "Administration" in the sidebar), `/sources`, `/sources/[versionId]`, `/audit`. The URLs kept the `/legal/review` prefix so old links still work.

**Actions** (`/review/...`, `@Roles("ADMIN")` on `ReviewController`, `ReviewTemplatesController`, `AuditController`):

| Action | Route | Effect |
|---|---|---|
| Queue | `GET /review/queue` | submitted versions and templates; drafts never shown |
| Open | `GET /review/versions/:id`, `.../file` | compare with the live version |
| Start, approve, return | `POST /review/versions/:id/start`, `/approve`, `/return` | never the submitter; Return needs a comment |
| Publish | `POST /review/versions/:id/publish` | Approved only; updates requirements, checklists, deadlines; re-indexes for the assistant |
| Archive | `POST /review/versions/:id/archive` | reason required; nothing is deleted |
| Templates | `POST /review/templates/:id/approve`, `/return`, `/archive` | same rules |
| Audit log | `GET /review/audit` | append-only; private evidence and action labels are hidden |

**Must not:** approve their own submission (server 403 and database refusal); read owners' businesses, checklists or evidence (403 on `businesses/:id/...`); change an audit entry (database trigger).

## 4. No role, an unknown role, or several roles

- **Not signed in, or a wrong token:** 401 on every Legal route except `/health` and signed file links.
- **Signed in with roles the module does not know** (for example `GUEST` or an old `REVIEWER`): `AuthGuard` drops unknown roles; if none are left it returns 403.
- **Several roles:** allowed (a person may be `CURATOR` and `ADMIN`). Each route checks that the person holds at least one allowed role. The two-person rule still forbids approving their own submission.
- **Frontend:** a visitor without an account is sent to `/login`. Only the browser tests use `devToken()` in `FE/services/http/client.ts`; it sends the token `no-role` when no role is chosen, so the server answers 401.

## 5. Role by feature

| Feature | OWNER | CURATOR | ADMIN | Guest |
|---|---|---|---|---|
| Own businesses, checklist, evidence, action plan, deadlines, assistant | yes (own business only) | no | no | 401 |
| Confirm / reopen a requirement | yes | no | no | 401 |
| Read published knowledge base and templates | yes | yes | yes | 401 |
| Create / edit / submit sources and templates | no | yes | no | 401 |
| Approve / return / publish / archive | no | no | yes (not own work) | 401 |
| Audit log | no | no | yes | 401 |
| Answer issue reports | no | yes | no | 401 |
| Read private evidence | own only | never | never | 401 |

## 6. Flow: approve and publish

```mermaid
sequenceDiagram
  participant C as Curator
  participant S as Server
  participant A as System Administrator
  C->>S: submit version (Draft to Submitted)
  S-->>C: 200, submittedBy = curator
  A->>S: start review
  S-->>A: 403 if A is also the submitter
  A->>S: approve, then publish
  S-->>A: Published; checklists, deadlines and search updated
  Note over S: audit entries record role ADMIN
```

## 7. Demo accounts and test tokens

Everyone signs in on the one login page (`/login`). The account's role decides what opens: an owner sees their own business, a content curator the curation area, an administrator the review area. To make a registered account a content curator or administrator, run in `backend`: `npx tsx src/legal/auth/set-role.ts someone@example.com CURATOR` (or `ADMIN`, `OWNER`). Nobody can choose a role at sign-up.

The tokens below are for the automated tests only.

| Token | userId | Roles | Businesses |
|---|---|---|---|
| `dev-owner` | `demo-user` | OWNER | `demo-biz-a`, `demo-biz-b` |
| `dev-other-owner` | `demo-other-user` | OWNER | `demo-biz-c` |
| `dev-curator` | `demo-curator` | CURATOR | none |
| `dev-admin` | `demo-admin` | ADMIN | none |
| `dev-curator-admin` | `demo-both` | CURATOR + ADMIN | none |

Defined in `BE/auth/dev-auth.provider.ts`. The server refuses to start with the dev sign-in in production.

To replace the login with the team's real one, see `integration-guide.md`.

## 8. Questions a lecturer may ask

1. **Which roles exist?** Three: Owner, Curator, System Administrator, exactly the SRS 2.3 classes that act inside the Legal module. A guest is "not signed in".
2. **Why was the Reviewer removed?** SRS 2.3 gives approval to the System Administrator. The Reviewer was my own invention.
3. **Why was the Compliance Reviewer removed?** It let a second role read private evidence, which breaks BR-37, BRL-03 and SC-07.
4. **Who confirms a requirement now?** Only the owner, with or without evidence.
5. **Can the Administrator see my evidence?** No. Every `businesses/:id/...` route is owner-only.
6. **Can one person submit and approve?** Not their own work: the server refuses with 403 and the database has CHECK constraints that refuse it as well.
7. **What does a guest see?** Nothing from Legal: every route answers 401, except health and signed file links.
8. **How does the module join the platform?** By replacing two classes: `AuthProvider` and `BusinessContext`.
9. **What happened to existing demo data?** A migration renames `REVIEWER` to `ADMIN`, drops evidence-review data and keeps all owner and curator data.
10. **Are the roles checked on the screen only?** No. The screen hides things, the server enforces them on every call.

## 9. Open points

- The Administrator also manages tenants and roles in the SRS. That part belongs to the platform team, not to Legal.
- Real sign-in and real business data still come from the team (decision D4).
- Supervisor confirmation of the approval step (D1) is still requested in `stakeholder-questions.md`.
