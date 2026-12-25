# SRS user classes versus the Legal module's roles

Written for: a student explaining the Legal module's roles and security to a lecturer panel.

Updated 21 Dec 2026. The Legal module now uses exactly the SRS 2.3 classes that act inside it. Verified by the real test runs listed in `progress.md`. See `roles-and-flows.md` for flows and `integration-guide.md` for connecting to the platform. `BE` = `legal-backend/src/legal/`, `FE` = `legal-frontend/src/`.

## 0. What the SRS says

- **SRS 2.3** lists four user classes: Founder / Business Owner (full access to own tenant's data), Prospective / Guest User (read-only public content), Content Curator (admin access to the knowledge base module only), System Administrator (manages tenants, monitors system health, full administrative access).
- **SRS 5.3:** authentication for tenant data; one business's data never reachable by another; Curator and System Administrator access-controlled separately from owners; LLM endpoints rate-limited.
- **BRD:** BR-35 (authenticated versus guest), BR-36 (guests only public information), BR-37 (private information only for its owner), BR-38 (role-restricted administration).

## 1. Mapping table

| SRS class | Legal role | Pages (FE) | API (BE) | Data |
|---|---|---|---|---|
| Founder / Business Owner | `OWNER` | `/legal`, `/checklist`, `/evidence`, `/action-plan`, `/deadlines`, `/knowledge`, `/templates`, `/assistant`, `/settings` | `businesses/:businessId/...` (`@Roles("OWNER")` + `BusinessOwnerGuard`) and `/knowledge/...` | own business only |
| Prospective / Guest User | none (not signed in) | none | every Legal route answers **401**, except `GET /health` and signed file links | none |
| Content Curator | `CURATOR` | `/legal/curator/**` | `/curator/...` (`@Roles("CURATOR")`) | shared legal content and issue reports; no business data |
| System Administrator | `ADMIN` | `/legal/review/**` (shown as "Administration") | `/review/...`, `/review/audit` (`@Roles("ADMIN")`) | submitted versions and the audit log; no business data |

`enum Role` in `legal-backend/prisma/schema.prisma` is `OWNER, CURATOR, ADMIN`, and the frontend list `ROLES` in `FE/types/auth.ts` is the same. There is **no** `GUEST` role, no `REVIEWER` and no `COMPLIANCE_REVIEWER`.

## 2. Owner
- Covered: checklist from the live profile, confirm / reopen by the owner, evidence upload, templates, assistant with citations.
- Blocked: other businesses (403), curator and admin routes (403), unpublished sources (404).
- Evidence is private (BR-37): no role other than the owner can open it, including `ADMIN`.

## 3. Guest
- Outside the Legal module. Legal denies unauthenticated callers on every route (401). Public guidance for guests, if wanted, belongs to the marketing module.

## 4. Curator
- Covered: create sources and templates, upload the official PDF, structure and requirements, submit, withdraw, answer issue reports.
- Blocked: approve, return, publish, archive (403); approving their own work; any business data or evidence.
- Note: the SRS lets curators change the knowledge base directly. Legal adds a second-person approval step (decision D1, see `stakeholder-questions.md`).

## 5. System Administrator
- Covered inside Legal: review queue, approve, return, publish, archive of sources and templates, audit log, as the SRS "administer the knowledge base content" implies.
- Outside Legal (platform team): managing tenants, assigning roles, monitoring system health beyond `GET /health`.
- Blocked: owner data and evidence (403), approving their own submission (server 403 and database CHECK constraints `SourceVersion_no_self_review`, `TemplateVersion_no_self_review`, `ReviewDecision_no_self_review`).

## 6. SRS 5.3 checks

| Rule | Verdict | Evidence |
|---|---|---|
| Authentication for tenant data | Met, with a stand-in login | global `AuthGuard`; production blocked in `BE/config/env.ts`; replaced through `AuthProvider` |
| One business never reaches another's data | Met | `BusinessOwnerGuard`, `businessId` in every query, composite foreign keys |
| Curator and Admin separate from Owner | Met | separate `@Roles` per controller; `test/roles.e2e.test.ts` |
| LLM endpoints rate-limited | Met | `RateLimit` (Redis), 429; test in `test/assistant.e2e.test.ts` |
| Roles checked on the server | Met | the screen only hides content |
| TLS and encryption at rest | Not covered | hosting is still TBD |

Honest weak spots:
1. Separation of duties compares user ids, so one real person with two accounts is not caught. It needs the real login first.
2. In the frontend test settings, ticking several roles uses a different test user per role; ticking none sends an unknown token, so the server answers 401.
3. Swagger `/api/docs` is outside the guards and should be protected in production.

## 7. What to say if the panel asks

- **"You have fewer roles than before; did you lose anything?"** No. The Reviewer's work moved to the System Administrator. Only the evidence-review feature was removed, because it broke BR-37.
- **"Why can an admin not see evidence?"** BR-37: private information is only for its owner.
- **"Where is the Guest role?"** A guest is not signed in. They get a 401 on every Legal route.

## 8. Remaining decisions (not code)

| # | Item |
|---|---|
| 1 | Supervisor confirmation of D1 (second-person approval departs from REQ-ASST-6 / BR-33) and of the removed assistant disclaimer. |
| 2 | Replace the stand-in login and `MockBusinessContext` (see `integration-guide.md`). |
| 3 | Protect Swagger in production. |
| 4 | TLS and encryption at rest when hosting is chosen. |
