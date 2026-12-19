# Nova Legal: test report

## Whole module, 20 December 2026
| Check | Result |
|---|---|
| Backend tests (with the test database and Redis) | 146 of 146 pass |
| Frontend unit tests | 112 of 112 pass |
| Browser tests, mock data (Edge, Firefox, WebKit) | 28 of 28 pass |
| Browser tests, real server (Edge) | 9 of 9 pass |
| Lint, type checks, builds in both apps | Pass |
| `npm audit` in both apps | 0 vulnerabilities |
| Docker demo | Built, started and clicked through in Edge by script |

Not tested: the real Gemini or OpenAI models inside Docker, a real phone, a screen reader, load, and a penetration test. See `security-checklist.md`.

The section below is the earlier frontend-only report; its statements about there being no backend are out of date.

## Frontend only, 19 December 2026

19 December 2026, Windows 11, mock data.

## Results
| Check | Result |
|---|---|
| Lint, type check, production build | Pass |
| Unit tests (Vitest) | 99 of 99 pass |
| Browser tests, Chromium engine (run in Microsoft Edge) | 15 of 15 pass |
| Browser tests, Firefox and WebKit (workflows) | 12 of 12 pass (6 each) |

## What the browser tests cover
- Workflows W1 to W7 (W5 and W6 together).
- Automated accessibility scan (axe, WCAG 2.1 A and AA rules) of 28 pages.
- No sideways scrolling on those pages at 375, 768 and 1440 px.
- A dialog opens with Enter, closes with Escape and returns focus.
- Each page with controls can be reached with Tab, with a visible focus mark.
- Error state on each page that loads data, and the no-permission message for the wrong role.
- The development test switches and names do not appear in a production build.

A normal production build was also checked by hand (script): stored role, business, Demo answers, evidence review and assistant-down values were ignored. A unit test covers this, including the demo person. The browser tests themselves run a test build that obeys them.

## Fixed in F11
- Review home showed dashes instead of an error when loading failed.
- A production build obeyed stored test values, so a visitor could give themselves any role; a normal build now ignores them.
- The audit log showed the test name "Person A" in a production build; it now reads "Demo user".
- The grey "Current business" label was slightly below the contrast standard (4.39:1); darkened one shade.

## Known contrast exception (kept by decision)
White text on the team green `#739472` is about **3.4:1**. The standard for normal-size text is 4.5:1 (3:1 for large text and icons). It affects the current business card, the selected menu item and the selected tab. Akila chose to keep the team colour (19 December 2026). The scan ignores only contrast findings that involve this colour. If the team changes the colour, `#436E58` from the same palette would pass.

## Not tested
- A real screen reader, a real phone and touch dragging.
- Loading states (they exist, but no test asserts them) and empty states on each page.
- Keyboard completion of every task from start to finish.
- The print window used for PDF export.
- Image and PDF previews, and drag-and-drop upload.
- Playwright's own Chromium build (Edge was used instead).
- The `http` mode: there is no backend yet.
- Security: there is no sign-in, and roles are checked only in the interface.

## Manual checklist
**Screen reader** (Windows Narrator: Ctrl + Windows + Enter)
1. On the checklist, are each requirement's name and status read?
2. In "Add evidence", is every field's label read, and are errors announced?
3. In the assistant, is a new answer announced?

**Real phone** (375 px wide or so)
1. Open the menu, move between areas and close it.
2. Drag the assistant button; check it does not cover anything important.
3. Upload a photo as evidence.
