# Integration guide: connecting the Legal module to the main ASARA platform

Written for: the team lead and the teammates who own sign-in and business profiles.

The Legal module is built so that **only two classes** touch the rest of the platform. Everything else (roles checks, business isolation, the two-person rule, the audit log) is inside Legal and does not change when you connect.

| Slot | File | Today | You provide |
|---|---|---|---|
| Who is signed in | `legal-backend/src/legal/auth/auth.provider.ts` (`AuthProvider`) | `DevAuthProvider` (test tokens) | a class that checks the platform's login token |
| Which businesses a person owns | `legal-backend/src/legal/business/business-context.ts` (`BusinessContext`) | `MockBusinessContext` (three demo businesses) | a class that reads the real Business Profile data |

> **Connected on 26 Dec 2026** (accounts moved into `legal-backend`). `PlatformAuthProvider` checks real login tokens and reads the role from the `users` table; `PlatformBusinessContext` reads the `businesses` table. One backend and one database now serve every module. Still open: only a business's name is stored, so type, location, stage, `registeredOn` and the classification are `null` (unknown), and Legal's pages still use the test tokens (`AUTH_MODE=dev`). Section 2's replacement steps 1 to 3 are done; 4 and 5 are not.

## 1. Exact role names

Legal accepts **only** these three role names, written exactly like this (capital letters, underscore-free):

| Role | SRS 2.3 user class | What it can do in Legal |
|---|---|---|
| `OWNER` | Founder / Business Owner | works on the businesses they own |
| `CURATOR` | Content Curator | prepares and submits legal sources and templates |
| `ADMIN` | System Administrator | approves, returns, publishes and archives; reads the audit log |

- A **guest** is simply "not signed in": every Legal route answers 401, except `GET /health` and signed file links.
- A person may hold more than one role (for example `CURATOR` and `ADMIN`). They still cannot approve their own submission.
- Any other role name is ignored. If nothing known is left, Legal answers **403** "Your role does not allow this." A missing or unknown token answers **401**.
- Old names `REVIEWER`, `COMPLIANCE_REVIEWER` and `GUEST` do not exist in Legal. Do not send them.

## 2. What `AuthProvider` must return

```ts
abstract class AuthProvider {
  // Return null when the token is not accepted (the server then answers 401).
  abstract authenticate(token: string): Promise<CurrentUser | null>;
}
interface CurrentUser {
  userId: string;   // the platform's user id, stable, never reused
  roles: Role[];    // any of "OWNER" | "CURATOR" | "ADMIN"
}
```

Legal sends the browser's `Authorization: Bearer <token>` value to `authenticate()`. Notes:

- `userId` is stored in Legal's tables (`createdBy`, `submittedBy`, `reviewedBy`, audit entries). It must be the same id every time for the same person, because the two-person rule compares ids.
- Verify the token's signature and expiry yourself. Return `null` for anything wrong. Never throw for a bad token.
- Do not return roles Legal does not know. Map the platform's role names to the three names above first.

### Steps to replace `DevAuthProvider`
1. Create `legal-backend/src/legal/auth/<your>-auth.provider.ts` with a class that `extends AuthProvider`.
2. In `legal-backend/src/legal/auth/auth.module.ts`, change `{ provide: AuthProvider, useClass: DevAuthProvider }` to your class.
3. In `legal-backend/src/config/env.ts`, `AUTH_MODE` only accepts `"dev"`, and the server refuses to start with it when `NODE_ENV=production`. Add your mode (for example `"platform"`), allow it in production, and put your own settings (such as the JWT public key) in the same file and in `.env.example`.
4. Delete `dev-auth.provider.ts` and the `dev-*` tokens once your provider works. Run `npm test` in `legal-backend`: the tests in `test/roles.e2e.test.ts` use a fake `AuthProvider`, so they show exactly what your provider must satisfy.
5. In `frontend`, `src/legal/services/http/client.ts` (or `legal-frontend/src/services/http/client.ts` while that folder exists) function `devToken()` picks a test token from the "Test settings" panel. Replace it with the platform's real token (from its login session) and remove the "Test settings" and "Demo sign-in" switchers from the layout. Set `NEXT_PUBLIC_DEMO_SIGN_IN` to off (it is off by default).

## 3. What `BusinessContext` must provide

```ts
abstract class BusinessContext {
  // The business name, used when the assistant says whose records it used.
  abstract nameOf(businessId: string): Promise<string>;
  // Every business this user owns. Empty for curators and administrators.
  abstract listOwnedBy(userId: string): Promise<BusinessSummary[]>;
  // The business only if this user owns it. null for someone else's AND for one that does not exist.
  abstract findOwned(userId: string, businessId: string): Promise<BusinessSummary | null>;
}
```

`BusinessSummary` (read-only for Legal; field names to be confirmed with a sample JSON):

| Field | Value |
|---|---|
| `businessId` | string, stable |
| `name` | string |
| `type` | `"Food retail"`, `"Services"`, `"Other"` or `null` = unknown |
| `location`, `stage` | strings, or `null` = unknown |
| `registeredOn` | optional date; without it there are no statutory deadlines |
| `classification` | `sells`, `revenueModel`, `employeeCount`, `handlesFood`, `handlesAlcohol`, `importsExports`, `handlesCustomerData` (each may be `null` = unknown) |

Rules Legal relies on:
- `findOwned` must return `null` (not an error) for a business that belongs to another user. Legal then answers 403 "This business is not yours." This is the main protection against one business seeing another's data (`BusinessOwnerGuard`).
- `businessId` values must never change or be reused. Every Legal record carries `businessId`.
- Legal never writes to the business profile.

Steps: create your class `extends BusinessContext`, then replace `MockBusinessContext` in `legal-backend/src/legal/business/business.module.ts`. The routes `GET /api/legal/businesses` and `GET /api/legal/businesses/:id` then serve your data, and the frontend business selector shows it.

## 4. Environment variables (`legal-backend/.env`, see `.env.example`)

| Variable | Meaning | Default |
|---|---|---|
| `PORT` | server port | 4000 |
| `HOST` | listening address (a container needs `0.0.0.0`) | 127.0.0.1 |
| `DATABASE_URL` | PostgreSQL with the pgvector extension | none (required) |
| `REDIS_URL` | Redis (assistant rate limit and indexing queue) | none (required) |
| `AUTH_MODE` | `platform` = real logins only; `dev` also accepts Legal's test tokens on Legal's routes | none (required) |
| `JWT_SECRET` | signs the login tokens, at least 32 characters, only in `.env` | none (required) |
| `JWT_TTL` | how long a login lasts | `12h` |
| `FILE_STORAGE_DIR` | where uploaded files are saved | `storage` |
| `FRONTEND_ORIGINS` | web addresses allowed to call the server (CORS), comma separated | `http://localhost:3000,http://127.0.0.1:3000` |
| `ASSISTANT_PER_MINUTE`, `ASSISTANT_PER_DAY` | questions a person may ask | 10, 100 |
| `LLM_PROVIDER` | `demo`, `gemini` or `openai` | `demo` |
| `GEMINI_API_KEY`, `OPENAI_API_KEY` | only with that provider; only in `.env`, never committed | empty |

`frontend`: `NEXT_PUBLIC_LEGAL_API_MODE` and `NEXT_PUBLIC_LEGAL_API_URL`, with the same meaning as the next two names (see `frontend/.env.example`).

`legal-frontend`: `NEXT_PUBLIC_API_MODE` (`mock` or `http`) and `NEXT_PUBLIC_API_URL` (the Legal server's address, default `http://127.0.0.1:4000`). The old `EVIDENCE_REVIEW` settings no longer exist; remove them if you still have them.

## 5. API prefix, CORS, database, Redis

- **Prefix:** every Legal route starts with `/api/legal` (for example `/api/legal/businesses`). Swagger is at `/api/docs`. `GET /health` has no prefix and no sign-in.
- **CORS:** add the platform's web address to `FRONTEND_ORIGINS`.
- **Database:** PostgreSQL with the `vector` extension (developed against the `pgvector/pgvector:pg17` image). Apply the tables with `npx prisma migrate deploy` in `legal-backend` (latest migration: `20261226120000_accounts`). All modules share this one database; Legal's table names are its own (`LegalSource`, `SourceVersion`, `Evidence`, `AuditEntry`, ...).
- **Redis:** one instance, used for the assistant's per-person rate limit and the search-indexing queue. If Redis is down the assistant refuses to answer (503) rather than run without a limit.
- **Files:** uploads go to `FILE_STORAGE_DIR` (local disk). Production needs S3-compatible storage (decision D11).

## 6. Clash check against the other folders (read-only, nothing was changed there)

| What | Legal | Other folders | Clash? |
|---|---|---|---|
| Backend port | 4000 (default) | `marketing-frontend` calls its own API at `http://localhost:4000` (`src/lib/marketingApi.ts`) | **Yes, if both run on one machine.** Start Legal with another `PORT` (for example 4100) and set `NEXT_PUBLIC_API_URL` in `legal-frontend`. |
| Web port | `next dev` uses 3000 | `frontend`, `MendisMMSS-frontend` use Next's default 3000; `marketing-frontend` is fixed to 3000 | **Yes, if run together.** Run each with its own `-p`. In the main platform Legal is one section, so this only matters while developing separately. Add the chosen address to `FRONTEND_ORIGINS`. |
| API paths | `/api/legal/*`, `/api/docs`, `/health` | marketing uses `/api/plans`, `/api/providers` | No overlap while Legal keeps its `/api/legal` prefix. |
| Database tables | Prisma tables listed above, in database `legal` | no Prisma, SQL or table definitions were found in the three folders | No clash found. |
| Docker ports | dev: Postgres 5433, Redis 6379; demo: 3200 and 4200 | none defined | No clash found. |

## 7. Checklist: what the team lead must provide

- [ ] The platform's login token format and how to verify it (public key or verify endpoint).
- [ ] The platform's role names, and a mapping to `OWNER`, `CURATOR`, `ADMIN`.
- [ ] Who may become `CURATOR` and `ADMIN`, and where those assignments are stored (Legal does not manage roles).
- [ ] A sample JSON for `BusinessSummary` (confirm field names, decision D4) and the way to list a user's businesses.
- [ ] The final web address(es) for `FRONTEND_ORIGINS` and the Legal server's address.
- [ ] A PostgreSQL with pgvector, a Redis, and S3-compatible file storage for production.
- [ ] A decision on which port each service uses while developing together.
- [ ] Supervisor confirmation that official legal sources replace the labelled demo content (decision D12).
