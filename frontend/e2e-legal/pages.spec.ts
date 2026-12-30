import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ALL_PAGES, open, signIn } from "./helpers";

// Team green, kept by decision. Its contrast with white is in the test report.
const TEAM_GREEN = "#739472";
// The team's sidebar is shared by every module, so it is not checked as a Legal page.
const SHARED_SIDEBAR = "aside";

test("no accessibility violations on any page", async ({ page }) => {
  test.setTimeout(240_000);
  await signIn(page);
  const found: string[] = [];
  for (const path of ALL_PAGES) {
    await open(page, path);
    const { violations } = await new AxeBuilder({ page })
      .exclude(SHARED_SIDEBAR)
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    for (const violation of violations) {
      const nodes = violation.nodes.filter((node) => {
        if (violation.id !== "color-contrast") return true;
        const data = node.any[0]?.data as { fgColor: string; bgColor: string };
        return ![data.fgColor, data.bgColor].includes(TEAM_GREEN);
      });
      for (const node of nodes) {
        found.push(
          `${path} ${violation.id}: ${node.target.join(" ")} ${node.any[0]?.message ?? ""}`,
        );
      }
    }
  }
  expect(found).toEqual([]);
});

for (const width of [375, 768, 1440]) {
  test(`no sideways scroll at ${width}px`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 800 });
    await signIn(page);
    const wide: string[] = [];
    for (const path of ALL_PAGES) {
      await open(page, path);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (extra > 0) wide.push(`${path} +${extra}px`);
    }
    expect(wide).toEqual([]);
  });
}

test("a dialog works from the keyboard and gives focus back", async ({
  page,
}) => {
  await signIn(page);
  await open(page, "/legal/checklist/req-display");
  const confirmButton = page.getByRole("button", { name: "Confirm complete" });
  await confirmButton.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(confirmButton).toBeFocused();
});

test("every page can be tabbed into its content with visible focus", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await signIn(page);
  const stuck: string[] = [];
  for (const path of ALL_PAGES) {
    await open(page, path);
    let reached = false;
    for (let i = 0; i < 60 && !reached; i++) {
      await page.keyboard.press("Tab");
      reached = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null;
        if (!element?.closest("main")) return false;
        const style = getComputedStyle(element);
        return style.outlineStyle !== "none" || style.boxShadow !== "none";
      });
    }
    // A page with nothing to operate has nothing to reach.
    const controls = await page
      .locator("main :is(a[href], button, input, select, textarea):visible")
      .count();
    if (!reached && controls > 0) stuck.push(path);
  }
  expect(stuck).toEqual([]);
});

test("owner pages show the error state with a retry", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.evaluate(() =>
    sessionStorage.setItem("legal.dev.scenario", "error"),
  );
  const missing: string[] = [];
  // A new-item form and a print preview are included: they load data too.
  for (const path of ALL_PAGES) {
    await page.goto(path);
    const shown = await page
      .locator("main")
      .getByText(/Something went wrong|not found/i)
      .first()
      .waitFor({ timeout: 8_000 })
      .then(
        () => true,
        () => false,
      );
    if (!shown) missing.push(path);
  }
  // These only hold an empty form until something is sent.
  // Settings loads nothing from the server.
  const forms = ["/legal/curator/sources/new", "/legal/settings"];
  expect(missing.filter((path) => !forms.includes(path))).toEqual([]);
});

test("a role without access is told so", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page, "a", "OWNER");
  const open403 = page.getByText("You don't have access to this page");
  for (const path of ["/legal/curator", "/legal/review/audit"]) {
    await page.goto(path);
    await expect(open403).toBeVisible();
  }
  await signIn(page, "a", "CURATOR");
  for (const path of ["/legal", "/legal/evidence", "/legal/review"]) {
    await page.goto(path);
    await expect(open403).toBeVisible();
  }
});

test("staff without a business can open their pages", async ({ page }) => {
  await signIn(page, "a", "CURATOR");
  await open(page, "/legal/curator");
  await expect(
    page.getByText("You don't have access to this page"),
  ).toHaveCount(0);
  const sidebar = page.getByRole("complementary");
  await expect(sidebar).toContainText("No business");
  // The shared sidebar's Legal link brings them back to their own area.
  await sidebar.getByRole("link", { name: "Legal", exact: true }).click();
  await expect(page).toHaveURL(/\/legal\/curator$/);
});

test("the development test switches are not in this build", async ({
  page,
}) => {
  await signIn(page);
  await open(page, "/legal/review/sources/ver-waste-1");
  // An approval writes an audit entry, which names who did it.
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Publish", exact: true }),
  ).toBeVisible();
  for (const path of ["/legal", "/legal/review/audit"]) {
    await open(page, path);
    await expect(page.locator("body")).not.toContainText(
      /test settings|Signed in as|Person [AB]|Demo answers|Reset demo data/,
    );
  }
});

for (const width of [375, 1440]) {
  test(`dark mode is readable at ${width}px`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await signIn(page);
    const found: string[] = [];
    for (const path of [
      "/legal",
      "/legal/checklist",
      "/legal/assistant/conv-demo-biz-a",
      "/legal/settings",
    ]) {
      await open(page, path);
      await expect(page.locator("#legal-root")).toHaveAttribute(
        "data-theme",
        "dark",
      );
      const { violations } = await new AxeBuilder({ page })
        .exclude(SHARED_SIDEBAR)
        .withRules(["color-contrast"])
        .analyze();
      for (const node of violations.flatMap((v) => v.nodes))
        found.push(`${path} ${node.target.join(" ")} ${node.any[0]?.message}`);
    }
    expect(found).toEqual([]);
  });
}

test("the chosen look is kept and applied before the page starts", async ({
  page,
}) => {
  await signIn(page);
  await open(page, "/legal/settings");
  const root = page.locator("#legal-root");
  await page.getByRole("radio", { name: "Dark" }).check();
  await page.getByRole("radio", { name: "Large" }).check();
  await page.getByRole("switch", { name: "Reduce motion" }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  // With the app's scripts blocked, only the inline script can set these.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveAttribute("data-text", "large");
  await expect(root).toHaveAttribute("data-motion", "reduced");
});

test("the shared sidebar opens the other modules and comes back", async ({
  page,
}) => {
  await signIn(page);
  await open(page, "/legal/checklist");
  const sidebar = page.getByRole("complementary");
  for (const [name, address] of [
    ["Money", /\/financial-modelling(\/|$)/],
    ["Tasks", /\/tasks$/],
    ["Legal", /\/legal$/],
  ] as const) {
    await sidebar.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(address);
  }
  await expect(
    page.getByRole("navigation", { name: "Legal sections" }),
  ).toBeVisible();
});

test("the Legal look stays on the Legal pages", async ({ page }) => {
  await signIn(page);
  await open(page, "/legal/settings");
  await page.getByRole("radio", { name: "Dark" }).check();
  await page.getByRole("radio", { name: "Large" }).check();
  const rootSize = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  expect(await rootSize()).toBe("18px");
  const sidebar = page.getByRole("complementary");
  await sidebar.getByRole("link", { name: "Tasks", exact: true }).click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page.locator("[data-legal]")).toHaveCount(0);
  expect(await rootSize()).toBe("16px");
  // The placeholder pages' stylesheet is loaded now, and must not recolour Legal.
  await sidebar.getByRole("link", { name: "Legal", exact: true }).click();
  await page.waitForURL(/\/legal$/);
  await page.goto("/legal/settings");
  await page.getByRole("radio", { name: "Light" }).check();
  await sidebar.getByRole("link", { name: "Tasks", exact: true }).click();
  await expect(page).toHaveURL(/\/tasks$/);
  await sidebar.getByRole("link", { name: "Legal", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Legal settings", exact: true }),
  ).toHaveCSS("background-color", "rgb(115, 148, 114)");
});

test("a visitor is sent to the team's login, and can come in with it", async ({
  page,
}) => {
  for (const path of ["/legal", "/legal/evidence", "/legal/curator"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  // The team's own demo account (src/lib/onboarding/account.ts).
  await page.locator('input[name="email"]').fill("kasun@gmail.com");
  await page.locator('input[name="password"]').fill("asara1234");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/questions$/);
  await open(page, "/legal");
  await page
    .getByRole("complementary")
    .getByRole("link", { name: "Log out" })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/legal");
  await expect(page).toHaveURL(/\/login$/);
});

test("the next account in this tab does not inherit the test role", async ({
  page,
}) => {
  await signIn(page, "b", "CURATOR");
  await open(page, "/legal/curator");
  await page.evaluate(() =>
    localStorage.setItem("asara-session", "someone-else@example.com"),
  );
  await open(page, "/legal");
  await expect(page.getByRole("complementary")).toContainText("Demo Bakery");
  expect(
    await page.evaluate(() => sessionStorage.getItem("legal.dev.roles")),
  ).toBeNull();
});
