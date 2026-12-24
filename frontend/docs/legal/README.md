# ASARA Legal frontend preview

Standalone Next.js App Router frontend built with TypeScript, Tailwind CSS, and
Lucide icons. The application uses browser-local preview data only. It does not
connect to the ASARA backend, a database, or external legal services.

## Run locally

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The root path opens the
Legal overview.

## Validation

```powershell
npm run lint
npm run typecheck
npm run build
```

## Routes

- `/legal/overview` — browser-data summary; empty until preview data exists.
- `/legal/business-profile` — validated profile form saved in this browser.
- `/legal/checklist` — synthetic workflow examples, clearly labeled as
  demonstrations and not legal obligations.
- `/legal/action-plan` — preparation items derived from browser preview data.
- `/legal/deadlines` — clearly separates verified statutory dates from
  synthetic internal preparation dates. No statutory dates are seeded.
- `/legal/documents` — owner evidence metadata review and curator/admin source
  approval and publication workflows, simulated in this browser.
- `/legal/knowledge-base` — published official-source metadata only.
- The floating Legal assistant searches published source metadata only; it is
  not an AI service and does not read owner evidence.
- `/dashboard`, `/tasks`, `/products-and-services`, `/money`, `/marketing`,
  and `/organization` — shared-shell placeholders.

## Preview limitations

- The profile, role preference, document metadata, action statuses, and
  assistant position use versioned `localStorage` keys in this browser.
- The role selector is a presentation-only preview, not authentication,
  authorization, or secure access control. Do not treat it as a privacy
  boundary.
- Selecting a file does not upload or persist file contents. Only its filename
  and entered metadata are stored locally. The filename suggestion is not OCR;
  document text is never read.
- Source approval and publication are simulated locally. They do not prove
  that a source is authentic or current. Verify legal materials with the
  issuing authority or a qualified adviser.
- The checklist examples and internal preparation target are explicitly
  synthetic. They do not represent legal requirements, statutory dates, or
  verified compliance.
- No login, registration, real authentication, backend access, or database
  access is implemented.

## Project structure

- `src/app/` — App Router routes and shared styles.
- `src/components/layout/` — shared dashboard shell, workspace navigation,
  Legal subnavigation, role-preview control, and floating assistant launcher.
- `src/components/legal/` — Legal page workflows and dashboard views.
- `src/components/ui/` — reusable sidebar, navigation, and button components.
- `src/services/mock/` — browser-only persistence and preview workflows.
- `src/services/validation/` — profile and document validation.
- `src/services/adapters/` — explicitly limited filename-only suggestion.
- `src/types/` — typed preview domain models.

All data stays in this browser. Clearing site data removes the preview records.
