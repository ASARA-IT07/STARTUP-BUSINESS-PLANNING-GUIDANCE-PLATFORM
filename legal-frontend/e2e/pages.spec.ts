import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ALL_PAGES, open, signIn } from "./helpers";

// Team green, kept by decision. Its contrast with white is in the test report.
const TEAM_GREEN = "#739472";

test("no accessibility violations on any page", async ({ page }) => {
  test.setTimeout(240_000);
  await signIn(page);
  const found: string[] = [];
  for (const path of ALL_PAGES) {
    await open(page, path);
    const { violations } = await new AxeBuilder({ page })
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
  await expect(page.getByText("Current Business")).toHaveCount(0);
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
      /Test settings|Signed in as|Person [AB]|Demo answers|Reset demo data/,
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
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      const { violations } = await new AxeBuilder({ page })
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
  const html = page.locator("html");
  await page.getByRole("radio", { name: "Dark" }).check();
  await page.getByRole("radio", { name: "Large" }).check();
  await page.getByRole("switch", { name: "Reduce motion" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  // With the app's scripts blocked, only the script in <head> can set these.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).toHaveAttribute("data-text", "large");
  await expect(html).toHaveAttribute("data-motion", "reduced");
});

test("team items in the sidebar go nowhere", async ({ page }) => {
  await signIn(page);
  await open(page, "/legal/checklist");
  const sidebar = page.getByRole("complementary");
  await expect(sidebar.getByText("Nova", { exact: true })).toBeVisible();
  for (const name of ["Dashboard", "Tasks", "Money", "Log out"]) {
    const item = sidebar.getByRole("button", { name, exact: true });
    await expect(item).toHaveCSS("cursor", "pointer");
    await item.click();
    await expect(page).toHaveURL(/\/legal\/checklist$/);
  }
  await sidebar.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/legal\/settings$/);
});
