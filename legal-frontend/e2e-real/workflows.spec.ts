import { expect, test, type Page } from "@playwright/test";
import { open, signIn } from "../e2e/helpers";

// The real server decides who someone is by their roles, so each step signs in
// with only the role it needs. The tests share one database and run in order.

const main = (page: Page) => page.locator("main");
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const confirm = (page: Page, name: string) =>
  page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
const as = (page: Page, roles: string, person: "a" | "b" = "a") =>
  signIn(page, person, roles);
const pdf = (name: string) => ({
  name,
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4 demo"),
});

async function submitVersion(page: Page) {
  await button(page, "Submit for review").click();
  await confirm(page, "Submit");
  await expect(main(page).getByText("Structure (locked)")).toBeVisible();
}

async function createAndSubmitSource(page: Page, title: string) {
  await open(page, "/legal/curator/sources/new");
  await main(page)
    .locator('input[type="file"]')
    .setInputFiles(pdf("official.pdf"));
  await main(page).getByLabel("Title").fill(title);
  await main(page)
    .getByLabel("Issuing authority")
    .fill("Demo Authority (fictional)");
  await main(page).getByLabel("Official reference number").fill(title);
  await main(page).getByLabel("Category").fill("Licences");
  await main(page).getByLabel("Effective date").fill("2026-01-01");
  await button(page, "Save source").click();
  await page.waitForURL(/sources\/(?!new)[^/]+$/);
  await button(page, "Versions").click();
  await main(page).getByRole("link", { name: "Version 1" }).click();
  await button(page, "Add section").click();
  await main(page).getByLabel("Number").fill("1");
  await main(page).getByLabel("Heading").fill("Demo sign rule");
  await main(page).getByLabel("Official text").fill("Sample wording only.");
  await button(page, "Save structure").click();
  await submitVersion(page);
}

async function openReview(page: Page, name: RegExp) {
  await open(page, "/legal/review/sources");
  await main(page).getByRole("link", { name }).click();
}

async function approveAndPublish(page: Page) {
  await button(page, "Approve").click();
  await button(page, "Publish").click();
  await confirm(page, "Publish");
  await expect(button(page, "Archive")).toBeVisible();
}

// Returns the address of the record behind a link in a list.
async function addressOf(page: Page, list: string, name: RegExp) {
  await open(page, list);
  const link = main(page).getByRole("link", { name }).first();
  return (await link.getAttribute("href"))!;
}

test("W1 owner goes from the checklist to next steps", async ({ page }) => {
  await as(page, "OWNER");
  await open(page, "/legal/checklist");
  await main(page)
    .getByRole("link", { name: /Display the demo certificate/ })
    .click();
  await button(page, "Confirm complete").click();
  await confirm(page, "Confirm");
  await expect(button(page, "Reopen")).toBeVisible();
  await open(page, "/legal/action-plan");
  await expect(
    main(page).getByText("Submit the demo permit").first(),
  ).toBeVisible();
  await open(page, "/legal/deadlines");
  await expect(
    main(page).getByText("Demo internal check").first(),
  ).toBeVisible();
});

test("W2 curator prepares a source and submits it", async ({ page }) => {
  await as(page, "CURATOR");
  await createAndSubmitSource(page, "Demo Signs Act (fictional)");
});

test("W3 reviewer publishes, but not their own work", async ({ page }) => {
  await as(page, "CURATOR,REVIEWER");
  await createAndSubmitSource(page, "Demo Own Work Act (fictional)");
  await open(page, "/legal/review/sources");
  const own = main(page)
    .getByRole("listitem")
    .filter({ hasText: "Demo Own Work Act" });
  await expect(own).toContainText("You submitted this");
  await expect(own.getByRole("link")).toHaveCount(0);

  await as(page, "REVIEWER");
  await openReview(page, /Demo Signs Act/);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Open official PDF/ }).click();
  expect((await download).suggestedFilename()).toBe("official.pdf");
  await approveAndPublish(page);

  await as(page, "OWNER");
  await open(page, "/legal/knowledge");
  await expect(
    main(page)
      .getByText(/Demo Signs Act/)
      .first(),
  ).toBeVisible();
});

test("W4 evidence is returned, fixed and accepted", async ({ page }) => {
  await as(page, "OWNER");
  const requirement = await addressOf(
    page,
    "/legal/checklist",
    /Hold a demo premises permit/,
  );
  await open(
    page,
    `/legal/evidence/new?requirement=${requirement.split("/").pop()}`,
  );
  await main(page).locator('input[type="file"]').setInputFiles(pdf("scan.pdf"));
  await main(page).getByLabel("Title").fill("Premises scan");
  await button(page, "Save evidence").click();
  await page.waitForURL(/evidence\/(?!new)[^/?]+$/);
  const evidence = new URL(page.url()).pathname;
  const submit = async () => {
    await button(page, "Submit for review").click();
    await confirm(page, "Submit");
    await expect(button(page, "Withdraw")).toBeVisible();
  };
  await submit();

  const openSubmitted = async () => {
    await as(page, "COMPLIANCE_REVIEWER");
    await open(page, "/legal/review/evidence");
    await main(page).getByRole("link", { name: "Premises scan" }).click();
  };
  await openSubmitted();
  await button(page, "Return").click();
  await page.getByRole("dialog").getByRole("textbox").fill("Scan is cut off.");
  await confirm(page, "Return to owner");
  await page.waitForURL(/review\/evidence$/);

  await as(page, "OWNER");
  await open(page, evidence);
  await expect(main(page).getByText("Scan is cut off.").first()).toBeVisible();
  await button(page, "Replace file").click();
  await page
    .getByRole("dialog")
    .locator('input[type="file"]')
    .setInputFiles(pdf("scan-2.pdf"));
  await submit();

  await openSubmitted();
  await button(page, "Accept").click();
  await confirm(page, "Accept");
  await page.waitForURL(/review\/evidence$/);
  await as(page, "OWNER");
  await open(page, requirement);
  await expect(main(page).getByText("Completed").first()).toBeVisible();
});

test("W5 and W6 a new version is returned, then published", async ({
  page,
}) => {
  await as(page, "CURATOR");
  await page.goto(
    await addressOf(
      page,
      "/legal/curator/sources",
      /Demo Business Registration Act/,
    ),
  );
  await button(page, "Versions").click();
  await button(page, "New version").click();
  await page.waitForURL(/versions\/[^/]+$/);
  const version = new URL(page.url()).pathname;
  await main(page)
    .getByLabel("Official text")
    .first()
    .fill("Zebra wording for the demo.");
  // A new version needs its own official file.
  await main(page)
    .locator('input[type="file"]')
    .setInputFiles(pdf("version-3.pdf"));
  await button(page, "Save structure").click();
  await expect(button(page, "Submit for review")).toBeEnabled();
  await submitVersion(page);

  const review = async () => {
    await as(page, "REVIEWER");
    await openReview(page, /Registration Act.*version 3/);
  };
  await review();
  await button(page, "Return").click();
  await page.getByRole("dialog").getByRole("textbox").fill("Check section 1.");
  await confirm(page, "Return version");
  await expect(button(page, "Return")).toHaveCount(0);

  await as(page, "CURATOR");
  await open(page, version);
  await expect(main(page).getByText("Check section 1.")).toBeVisible();
  await submitVersion(page);
  await review();
  await approveAndPublish(page);

  await as(page, "OWNER");
  await open(page, "/legal/checklist");
  await expect(main(page).getByText("Guidance updated").first()).toBeVisible();
  await open(page, "/legal/assistant");
  await main(page).getByLabel("Your question").fill("zebra wording");
  await main(page).getByLabel("Your question").press("Enter");
  await expect(
    main(page)
      .getByText(/Zebra wording/)
      .last(),
  ).toBeVisible();
});

test("W7 assistant cites sources or says Not available", async ({ page }) => {
  await as(page, "OWNER");
  await open(page, "/legal/assistant");
  const box = main(page).getByLabel("Your question");
  await box.fill("How do I register?");
  await box.press("Enter");
  await expect(
    main(page)
      .getByRole("link", { name: /\[1\] Demo/ })
      .first(),
  ).toBeVisible();
  await box.fill("What is the weather today?");
  await box.press("Enter");
  await expect(
    main(page).getByText("Not available", { exact: true }),
  ).toBeVisible();
  // The disclaimer was removed from the assistant (Akila, 20 December 2026):
  // neither a cited answer nor Not available may show one.
  await expect(
    main(page).getByText(/general guidance|legal advice/i),
  ).toHaveCount(0);
});

test("an owner cannot open another owner's evidence", async ({ page }) => {
  await as(page, "OWNER");
  const address = await addressOf(
    page,
    "/legal/evidence",
    /Demo registration certificate/,
  );
  await as(page, "OWNER", "b");
  await open(page, address);
  await expect(main(page).getByText("Evidence not found")).toBeVisible();
  await expect(
    main(page).getByText("Demo registration certificate"),
  ).toHaveCount(0);
});

test("the demo sign-in never keeps the last owner's business", async ({
  page,
}) => {
  await as(page, "OWNER");
  await open(page, "/legal");
  const sidebar = page.getByRole("complementary");
  await expect(sidebar).toContainText("Demo Bakery");
  await page
    .getByLabel("Signed in as")
    .selectOption({ label: "Second business owner" });
  await expect(sidebar).toContainText("Demo Other Shop");
  await expect(sidebar).not.toContainText("Demo Bakery");
});

test("source links show even when the first load of messages is slow", async ({
  page,
}) => {
  await as(page, "OWNER");
  await open(page, "/legal/assistant");
  // The first request is answered late, with what there was before the answer.
  let first = true;
  await page.route(/\/conversations\/[^/]+\/messages$/, async (route) => {
    if (route.request().method() !== "GET" || !first) return route.continue();
    first = false;
    await new Promise((done) => setTimeout(done, 2000));
    await route.fulfill({
      json: [],
      headers: { "access-control-allow-origin": "*" },
    });
  });
  const box = main(page).getByLabel("Your question");
  await box.fill("How do I register?");
  await box.press("Enter");
  await expect(
    main(page)
      .getByRole("link", { name: /\[1\] Demo/ })
      .first(),
  ).toBeVisible();
});

test("W8 owner greets the assistant and tidies conversations", async ({
  page,
}) => {
  await signIn(page);
  await open(page, "/legal/assistant");
  const box = main(page).getByLabel("Your question");
  const say = async (text: string, reply: RegExp) => {
    await box.fill(text);
    // Enter is ignored while the last answer is still being saved.
    await expect(button(page, "Ask")).toBeEnabled();
    await box.press("Enter");
    await expect(
      main(page).getByRole("listitem").getByText(reply),
    ).toBeVisible();
  };
  await say(
    "hiii!! 👋",
    /How can I help with|What would you like to check|Ask me anything about/,
  );
  await say("thanks", /You're welcome|My pleasure|Happy to help/);
  await say("bye", /Goodbye|Bye for now/);
  await expect(main(page).getByText("Not available")).toHaveCount(0);
  await box.fill("hi how do I register?");
  // Enter is ignored while the last answer is still being saved.
  await expect(button(page, "Ask")).toBeEnabled();
  await box.press("Enter");
  // A question after a greeting is searched, so the answer links its source.
  await expect(
    main(page)
      .getByRole("link", { name: /\[1\] Demo/ })
      .first(),
  ).toBeVisible();

  const menu = async (title: string, item: string) => {
    await button(page, `Options for ${title}`).click();
    await page.getByRole("menuitem", { name: item, exact: true }).click();
  };
  await button(page, "Options for hiii!! 👋").press("Enter");
  await expect(page.getByRole("menuitem", { name: "Pin" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button(page, "Options for hiii!! 👋")).toBeFocused();

  await menu("hiii!! 👋", "Pin");
  await expect(
    page.getByRole("region", { name: "Pinned conversations" }),
  ).toContainText("hiii");

  await menu("hiii!! 👋", "Rename");
  const title = page.getByLabel("Conversation title");
  await title.fill("");
  await title.press("Enter");
  await expect(main(page).getByText("1 to 80 characters")).toBeVisible();
  await title.fill("Greeting chat");
  await title.press("Enter");
  await expect(button(page, "Options for Greeting chat")).toBeFocused();

  await menu("Greeting chat", "Archive");
  await confirm(page, "Archive");
  await button(page, "Archived").click();
  await menu("Greeting chat", "Unarchive");
  await button(page, "Chats").click();

  await menu("Greeting chat", "Delete");
  await expect(page.getByRole("dialog")).toContainText("This can't be undone.");
  await confirm(page, "Delete");
  await page.waitForURL(/\/legal\/assistant$/);
  await expect(button(page, "Options for Greeting chat")).toHaveCount(0);
});
