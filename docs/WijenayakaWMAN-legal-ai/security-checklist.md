# Nova Legal: security check (OWASP Top 10, 2021)

20 December 2026. This covers the Legal module only (`backend/src/legal/`, `frontend/src/legal/`). It is a review by the developer with automated tests, not a penetration test.

**Verdict: suitable for a local demo with fictional data. Not ready for a public server or real business data.** The reasons are under "Before any real use".

"Tested" means an automated test fails if it breaks. "Read" means the code was looked at and no test proves it.

| Risk | What protects it | How checked |
|---|---|---|
| A01 Broken access control | Every address checks sign-in, then role, then business ownership. Records are looked up by id **and** business. Nobody approves their own submission. Curators cannot see evidence | Tested: `test/security.e2e.test.ts` calls every address without a token, with another owner and with wrong roles; other tests cover records of another business, self-approval and evidence |
| A02 Cryptographic failures | No passwords are stored. Download links are signed (HMAC-SHA256), last 5 minutes and end when the server restarts | Tested (`file-links.test.ts`). Gaps: no HTTPS; files and database are not encrypted on disk |
| A03 Injection | Database calls go through Prisma, and the hand-written queries pass values as parameters. Input is checked with Zod. Stored file names are generated, never taken from the upload. React escapes text | Read; input rules are tested. The official web address accepts only `http` and `https` |
| A03 Prompt injection (assistant) | The model gets only the question and published passages, and has no tools. Citations that match nothing are removed, and an answer calling a business compliant is withheld | Tested with a fake model. A word filter cannot catch every wording |
| A04 Insecure design | Review before publishing; uploading never completes a requirement; the assistant is limited to 10 questions a minute and 100 a day | Tested. Gap: other addresses have no request limit |
| A05 Misconfiguration | Security headers on both apps; only the listed web addresses may call the server; the server answers this PC only; `.env` is not committed or copied into Docker images | Headers and origins tested for the server; page headers read and seen in the demo. The API description page `/api/docs` is open to anyone who can reach the server |
| A06 Vulnerable components | `npm audit` reports 0 in both apps (20 December 2026), with fixed versions of `effect` and `minimatch` forced in the backend's `package.json` | Run. Docker images follow moving tags, so they are not pinned |
| A07 Sign-in failures | **None.** Sign-in is a stand-in: anyone who can reach the server can be any user. The server refuses it when `NODE_ENV` is `production` | Tested that production refuses it |
| A08 Integrity failures | Package versions are locked; a file's contents must match its type | Tested. Gap: no virus scan |
| A09 Logging and monitoring | Publishing actions and every evidence view are logged. Start-up errors name a wrong setting, never its value | Tested. Gaps: refused requests are not logged, and nothing raises an alert |
| A10 Server-side request forgery | The server never fetches an address a user typed. It calls only the chosen model provider | Read |

## Before any real use
1. Real sign-in from the team (the biggest gap).
2. HTTPS, and a database password that is not the demo one.
3. A virus scan for uploads.
4. A rule for how long evidence and conversations are kept, and how they are deleted (blueprint gap G7).
5. Backups.
6. Request limits on all addresses, and logging of refused requests.
7. Check the model provider's terms before real users' questions are sent to it.
8. Close or protect `/api/docs`.

## To watch
- The database library warns `Calling client.query() when the client is already executing a query`. It comes from inside Prisma's adapter and does no harm with `pg` 8. Check it before upgrading `pg` to 9.
- When Prisma itself ships a fixed `effect`, remove the override.
