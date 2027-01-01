# Nova Legal backend

NestJS server for the Legal module. It checks its database and Redis, publishes an API page, holds the database tables and demo data (B2), checks who is asking (B3), and runs the legal source workflow: write, review, publish, read (B4), gives each business its checklist (B5), stores and reviews evidence (B6a), holds official PDFs and approved templates (B6b), keeps each business's actions, deadlines and reminders (B7), and answers questions from published sources (B8a), with a demo provider by default or with Gemini or OpenAI (B8b). Uploaded files are saved in `storage/`, which is not committed.

## Needs

Node 22.12 or newer, and Docker Desktop (running).

## Run it (Windows PowerShell)

```powershell
cd C:\Users\TUF\Asara\backend
npm install
Copy-Item .env.example .env   # first time only
docker compose up -d --wait
npm run db:migrate            # create or update the tables
npm run db:seed               # add the fictional demo data
npm run dev
```

| Address                          | What it shows                                  |
| -------------------------------- | ---------------------------------------------- |
| `http://localhost:4000/health`   | `ok` with both `up`; status 503 if one is down |
| `http://localhost:4000/api/docs` | The API page (Swagger)                         |

Stop the server with Ctrl+C, and the containers with `docker compose stop`. The database keeps its data.

## The assistant's model

By default `LLM_PROVIDER=demo`: no AI, nothing leaves your PC. To use Gemini, put these in `.env`, then restart:

```
LLM_PROVIDER=gemini
GEMINI_API_KEY=your-own-key
```

Your questions and the published passages are then sent to Google. Never commit a key. `npm run assistant:check` tries the key with made-up text. For OpenAI use `openai` and `OPENAI_API_KEY`.

## Database

| Command              | What it does                                                        |
| -------------------- | ------------------------------------------------------------------- |
| `npm run db:migrate` | Applies the saved migrations and rebuilds the typed client          |
| `npm run db:seed`    | Adds missing demo rows. Safe to repeat; changes and deletes nothing |
| `npm run db:studio`  | Opens the tables in your browser; Ctrl+C to stop                    |

To change a table: edit `prisma/schema.prisma`, then run `npx prisma migrate dev --name what-changed`. If it offers to **reset** the database, stop: that erases its data. Rules Prisma cannot express (checks, triggers, partial indexes) are at the end of the first migration.

Tests use their own databases, `legal_test` and `legal_test_api`, which they delete and rebuild on each run.

## Settings: your own JWT_SECRET

The server signs login tokens with `JWT_SECRET` and refuses the example text. Run this once in this folder; it adds or replaces your secret in `.env` without showing it:

```powershell
node -e "const f=require('fs'),c=require('crypto');let s=f.readFileSync('.env','utf8').replace(/^JWT_(SECRET|TTL)=.*\r?\n?/gm,'').trimEnd();f.writeFileSync('.env',s+'\nJWT_SECRET='+c.randomBytes(32).toString('base64')+'\nJWT_TTL=12h\n')"
```

A new secret signs everyone out.

## Accounts

Code: `src/auth`, `src/users`, `src/me`, `src/onboarding`. Every route needs `Authorization: Bearer <accessToken>` unless marked public.

| Route                                  | What it does                                                                                                                                               |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/signup` (public)       | `{ fullName, email, password, businessName?, region? }` gives 201 `{ accessToken, expiresIn, user }`. Also creates the business. 409 if the email is taken |
| `POST /api/auth/login` (public)        | `{ email, password }` gives 200 `{ accessToken, expiresIn, user }`, or 401                                                                                 |
| `POST /api/auth/logout`                | 204. The frontend deletes its token; the server cannot cancel one yet                                                                                      |
| `GET /api/me`                          | The signed-in user, with `role` and `business: { id, name }`                                                                                               |
| `PATCH /api/me`                        | Any of `{ fullName, email, businessName, phone, region }`; an empty phone or region clears it                                                              |
| `GET /api/me/preferences`              | `{ theme, dashboardLayout }`: the chosen colours `{ brand, accent }` and the dashboard's `{ order, hidden, sizes }`. `null` = the default                  |
| `PATCH /api/me/preferences`            | Either or both of `{ theme, dashboardLayout }`; `null` puts the default back                                                                               |
| `GET /api/me/export`                   | Everything the accounts tables hold about the user, never the password. Legal records are not included yet                                                 |
| `DELETE /api/me`                       | Deletes the account, business, progress and preferences. **Legal records and files of that business are not deleted yet**                                  |
| `GET` / `PUT /api/onboarding/progress` | `{ answers, currentId, completed }`; 404 if nothing is saved yet                                                                                           |

- One business per user; the database enforces it.
- Everyone who signs up is an `OWNER`. No route changes a role: set `CURATOR` or `ADMIN` in the `users` table (`npm run db:studio`).
- `/api/auth` routes allow 10 requests a minute per IP (then 429).
- `npm run db:seed` also adds the demo account `kasun@gmail.com` / `asara1234`, on a local database only.

## Legal's test tokens (temporary)

With `AUTH_MODE=dev`, Legal's addresses also accept the tokens below, next to real logins. No other address does. With `AUTH_MODE=platform` only real logins work. On the API page, press **Authorize** and type the token only. This is **not security**, and the server will not start with `dev` when `NODE_ENV` is `production`.

| Token               | Who                                               |
| ------------------- | ------------------------------------------------- |
| `dev-owner`         | Owns the businesses `demo-biz-a` and `demo-biz-b` |
| `dev-other-owner`   | Owns `demo-biz-c`                                 |
| `dev-curator`       | Content curator                                   |
| `dev-admin`         | System Administrator                              |
| `dev-curator-admin` | Curator and administrator, to try self-approval   |

## Check it

`npm run lint`, `npm run typecheck`, `npm test` (the containers must be running) and `npm run build`.

## Docker demo

Runs the whole module with demo data, separate from your development database:

```powershell
docker compose -f docker-compose.demo.yml up --build -d --wait   # then open http://localhost:3200/legal
docker compose -f docker-compose.demo.yml down                   # add -v to delete the demo's data
```

Local only: the sign-in is a stand-in. See `docs/WijenayakaWMAN-legal-ai/security-checklist.md`.

## Notes

- PostgreSQL is on port **5433**, so it does not clash with a PostgreSQL installed on Windows.
- If every test fails with "failed to find the runner", your terminal path starts with a lowercase `c:`. Run `cd C:\Users\TUF\Asara\backend` with a capital C.
- `.env` is not committed. A missing or wrong setting stops the server and names it.
- The server answers this PC only (`HOST`), because the sign-in is a stand-in.
- Every address starts with `/api`, except `/health`. Legal's start with `/api/legal`.
