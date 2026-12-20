import { expect, type Page } from "@playwright/test";

export const ROLES = "OWNER,CURATOR,REVIEWER,COMPLIANCE_REVIEWER";

// Stands in for sign-in: the same per-tab settings the development switcher writes.
export async function signIn(
  page: Page,
  person: "a" | "b" = "a",
  roles = ROLES,
) {
  if (page.url() === "about:blank") await page.goto("/legal");
  await page.evaluate(
    ([who, what]) => {
      sessionStorage.setItem("legal.dev.person", who);
      sessionStorage.setItem("legal.dev.roles", what);
    },
    [`demo-person-${person}`, roles],
  );
  await page.reload();
}

export const OWNER_PAGES = [
  "/legal",
  "/legal/checklist",
  "/legal/checklist/req-premises",
  "/legal/evidence",
  "/legal/evidence/new",
  "/legal/evidence/evd-a2",
  "/legal/action-plan",
  "/legal/action-plan/export",
  "/legal/deadlines",
  "/legal/knowledge",
  "/legal/knowledge/src-reg",
  "/legal/knowledge/src-reg/provisions/prov-reg-1",
  "/legal/templates",
  "/legal/settings",
  "/legal/assistant",
  "/legal/assistant/conv-demo-biz-a",
];

export const STAFF_PAGES = [
  "/legal/curator",
  "/legal/curator/sources",
  "/legal/curator/sources/new",
  "/legal/curator/sources/src-draft",
  "/legal/curator/sources/src-draft/versions/ver-draft-1",
  "/legal/curator/requirements/new?source=src-draft&version=ver-draft-1",
  "/legal/curator/templates",
  "/legal/curator/reports",
  "/legal/review",
  "/legal/review/sources",
  "/legal/review/sources/ver-waste-1",
  "/legal/review/evidence",
  "/legal/review/audit",
];

export const ALL_PAGES = [...OWNER_PAGES, ...STAFF_PAGES];

// Waits until the page has drawn its heading and finished loading.
export async function open(page: Page, path: string) {
  await page.goto(path);
  await page.locator("main").getByRole("heading").first().waitFor();
  // There can be several placeholders at once, against a real server.
  await expect(page.locator('main [role="status"] .animate-pulse')).toHaveCount(
    0,
    { timeout: 30_000 },
  );
}
