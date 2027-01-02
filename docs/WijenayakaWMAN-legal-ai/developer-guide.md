# Nova Legal: developer guide

> The Legal pages live in the shared app: `frontend/src/legal/` and `frontend/src/app/legal/`. See [`frontend/docs/legal/README.md`](../../frontend/docs/legal/README.md) for its commands and settings.

Covers the Legal frontend (`frontend/src/legal/`) and how it works with `backend/`. To set up and run the backend, see [`backend/README.md`](../../backend/README.md). Security: [`security-checklist.md`](security-checklist.md).

## Database (main links)
Described in `backend/prisma/schema.prisma`. Legal's tables store only the ids of users and businesses; the accounts tables hold the rest.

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
cd C:\Users\TUF\Asara\frontend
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
| `npm run test:legal` | Legal unit tests, including the check that `openapi.yaml` is valid and complete |
| `npm run build` | Production build |
| `npx playwright install` | Downloads the test browsers, once |
| `npm run test:legal:e2e` | Legal browser tests; builds and starts its own server on port 3103 |

To run the browser tests in an installed Edge: `$env:E2E_CHANNEL = "msedge"; npm run test:legal:e2e -- --project=chromium`.

## Settings (`.env.local`)
| Name | Values | Meaning |
|---|---|---|
| `NEXT_PUBLIC_LEGAL_API_MODE` | read by the test builds only | `http`: the real server; anything else: built-in sample data. A normal build always uses the server, so a new account starts empty |

Everyone signs in on the one login page (`/login`). The account's role decides what opens: an owner sees their own business, a content curator the curation area, an administrator the review area. To make a registered account a content curator or administrator, run in `backend`: `npx tsx src/legal/auth/set-role.ts someone@example.com CURATOR` (or `ADMIN`, `OWNER`). Nobody can choose a role at sign-up. The stored test values (`legal.dev.*`) are read only by the unit tests and by the browser tests' own build (`NEXT_PUBLIC_LEGAL_TEST_BUILD=on`).

The browser tests build with `NEXT_PUBLIC_LEGAL_TEST_BUILD=on`, which obeys those values, into `.next-legal-test` (with `tsconfig.legal-test.json`). Never set it for a real deployment.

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
Every endpoint in `backend` is checked, in order: signed in, role (`@Roles`), and business ownership (any address with `:businessId`). Only `@Public()` skips sign-in. A new endpoint needs `@Roles`, and must look up records by both `id` and `businessId`. Code: `src/legal/auth`, `src/legal/business`, `src/legal/evidence`.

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
Legal always uses the backend. If the server is elsewhere, set `NEXT_PUBLIC_LEGAL_API_URL` (default: `NEXT_PUBLIC_ASARA_API_URL`, then `http://127.0.0.1:4000`). It must be the same server that handles the login. Legal's calls are in `src/legal/services/http` and send the token from the login page. The questionnaire still keeps its answers only in the browser, so `services/http/account.ts` copies them to `/api/onboarding/progress` when an owner opens Legal. Remove `shareAnswers()` once the questionnaire saves there itself.

## Browser tests against the real server (B9b)
With Docker Desktop running, in `frontend`: `npm run test:legal:e2e:real` (installed Edge: set `$env:E2E_CHANNEL = "msedge"` first). It rebuilds the database `legal_e2e` (`backend/scripts/e2e-server.ts`), starts its own servers on ports 4103 and 3104 with the demo AI on, and runs `e2e-real/workflows.spec.ts` one test at a time. Your database is not touched. Do not run it at the same time as `npm run test:e2e`: both build into `.next-test`.

## Docker demo (B9c)
`backend/docker-compose.demo.yml` runs PostgreSQL, Redis, the backend and the frontend on ports 3200 and 4200, this PC only, with its own database. The backend applies migrations and adds demo rows at each start. Sign in at `/login`. **Not working yet:** the login page calls port 4000, because `NEXT_PUBLIC_ASARA_API_URL` is not set in `frontend/Dockerfile.legal`. Rebuild with `up --build` after a code change.
Optional, set in the terminal before starting (your `.env` is deliberately not used): `DEMO_LLM_PROVIDER=gemini` with `DEMO_GEMINI_API_KEY`.

## For the backend
`openapi.yaml` lists every call with its required role, and `api-contract.md` explains the rules. The mock services in `services/mock/` are a working example of them. The mock does not check roles; the backend checks the role and the business owner on every call.
