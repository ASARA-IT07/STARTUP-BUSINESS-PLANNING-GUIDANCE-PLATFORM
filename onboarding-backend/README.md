# ASARA Onboarding backend

The server for the onboarding module (owner: Mendis MMSS): accounts, businesses,
questionnaire progress and each user's preferences (colour theme, dashboard layout).
Other modules refer to its users and businesses by id.

NestJS 12 · Prisma 7 · PostgreSQL 17 · Zod. Runs on **http://127.0.0.1:4100**.

## First-time setup (macOS, run in `onboarding-backend/`)

```bash
cp .env.example .env
npm install                      # also runs "prisma generate"

# Start the database (Docker). With the compose plugin:
docker compose up -d --wait
# ...or without it:
docker run -d --name onboarding-postgres \
  -e POSTGRES_USER=onboarding -e POSTGRES_PASSWORD=onboarding_local_only -e POSTGRES_DB=onboarding \
  -p 127.0.0.1:5434:5432 -v onboarding-postgres-data:/var/lib/postgresql/data \
  --restart unless-stopped postgres:17

npm run db:deploy                # create the tables
npm run start:dev                # server with auto-restart
```

Check it: open http://127.0.0.1:4100/health, which shows `{"status":"ok","database":"ok"}`.

## Everyday commands

| Command | What it does |
|---|---|
| `npm run start:dev` | Run the server, restarting on every save |
| `npm run db:migrate -- --name <what-changed>` | After editing `prisma/schema.prisma`: make and apply a migration |
| `npm run db:studio` | Browse and edit the tables in the browser |
| `npm run typecheck` / `npm run lint` | Check the code |
| `npm run test:e2e` | End-to-end tests (needs the database running) |

## Ports

| | Port |
|---|---|
| This server | 4100 |
| Its database | 5434 |
| frontend | 3000 |
| legal-backend / its database | 4000 / 5433 |
| backend (shared) | 8000 |

## Tables (`prisma/schema.prisma`)

| Table | Holds | Replaces in the frontend (`src/lib/onboarding`) |
|---|---|---|
| `users` | email, password hash, name, phone, region | `asara-accounts`, `asara-user` |
| `businesses` | each user's business(es) | `user.businessName` |
| `onboarding_progress` | answers, current question, completed time | `asara-onboarding` |
| `user_preferences` | colour theme, dashboard block order | (new) |

## Layout

```
prisma/schema.prisma        the tables
prisma/migrations/          the SQL that creates them (committed)
src/main.ts                 starts the server (port, CORS)
src/app.module.ts           root module
src/config/                 reads and checks .env
src/database/               PrismaService: the typed database client
src/health/                 GET /health
src/generated/              made by "prisma generate" (not committed)
```

## Endpoints

Every route needs `Authorization: Bearer <accessToken>` unless marked public.

| Route | | What it does |
|---|---|---|
| `GET /health` | public | Server and database status |
| `POST /auth/signup` | public | `{ fullName, email, password, businessName?, region? }` → 201 `{ accessToken, expiresIn, user }`. Also creates the business and default preferences. 409 if the email is taken |
| `POST /auth/login` | public | `{ email, password }` → 200 `{ accessToken, expiresIn, user }`, or 401 "Wrong email or password" |
| `POST /auth/logout` | | 204. The frontend deletes its token (tokens can't be cancelled on the server yet) |
| `GET /me` | | The signed-in user |

- Passwords are hashed with scrypt; a wrong password and an unknown email get the same answer in the same time.
- Tokens are JWTs (HS256) signed with `JWT_SECRET`, valid for `JWT_TTL` (12h). The token's `sub` is the user id: teammates' backends can check tokens with the same secret.
- The `/auth` routes allow 10 requests a minute per IP (then 429).
- No refresh tokens yet: after 12 hours the user logs in again.

## Still to build

1. ~~Auth: sign up, log in, log out, the signed-in user~~ (done)
2. Onboarding progress: `GET/PUT /onboarding/progress`
3. Business and preferences: `GET/PUT /business`, `GET/PUT /me/preferences`
4. Switch `frontend/src/lib/onboarding` from localStorage to these endpoints
