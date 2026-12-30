# Legal module in the shared frontend

The real Legal pages (owner, curator, administrator and assistant), moved here from `legal-frontend/`. They replace the earlier prototype. Owner: Akila.

## Where things are

| Path in `frontend/` | What it holds |
|---|---|
| `src/app/legal/` | One small file per address |
| `src/legal/` | All Legal code: screens, services, types, look (`theme.css`) |
| `e2e-legal/`, `e2e-legal-real/` | Browser tests with demo data, and against the real server |

Shared with the team and not copied: `components/sidebar/Sidebar.tsx`, and `lib/onboarding/session.ts` to read who is signed in.

## Run it with the real server (Windows PowerShell)

Docker Desktop must be running. The Marketing module expects its own server on port 4000, so Legal uses 4100.

1. In `backend/.env` set `PORT=4100`. Then:
   ```powershell
   cd C:\Users\TUF\Asara\backend
   npm install
   docker compose up -d --wait
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```
2. In a second terminal:
   ```powershell
   cd C:\Users\TUF\Asara\frontend
   npm install
   Copy-Item .env.example .env.local   # skip if you already have one; add the Legal lines instead
   npm run dev
   ```
3. Open `http://localhost:3000/login`, sign in (demo: `kasun@gmail.com` / `asara1234`), then open `http://localhost:3000/legal`.

Without `.env.local`, Legal shows built-in demo data and needs no server.

## Signing in

- The team's login decides whether someone may open Legal. A visitor is sent to `/login`. Legal never changes that login, sign-up or profile.
- The backend can check real logins, but the login page still keeps accounts in the browser only. Until it uses the backend, Legal sends one of the server's **demo accounts**. Every team account therefore sees the same demo businesses. Do not put real documents in.
- To test the other roles, open **Legal test settings** at the top of a Legal page (`npm run dev` only) and pick the owner, curator or administrator. A production build ignores it and always uses the demo owner, unless `NEXT_PUBLIC_LEGAL_DEMO_SIGN_IN=on` is set for a demo.
- To connect a real login later, follow `docs/WijenayakaWMAN-legal-ai/integration-guide.md`. In this folder only `devToken()` in `src/legal/services/http/client.ts` changes, and the test switchers go.

## Check it

| Command (in `frontend`) | What it does |
|---|---|
| `npm run test:legal` | Legal unit tests |
| `npm run test:legal:e2e` | Legal browser tests with demo data |
| `npm run test:legal:e2e:real` | Legal browser tests with the real server and a throwaway database. Needs the Docker containers and `backend/.env` |

Run the two browser test commands one after the other: both build into `.next-legal-test`.

## Left out on purpose

- **`/legal/dev`** (the component gallery and the sample-data preview) was a developer-only aid in the old `legal-frontend/`. It is **not ported**: it needed a `pageExtensions` change in the shared `next.config.ts`, which would affect the whole team's app. Nothing in the product depends on it.

## Docker demo

`backend/docker-compose.demo.yml` builds this folder with `Dockerfile.legal`. Run `docker compose -f docker-compose.demo.yml up --build` in `backend/`, then open `http://localhost:3200/login` and sign in with the team's demo account. The Legal API is on port 4200 in the demo. (Dockerfile build: not run on this machine yet.)
