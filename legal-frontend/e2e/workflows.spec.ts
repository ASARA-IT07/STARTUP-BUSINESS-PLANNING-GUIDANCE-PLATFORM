import { expect, test, type Page } from "@playwright/test";
import { open, signIn } from "./helpers";

const main = (page: Page) => page.locator("main");
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const confirm = (page: Page, name: string) =>
  page.getByRole("dialog").getByRole("button", { name, exact: true }).click();

const approveAndPublish = async (page: Page) => {
  await button(page, "Approve").click();
  await button(page, "Publish").click();
  await confirm(page, "Publish");
  await expect(button(page, "Archive")).toBeVisible();
};

test("W1 owner goes from the checklist to next steps", async ({ page }) => {
  await signIn(page);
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
  await signIn(page);
  await open(page, "/legal/curator/sources/new");
  await main(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name: "signs.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("demo"),
    });
  await main(page).getByLabel("Title").fill("Demo Signs Act (fictional)");
  await main(page)
    .getByLabel("Issuing authority")
    .fill("Demo Authority (fictional)");
  await main(page).getByLabel("Official reference number").fill("DEMO-signs");
  await main(page).getByLabel("Category").fill("Licences");
  await main(page).getByLabel("Effective date").fill("2026-01-01");
  await button(page, "Save source").click();
  await page.waitForURL(/sources\/src-(?!new)/);
  await button(page, "Versions").click();
  await main(page).getByRole("link", { name: "Version 1" }).click();
  await button(page, "Add section").click();
  await main(page).getByLabel("Number").fill("1");
  await main(page).getByLabel("Heading").fill("Demo sign rule");
  await main(page).getByLabel("Official text").fill("Sample wording only.");
  await button(page, "Save structure").click();
  await expect(button(page, "Submit for review")).toBeEnabled();
  await button(page, "Submit for review").click();
  await confirm(page, "Submit");
  await expect(main(page).getByText("Structure (locked)")).toBeVisible();
});

test("W3 reviewer publishes, but not their own work", async ({ page }) => {
  await signIn(page, "b");
  await open(page, "/legal/review/sources/ver-waste-1");
  await expect(
    main(page).getByText("You submitted this, so someone else"),
  ).toBeVisible();
  await expect(button(page, "Approve")).toHaveCount(0);
  await signIn(page, "a");
  await open(page, "/legal/review/sources/ver-waste-1");
  await approveAndPublish(page);
  await open(page, "/legal/knowledge");
  await expect(
    main(page)
      .getByText(/Demo Waste Rules/)
      .first(),
  ).toBeVisible();
});

test("W4 evidence is returned, fixed and accepted", async ({ page }) => {
  const pdf = {
    name: "scan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 demo"),
  };
  await signIn(page);
  await open(page, "/legal/evidence/new?requirement=req-premises");
  await main(page).locator('input[type="file"]').setInputFiles(pdf);
  await main(page).getByLabel("Title").fill("Premises scan");
  await button(page, "Save evidence").click();
  await page.waitForURL(/evidence\/evd-/);
  const evidence = new URL(page.url()).pathname;
  const submit = async () => {
    await button(page, "Submit for review").click();
    await confirm(page, "Submit");
    await expect(button(page, "Withdraw")).toBeVisible();
  };
  await submit();

  await signIn(page, "b");
  await open(page, "/legal/review/evidence");
  await main(page).getByRole("link", { name: "Premises scan" }).click();
  await button(page, "Return").click();
  await page.getByRole("dialog").getByRole("textbox").fill("Scan is cut off.");
  await confirm(page, "Return to owner");
  await page.waitForURL(/review\/evidence$/);

  await signIn(page, "a");
  await open(page, evidence);
  await expect(main(page).getByText("Scan is cut off.").first()).toBeVisible();
  await button(page, "Replace file").click();
  await page
    .getByRole("dialog")
    .locator('input[type="file"]')
    .setInputFiles(pdf);
  await submit();

  await signIn(page, "b");
  await open(page, "/legal/review/evidence");
  await main(page).getByRole("link", { name: "Premises scan" }).click();
  await button(page, "Accept").click();
  await confirm(page, "Accept");
  await page.waitForURL(/review\/evidence$/);
  await open(page, "/legal/checklist/req-premises");
  await expect(main(page).getByText("Completed").first()).toBeVisible();
});

test("W5 and W6 a new version is returned, then published", async ({
  page,
}) => {
  await signIn(page, "b");
  await open(page, "/legal/curator/sources/src-reg");
  await button(page, "Versions").click();
  await button(page, "New version").click();
  await page.waitForURL(/versions\/ver-/);
  const version = new URL(page.url()).pathname;
  await main(page)
    .getByLabel("Official text")
    .first()
    .fill("Zebra wording for the demo.");
  await button(page, "Save structure").click();
  await expect(button(page, "Submit for review")).toBeEnabled();
  const submit = async () => {
    await button(page, "Submit for review").click();
    await confirm(page, "Submit");
    await expect(main(page).getByText("Structure (locked)")).toBeVisible();
  };
  await submit();

  const review = async () => {
    await signIn(page, "a");
    await open(page, "/legal/review/sources");
    await main(page)
      .getByRole("link", { name: /Registration Act.*version 3/ })
      .click();
  };
  await review();
  await button(page, "Return").click();
  await page.getByRole("dialog").getByRole("textbox").fill("Check section 1.");
  await confirm(page, "Return version");
  await expect(button(page, "Return")).toHaveCount(0);

  await signIn(page, "b");
  await open(page, version);
  await expect(main(page).getByText("Check section 1.")).toBeVisible();
  await submit();
  await review();
  await approveAndPublish(page);

  await open(page, "/legal/knowledge/src-reg");
  await expect(main(page).getByText("Current").first()).toBeVisible();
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
  await signIn(page);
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
