# Nova Legal backend

NestJS server for the Legal module. It checks its database and Redis, publishes an API page, holds the database tables and demo data (B2), checks who is asking (B3), and runs the legal source workflow: write, review, publish, read (B4), gives each business its checklist (B5), stores and reviews evidence (B6a), holds official PDFs and approved templates (B6b), keeps each business's actions, deadlines and reminders (B7), and answers questions from published sources (B8a), with a demo provider by default or with Gemini or OpenAI (B8b). Uploaded files are saved in `storage/`, which is not committed.

## Needs

Node 22.12 or newer, and Docker Desktop (running).

## Run it (Windows PowerShell)

```powershell
cd C:\Users\TUF\Asara\legal-backend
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

Tests use their own database, `legal_test`, which they delete and rebuild on each run.

## Signing in (temporary stand-in)

Send `Authorization: Bearer <token>`. On the API page, press **Authorize** and type the token only. This is **not security**, and the server will not start with it when `NODE_ENV` is `production`.

| Token                  | Who                                               |
| ---------------------- | ------------------------------------------------- |
| `dev-owner`            | Owns the businesses `demo-biz-a` and `demo-biz-b` |
| `dev-other-owner`      | Owns `demo-biz-c`                                 |
| `dev-curator`          | Content curator                                   |
| `dev-reviewer`         | Reviewer                                          |
| `dev-compliance`       | Compliance reviewer                               |
| `dev-curator-reviewer` | Both roles, to try self-approval                  |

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
- If every test fails with "failed to find the runner", your terminal path starts with a lowercase `c:`. Run `cd C:\Users\TUF\Asara\legal-backend` with a capital C.
- `.env` is not committed. A missing or wrong setting stops the server and names it.
- The server answers this PC only (`HOST`), because the sign-in is a stand-in.
- Legal addresses start with `/api/legal`.
