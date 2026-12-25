# Nova Legal: developer guide

> Since 26 December 2026 the Legal pages also live in the shared app: `frontend/src/legal/` and `frontend/src/app/legal/`. Work there from now on, and see [`frontend/docs/legal/README.md`](../../frontend/docs/legal/README.md) for its commands and settings. `legal-frontend/` below is the original, kept until the team lead decides.

Covers `legal-frontend/` and how it works with `legal-backend/`. To set up and run the backend, see [`legal-backend/README.md`](../../legal-backend/README.md). Security: [`security-checklist.md`](security-checklist.md).

## Database (main links)
Described in `legal-backend/prisma/schema.prisma`. Users and businesses are not stored, only their ids.

```mermaid
erDiagram
  LegalSource ||--o{ SourceVersion : has
  SourceVersion ||--o{ Provision : contains
  SourceVersion ||--o{ RequirementRevision : words
  LegalRequirement ||--o{ RequirementRevision : "has versions"
  RequirementRevision ||--o{ EvidenceRule : asks
  RequirementRevision }o--o{ Provision : cites
  LegalRequirement ||--o{ ChecklistItem : "applied to a business"
  ChecklistItem ||--o{ Evidence : "proved by"
  Evidence ||--o{ EvidenceVersion : replaces
  LegalRequirement ||--o{ Deadline : dates
  LegalRequirement ||--o{ LegalAction : needs
  LegalSource ||--o{ DocumentTemplate : has
  DocumentTemplate ||--o{ TemplateVersion : has
  Conversation ||--o{ Message : holds
  Message ||--o{ MessageCitation : cites
```

## Run it (Windows PowerShell)
```powershell
cd C:\Users\TUF\Asara\legal-frontend
npm install
npm run dev
```
Open `http://localhost:3000/legal`.

## Check it
Run these from a path with a capital drive letter (`C:\`), or Vitest fails to load.

| Command | What it does |
|---|---|
| `npm run lint` | Code rules |
| `npm run typecheck` | Types |
| `npm test` | Unit tests, including the check that `openapi.yaml` is valid and complete |
| `npm run build` | Production build |
| `npx playwright install` | Downloads the test browsers, once |
| `npm run test:e2e` | Browser tests; builds and starts its own server on port 3103 |

To run the browser tests in an installed Edge: `$env:E2E_CHANNEL = "msedge"; npm run test:e2e -- --project=chromium`.

## Settings (`.env.local`)
| Name | Values | Meaning |
|---|---|---|
| `NEXT_PUBLIC_API_MODE` | `mock` (default), `http` | Where data comes from |

In development, **Test settings** also changes roles, person, business and demo answers. It is not part of a production build, and a normal production build ignores the stored test values (`legal.dev.*`), so everyone is a Business owner there. To try other roles, use `npm run dev`. It is not security.

The browser tests build with `NEXT_PUBLIC_TEST_BUILD=on`, which obeys those values, into `.next-test` (with `tsconfig.e2e.json`). Never set it for a real deployment.

## Folders (`src/`)
| Folder | Holds |
|---|---|
| `app/legal/` | One small file per address |
| `features/` | Screens and their rules, by area |
| `components/` | Shared interface pieces and the Legal layout |
| `services/` | One interface per area, with `mock/` and `http/` versions |
| `types/` | Data shapes |
| `config/`, `context/` | Settings, navigation, signed-in roles and selected business |

## Rules to keep
- Pages never fetch. They use a hook in `features/*/queries.ts`, which calls a service.
- Every business call takes `businessId`, and its cache key contains it.
- A rule that protects data belongs in the service (mock now, backend later), not only in a page.
- Legal content stays fictional and labelled until official sources are confirmed (D12).
- Team styles are copied, never imported (D14).

## Adding a service function
1. Add it to the interface in `services/*.service.ts`.
2. Implement it in `services/mock/` with a test, and add it to `services/http/index.ts`.
3. Add it to `docs/WijenayakaWMAN-legal-ai/openapi.yaml` and `api-contract.md`. A unit test fails until the contract lists it.

## Backend access checks
Every endpoint in `legal-backend` is checked, in order: signed in, role (`@Roles`), and business ownership (any address with `:businessId`). Only `@Public()` skips sign-in. A new endpoint needs `@Roles`, and must look up records by both `id` and `businessId`. Code: `src/legal/auth`, `src/legal/business`, `src/legal/evidence`.

## Source workflow (backend)
`Draft → Submitted → In review → Approved → Published → Superseded or Archived`, with `Returned` going back to be edited. Code: `src/legal/sources` (curator), `review`, `knowledge` (published only), `audit`. Change a version's state only through `changeVersion`, which refuses a state that has moved on, and write the history and audit entries in the same transaction.

## Checklist (backend)
A requirement has one lasting row (`LegalRequirement`) and one wording per source version (`RequirementRevision`). The rule in `src/legal/requirements/applicability.ts` gives applies, not applicable or unknown. `ChecklistService` recalculates on every read; publishing only flags changed guidance and retires removed requirements (`publication.ts`).

## Files and evidence (backend)
File contents go through `FileStorage` (`src/legal/files`); the database keeps only a `StoredFile` row. Check every upload with `checkFile`, and hand out a download only as a `FileLinks` link, after checking who is asking. Evidence reads are limited by `canReadEvidence`. Only accepting evidence completes a requirement that needs it (when review is on).

## Official PDFs and templates (backend)
Uploads go through `withStoredFile` (`src/legal/files`). A file row can be shared (a new template version reuses its file), so remove one only with `forgetUnusedFile`. Each template row the API returns is one version (`src/legal/templates`).

## Actions, deadlines and reminders (backend)
Code: `src/legal/actions` and `src/legal/deadlines`. `DeadlinesService.sync` works out statutory deadlines and renewals on read and stores them, so reminders can point at them. Call `unlinkEvidence` before deleting evidence. `ReminderScheduler` runs at start and hourly and passes each due reminder to `Notifier` once.

## Assistant (backend)
Code: `src/legal/assistant`. Publishing and archiving update `KnowledgeChunk` in the same transaction; `Indexer` catches up at start (restart after seeding). `retrieve` returns current published passages only, and with none the provider is not called. A provider implements `LlmProvider` and gets only the question and passages. `checkCitations` removes citations that match nothing, and `claimsTooMuch` withholds an answer that calls a business compliant.
Real models are in `ai-models.ts` (Vercel AI SDK), chosen by `LLM_PROVIDER`. `retrieve` merges word search and pgvector search. `IndexQueue` (BullMQ) adds embeddings after publishing. Vectors are 768 long; changing the embedding model re-indexes at the next start.

## Connecting the two (B9a)
In `legal-frontend/.env.local` set `NEXT_PUBLIC_API_MODE=http` and, if the server is elsewhere, `NEXT_PUBLIC_API_URL` (default `http://127.0.0.1:4000`). The real calls are in `src/services/http`. Sign-in is a stand-in: `client.ts` picks a test token from the role and person in Test settings.

## Browser tests against the real server (B9b)
With Docker Desktop running, in `legal-frontend`: `npm run test:e2e:real` (installed Edge: set `$env:E2E_CHANNEL = "msedge"` first). It rebuilds the database `legal_e2e` (`legal-backend/scripts/e2e-server.ts`), starts its own servers on ports 4103 and 3104 with the demo AI on, and runs `e2e-real/workflows.spec.ts` one test at a time. Your database is not touched. Do not run it at the same time as `npm run test:e2e`: both build into `.next-test`.

## Docker demo (B9c)
`legal-backend/docker-compose.demo.yml` runs PostgreSQL, Redis, the backend and the frontend on ports 3200 and 4200, this PC only, with its own database. The backend applies migrations and adds demo rows at each start. The frontend is built with `NEXT_PUBLIC_DEMO_SIGN_IN=on`, which shows `DemoSignIn` and reads only the stored role, person and business. Never set it outside the demo. Rebuild with `up --build` after a code change.
Optional, set in the terminal before starting (your `.env` is deliberately not used): `DEMO_LLM_PROVIDER=gemini` with `DEMO_GEMINI_API_KEY`.

## For the backend
`openapi.yaml` lists every call with its required role, and `api-contract.md` explains the rules. The mock services in `services/mock/` are a working example of them. The mock does not check roles; the backend checks the role and the business owner on every call.
