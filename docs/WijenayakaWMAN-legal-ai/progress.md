# Legal module progress

Last updated: 1 January 2027.

## Legal follows the login (1 January 2027)
Only Legal's own folders changed. Nothing is pushed yet.
- **Roles and data:** Legal asks the server for the signed-in account's role (`GET /api/legal/me`) and business. Owners, content curators and administrators each open their own area. A new account starts empty. The published legal content is still fictional and labelled "Demo data" (D12).
- **Business details** come from the questionnaire answers (`backend/src/legal/business/business-answers.ts`). An answer that is missing stays unknown.
- **Removed:** the Legal settings page with its dark theme and text size, the "Legal test sign-in" bar and the test settings panel.
- **Look:** one text scale (13 to 28 px), one colour set, one sub-navigation (`SubNav.tsx`), and the team's top bar look.
- **Search** stays in the knowledge base, the curator's sources and the conversations. The checklist and evidence pages use their filters.
- **First steps:** the overview guides an owner through six steps, ticked from what they have saved.
- **Audit log** shows the names of curators and administrators. Owners are not named.
- **Roles for accounts:** `npx tsx src/legal/auth/set-role.ts <email> CURATOR` in `backend`.

Needs a shared file, so not done:
- After login everyone goes to the questionnaire, also curators and administrators, who must then open `/legal` themselves (`frontend/src/app/login/page.tsx`).
- The Docker demo's login calls the wrong port (`frontend/Dockerfile.legal` does not set `NEXT_PUBLIC_ASARA_API_URL`).
- `frontend/.env.example`, `frontend/Dockerfile.legal` and `frontend/playwright.legal-real.config.ts` still name `NEXT_PUBLIC_LEGAL_DEMO_SIGN_IN`, which does nothing now.

## Move into the shared frontend (26 December 2026)
- The team lead agreed that Akila moves the real Legal pages into `frontend/`. Done (PR #23, with gap fixes in PR #25). The old `legal-frontend/` folder was then removed (see `git log`).
- The old prototype in `frontend/` is removed. Legal code is in `frontend/src/legal/`, with its own colours, dark mode and settings names, so it does not affect other modules.
- Legal opens only after the team's login. The demo roles for `backend` stay as a test setting beside it.
- One browser test (source links on a slow first load) used to pass only sometimes. The test sent a made-up empty answer; it now delays the server's real one.
- Still open: real login and business data from the team (D4). Until then every team account sees the same demo businesses.

## Repository hygiene (25 December 2026)
- Added the repository-root `.gitignore` for dependencies, build output, local environment files, and other generated files. Previously staged generated files and `backend/.env` were unstaged; local copies were preserved.

## SRS roles change (21 to 22 December 2026)
- Roles are now exactly OWNER, CURATOR, ADMIN (System Administrator). REVIEWER is renamed ADMIN; COMPLIANCE_REVIEWER and the whole evidence-review feature are removed (BR-37). The owner confirms every requirement. A guest gets 401 on every Legal route.
- Migration `20261221000000_srs_roles` (new; old migrations untouched). Checked on a scratch database from zero, and on copies of the demo database with no owner or curator data lost.
- Test tokens: dev-owner, dev-other-owner, dev-curator, dev-admin, dev-curator-admin.
- New `integration-guide.md`; `roles-and-flows.md`, `srs-user-class-check.md`, `api-contract.md`, `openapi.yaml`, blueprint D1/D2 and the guides updated.
- Verified with real runs: backend 24 files / 185 tests, frontend 16 files / 155 unit tests, browser tests with mock data 35 passed, browser tests against the real server 10 passed, typecheck, lint, build.
- Still open: supervisor confirmation of D1 and of the removed assistant disclaimer; real login and business data from the team (D4).

Older entries below describe the work as it was then, including the removed Reviewer and evidence-review features.


## Completed
- F0: the Legal frontend (first `legal-frontend/`, now `frontend/src/legal/`) created (Next.js 16, TypeScript, Tailwind 4, ESLint, Prettier), folder structure, placeholder `/legal` page.
- F0 approved by Akila (19 December 2026).
- F1 approved by Akila (19 December 2026).
- F2: data types, service interfaces, demo data for two businesses, mock/http switch, TanStack Query, cache clearing, test page `/legal/dev/data`, 14 unit tests.
- F2 approved by Akila (19 December 2026).
- F3: overview, checklist (filters, search, print view) and requirement detail; confirm and reopen for requirements that need no evidence; 31 unit tests.
- F3 approved by Akila (19 December 2026).
- F4: evidence list, upload, detail, edit, replace with version history, delete; review behind a setting (off by default); 40 unit tests.
- F4 approved by Akila (19 December 2026).
- F5: action plan board, suggested actions, add, edit and delete, urgency reasons, export preview with PDF through the browser; 47 unit tests.
- F5 approved by Akila (19 December 2026).
- F6: deadlines list and calendar, the owner's own deadlines, evidence renewals, in-app reminders with a bell count; 56 unit tests.
- F6 approved by Akila (19 December 2026).
- F7: knowledge base home and search, source contents with version picker, provision reader, templates (also linked from Overview and matching requirements); 61 unit tests.
- F7 approved by Akila (19 December 2026).
- F8: assistant launcher, workspace, history, stand-in answers with citations, Not available, unavailable with retry, records facts, feedback; 71 unit tests.
- F8 approved by Akila (19 December 2026).
- F9: curator workspace (home, sources, source workspace, structure editor, requirement editor, templates, answer reports); 79 unit tests.
- F9 approved by Akila (19 December 2026).
- F10: reviewer workspace (home, source and template review, publish and archive, evidence review, audit log); 92 unit tests.
- F10 approved by Akila (19 December 2026).
- Before F11: templates can be archived; each piece of evidence is linked to one evidence rule.
- F11: accessibility pass, browser tests for W1 to W7, `openapi.yaml`, user guide, developer guide, test report; 96 unit tests.
- F11 approved by Akila (19 December 2026). The frontend (F0 to F11) is complete.
- F1: team colours, shared components, Legal layout and tabs, role and business test switchers, gallery at `/legal/dev/components`.

- B1 approved by Akila (19 December 2026): `legal-backend/` with `GET /health`, Swagger, PostgreSQL (pgvector) and Redis in Docker.

- B2 approved by Akila (19 December 2026): database schema, migration with rules, demo seed.

- B3 approved by Akila (19 December 2026): sign-in and access checks.

- B4 approved by Akila (20 December 2026): sources, review, knowledge base and audit log.

- B5 approved by Akila (20 December 2026): requirements and checklist.

- B6a approved by Akila (20 December 2026): private file storage, evidence and evidence review.

- B6b approved by Akila (20 December 2026): official source PDFs and document templates.

- B7 approved by Akila (20 December 2026): actions, deadlines and reminders.

- B8a approved by Akila (20 December 2026): assistant with published-source search.

- B8b approved by Akila (20 December 2026): Gemini and OpenAI, search by meaning, background indexing.
- B9a approved by Akila (20 December 2026): the frontend is connected to the real server.
- B9b approved by Akila (20 December 2026): W1 to W7 run against the real server.

## In progress
- B9c (security check, Docker demo, final guides): built and checked, waiting for Akila's approval.

## Remaining
- Frontend: done. Backend: nothing after B9c. Open items are under Open questions and in `security-checklist.md`.

## Commits (overrides `CLAUDE.md` rule 10)
Akila will make ONE commit after the whole frontend (F0 to F11) is finished. Do not ask for a commit after each phase. Never push.

## Agreed answers (19 December 2026)
- No project-provided template; `create-next-app` is used.
- F3: "Registration" is a checklist category with ordered steps.
- F7: templates are shown as approved knowledge base content, linked to sources.
- F8: "Assistant unavailable, try again" is separate from "Not available".
- F11: Playwright runs on Chromium, Firefox and WebKit.
- B8: LLM endpoints are rate-limited.
- B1: one `LegalModule` contains the Legal backend modules.
- F11 and B9: write the Legal user guide and developer documentation.
- D4 and the blueprint's business-facts snapshot: the snapshot on each checklist run is kept **only as history** (why something applied on that date). Applicability is always decided from the live profile (19 December 2026).
- Templates and requirements need Reviewer approval, like sources.
- Reviewer and Compliance Reviewer are separate roles; one account may hold both.
- The assistant may state checklist facts, labelled "From your records". Legal claims still need a citation.
- Reminders are in-app only. Withdraw moves a submitted item back to draft before review.
- File uploads: PDF, JPG, PNG, DOCX, up to 10 MB.
- Product name (D10 decided, replaces the "ASARA" default): **Nova**, set in `src/config/brand.ts`. `CLAUDE.md` and `blueprint.md` are updated.
- F1: keep the team's exact colours, including `#739472` behind white text (contrast about 3.4:1, below 4.5:1). Revisit in the F11 accessibility pass.
- The old Legal frontend is a reference only; its business profile page is never brought in.
- If D2 is refused: evidence upload only, with no Submit or review statuses.

## Statuses (accepted by Akila, 19 December 2026)
The original brief is not in this folder, so only the evidence and source version names come from the blueprint workflows.

| Set | Statuses |
|---|---|
| Checklist (7) | Not started, In progress, Evidence required, Under review, Needs attention, Completed, Not applicable |
| Evidence (6) | Draft, Submitted, Under review, Accepted, Returned, Replaced |
| Action (4) | To do, In progress, Completed, Cancelled |
| Source version (W5) | Draft, Submitted, In review, Approved, Returned, Published, Superseded, Archived |

## Notes from F2
- `cacheComponents` and `partialPrefetching` are off (as in the shared `frontend/` app): data loads in the browser, and they conflicted with waiting for the selected business.
- `vitest` 4 is used; version 5 needs newer Node type definitions than the team uses.
- Services have read functions only. Write actions are added in the phase that uses them.

## Notes from F3
- Test pages are named `page.dev.tsx`, so production does not build them (real 404).
- Demo confirmations are kept until the tab closes; "Reset demo data" is in Test settings.
- A requirement ID that is not on the checklist shows "not found" inside the page (status 200).
- After changing `next.config.ts`, delete `.next` and restart `npm run dev`.

## Notes from F4
- D2 is unanswered. Evidence review is **off** by default. To switch it on, put `NEXT_PUBLIC_EVIDENCE_REVIEW=on` in `frontend/.env.local` and restart. In development, Test settings also has a toggle.
- Review off: the owner confirms requirements that need evidence, and evidence statuses are hidden.
- Review on: Submit and Withdraw appear, and completion waits for acceptance. Accept and Return are built in F10.
- The backend must enforce the same setting.
- Accepted evidence is locked; a renewal is added as new evidence. Only never-submitted evidence can be deleted.
- Demo evidence details last until the tab closes; uploaded file contents are lost on reload.
- The blueprint mentions "8 evidence rules in your brief", which is not in this folder. The eight rules tested in `services/mock/evidence.test.ts` are proposed.
- Run tests from a folder path starting with a capital drive letter (`C:\`), or Vitest fails to load.
- Not yet done: access logging of reviewer views (F10).

## Notes from F5
- Finishing, cancelling or deleting an action never changes a requirement.
- Suggestions are worked out in the browser from unfinished requirements (and returned evidence when review is on). A cancelled action stops its suggestion; a deleted one lets it return.
- Export uses the browser's print window ("Save as PDF"); no PDF library.

## Notes from F6
- Agreed choices: a statutory deadline shows Done only while its requirement is completed; yearly repeats are not generated; reminders have a date and no time.
- Evidence expiry dates appear as internal "Renew" deadlines: any evidence when review is off, accepted evidence only when on. They change only through the evidence.
- Reminders whose deadline, action or requirement is gone are not shown.

## Notes from F7
- Agreed choices: the version picker shows current and earlier published versions; demo template files are labelled `.txt` samples; the tab bar is unchanged.
- A template matches a requirement through an explicit list (`requirementIds`), not just its source, so a page shows only forms meant for it.
- "Guidance updated" flags (W6) wait for publishing (F9, F10, backend).

## Notes from F8
- The demo assistant matches words against published demo provisions. It is not an AI model; retrieval and the model arrive in B8 behind the same `assistant` service.
- Agreed choices: non-legal questions get "Not available"; checklist facts show when asked about status or arriving from a requirement; conversations are archived, not deleted; the launcher also moves with arrow keys.
- Answer reports are stored for the Curator screens (F9).
- Not built: the backend citation check and uncertainty note (W7 step 8, B8), and rate limiting (B8).

## Notes from F9
- Agreed choices: requirements are reviewed with their source version as one submission; templates are submitted on their own; answer reports hide the business and its records; only the official PDF's file name is kept; one sample "Returned" version exists.
- Text is not extracted from the PDF in the demo; the curator types the official text.
- There is no sign-in yet, so the Curator role is checked by the page, not by the demo service. The backend must check it on every call.
- Draft requirements are kept apart from published ones. Publishing them is built in F10.
- Uploaded templates and sources are never shown to owners until published.

## Notes from F10
- Agreed choices: two demo people stand in for sign-in; nobody reviews their own source, template or evidence; no future effective date; unpublishing is Archived; publishing updates the checklist; evidence review stays off by default.
- Templates have no separate Approve and Publish steps: approving one publishes it. A Reviewer can archive a published template.
- A requirement is completed when every required evidence rule has accepted evidence and nothing else is waiting or returned.
- New requirements are matched to the two demo businesses with simple demo facts.
- Demo saves last until the tab closes. Switching the evidence review setting resets them, including the audit log.
- Still to build in the backend: the role check on every call, and re-indexing for the assistant (W6).

## Notes from F11
- Akila kept the team green; its contrast is recorded in `test-report.md`.
- A new required evidence rule does not reopen a completed requirement; it is flagged "Guidance updated".
- Browser tests run a production build on port 3103 with evidence review on.
- The contract's paths are proposed until the backend phases agree them.
- The frontend is finished when the contract is approved; then Akila makes the one commit.

- After F11: a normal production build ignores stored test values; only the browser tests' build reads them. 99 unit tests.

## Notes from B2
- Agreed: the embedding column on `KnowledgeChunk` is added in B8.
- Added to the blueprint's entities: `RequirementRevision`, `EvidenceRule`, `ChecklistRun`, `HistoryEntry`.
- Demo files are database rows only; file contents arrive in B6.
- Left to the services, not the database: reminder targets, and a provision's parent being in the same version.

## Notes from B3
- Agreed (19 December 2026): a business that is not yours answers 403, including ids that do not exist; a record that is not in your own business answers 404.
- No team login exists yet, so sign-in is a stand-in (`AUTH_MODE=dev`). It refuses to run when `NODE_ENV` is `production`. Deployment (B9) needs a real login.
- Business data is a stand-in until the Business Profile module connects (D4).
- The evidence read rule has no endpoint until B6, which must use it and log every view.

## Notes from B4
- Agreed (19 December 2026): the official PDF upload and document templates move to B6, with file storage.
- B5 must add: requirements inside a version (curator and reviewer screens), and updating checklists and deadlines when a version is published or archived. Until then, publishing does not change any checklist.
- B8 must add: indexing for the assistant, and the reported-answers queue.
- New content is stored with `isDemo` true (D12).
- The backend requires an enactment date; the frontend form allows it to be empty. To decide before B9.
- B9: the frontend sends the source details with a PDF file, and calls the knowledge base without search limits; check both against the backend.

## Notes from B5
- Agreed (20 December 2026): checklists are brought up to date when the owner opens them, not at publishing, because Legal cannot list every business.
- A profile change that makes a completed requirement stop applying removes "Completed"; the item's history records it.
- B6: evidence must set the checklist statuses (Evidence required, Under review, Needs attention, Completed).
- B7: statutory deadlines. Date rules are saved, but the business's registration date (`registeredOn`) is not in the D4 contract yet; ask the Business Profile owner.
- Seen in B5: the tests print a `pg` deprecation warning about overlapping queries. It does not fail anything; check before upgrading to pg 9.

## Notes from B6a
- Agreed (20 December 2026): B6 is split. B6b adds the official source PDF and document templates, using the same file storage.
- Evidence files are in `legal-backend/storage/` (not committed). Downloads use signed links that last 5 minutes; a server restart ends them.
- There is **no virus scanning**: contents are checked against the file type only. Decide on a scanner before real users upload anything (B9).
- D4 addition to agree: the reviewer's list needs `nameOf(businessId)` from the Business Profile module.
- B7: a deadline and reminder from an expiry date, and a suggested action when evidence is returned.
- B9: the frontend's `getFile` must fetch the link, then the file. Seeded demo evidence has no file contents.

## Notes from B6b
- Agreed (20 December 2026): a source version cannot be submitted without its official PDF. An amendment starts without one.
- B9 frontend additions: upload a PDF for an amendment; let a Reviewer open the official PDF and a submitted template; send the real files (the demo sends only names); `getTemplateFile` must fetch the link, then the file.
- Seeded demo sources and templates have no file contents, so downloading them says "not found".

## Notes from B7
- Agreed (20 December 2026): `registeredOn` is an optional field of the business. A business without it gets no statutory deadline. The demo dates are made up; the Business Profile owner still has to agree (D4).
- Agreed (20 December 2026): the audit list hides evidence and action titles and uploaded file names. The stored entries are unchanged.
- A renewal gets an automatic reminder 30 days before the expiry date, or today if that has passed.
- Due reminders are only written to the server log; a team notification service can replace `Notifier`.
- The blueprint's `GET /legal/businesses/{id}/summary` is in no backend phase. To be placed.

## Notes from B8a
- Agreed (20 December 2026): B8 is split. B8b adds Gemini and OpenAI behind `LlmProvider`, embeddings, LangChain splitting and a Redis indexing job, with the "not yet searchable" flag (W6.6).
- Agreed: 10 questions a minute and 100 a day for each person.
- Answers come from a demo provider that quotes passages. Search matches words only, so it misses other wording.
- B8b must also stop a model saying a business is compliant or that evidence is legally approved.
- B9: the frontend must read the event stream of `ask` and `retry`.

## Notes from B8b
- `LLM_PROVIDER` chooses demo (default), gemini or openai. Only the question and published passages are sent. Tests always use the demo or fake models.
- Checked with a real Gemini key on fictional text (`npm run assistant:check`, and one publish-and-ask run). The **OpenAI adapter was inspected, not run**: there is no key.
- The similarity threshold (`ASSISTANT_MIN_SIMILARITY`, 0.65) was set from a few fictional questions. Tune it on real sources.
- The seeded demo wording says nothing, so a real model rightly answers Not available to most questions about it.
- The claim check is a word filter; it cannot catch every wording.
- B9: show `searchPending` to Curators and Reviewers; decide whether the provider's terms allow real users' questions to be sent.

## Notes from B9a
- Agreed (20 December 2026): B9 is split into B9a, B9b and B9c. The enactment date is optional. No dashboard summary address is built. The demo is a Docker package on one PC, not a public website, until there is a real login (to check with the supervisor: the blueprint says "deployed demo").
- Sign-in is still a stand-in, chosen in Test settings.
- Found while clicking through the app against the real server, and fixed: a curator or reviewer without the Owner role could open no page, because the app asked for "my businesses" first and the server refused. Only owners ask now. The mock never refused, so no test had caught it.
- The frontend settings are listed in `frontend/.env.example` (and `developer-guide.md`).

## Notes from B9b
- W1 to W7 and an owner-isolation check run against the real server in Edge (`npm run test:e2e:real`). No app bug was found; the fixes were in the tests.
- Unlike the mock, the real review queue gives no link to your own submission.
- The mock tests now set mock mode themselves, so `.env.local` cannot change it.

## Notes from B9c
- Asked for in one go (20 December 2026), with a labelled "Demo sign-in" in the Docker demo only.
- `npm audit` reports 0 after forcing `effect` ~3.22.1 and `minimatch` ^11.0.19 in the backend.
- Found in the demo and fixed: after switching to another person, the sidebar still showed the last owner's business name until a reload. The server had refused their data; only the list of businesses was not cleared.
- Found by the real-server tests and fixed: a very quick first answer in a new conversation could show without its source links until a reload.
- The demo runs on this PC only. The blueprint says "deployed demo": still to check with the supervisor.
- Security gaps before any real use are listed in `security-checklist.md`; the main one is the stand-in sign-in.

## Open questions
- D2: supervisor approval of evidence review (F4 is built with it switched off). See `stakeholder-questions.md`.
- D4: agreed in principle, field names to be confirmed with a sample JSON (19 December 2026). Akila asked me to assume the Business Profile owner agreed; their name is not recorded. Also to confirm: the values of the business type list.
- D4 change checked: lint, format, type check, build, 102 unit tests and 15 browser tests in Edge passed. Firefox and WebKit were not re-run.
- B1: `npm install` reports 2 low severity warnings in development packages; not changed. Docker Hub downloads were slow and needed retries.

## Legal redesign (20 December 2026)
Asked for by Akila as one task, after B9c.

- Look: white rounded cards, soft shadows, new sidebar and top bar, "Nova Legal" title, greeting on Overview. Colours, radius and shadows are theme tokens in `globals.css`.
- Conversations: a ⋯ menu with pin, rename (in place), archive and delete. New column `Conversation.pinned` (migration `20261220400000_conversation_pinned`).
- Greetings, thanks and goodbyes are answered by fixed rules, without search or a model call. They still count towards the question limit.
- **Decision (20 December 2026):** The Assistant disclaimer ("General guidance only, not legal advice") was removed at the owner's request for a cleaner interface. SRS REQ-LEG-4 and BR-25, BR-31, BRL-04 and SC-09 still ask for it. **Supervisor to confirm.** To restore it, re-add the line in `frontend/src/legal/features/assistant/MessageList.tsx` (and update the browser tests that now expect no disclaimer). Other pages still show their disclaimer.
- No "Settings" item was added to the conversation list: there is nothing to set.
- Before and after pictures are in `screenshots/`.
- Checked (20 December 2026): lint, format and type check in both apps; 154 frontend and 187 backend unit and server tests; 31 browser tests with the mock (Edge, Firefox, WebKit) and 10 against the real server (Edge); demo clicked through at 1440 px and 375 px.
- Run `npm run db:migrate` in `backend/` for the new `pinned` column.
- The demo backend image was updated on top of the old one because package downloads inside Docker were too slow. A full `docker compose ... up --build` was not completed for it.

## Sidebar and Settings (20 December 2026)
Frontend only.

- The sidebar title is now "Nova". The team items and Log out look like the current item on hover and focus, and go nowhere.
- New page `/legal/settings`: theme (Light, Dark, System), text size, reduce motion, two preview notification switches, and the demo account. Saved in localStorage (`nova.preferences`), per browser, with no business data.
- Dark theme: the colour tokens are overridden in `globals.css`. A small script in `<head>` applies the choice before the first paint. If a Content Security Policy for scripts is added later, this script needs a nonce or hash.
