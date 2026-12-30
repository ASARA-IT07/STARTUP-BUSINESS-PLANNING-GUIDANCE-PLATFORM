import { test, expect } from "@playwright/test";

test.describe("Marketing Planning: Create Plan -> Browse Providers", () => {
  test("founder completes 3-step plan setup and browses providers modal", async ({
    page,
  }) => {
    await page.goto("/marketing");

    // Step 1: Vision & mission
    await expect(page.getByText("Vision & mission")).toBeVisible();
    await page.getByRole("button", { name: /Continue/i }).click();

    // Step 2: Target customers
    await expect(page.getByText("Target customers")).toBeVisible();
    await page.getByRole("button", { name: /Continue/i }).click();

    // Step 3: Monthly budget -> Go to plan
    await expect(page.getByText("Monthly budget")).toBeVisible();
    await page.getByRole("button", { name: /Go to plan/i }).click();

    // Dashboard: Marketing action plan & Recommended service providers
    await expect(
      page.getByRole("heading", { name: /Marketing action plan/i })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Recommended service providers/i })
    ).toBeVisible();

    // Open Browse providers modal
    await page.getByRole("button", { name: /Browse providers/i }).click();
    const dialog = page.getByRole("dialog", {
      name: /Browse service providers/i,
    });
    await expect(dialog).toBeVisible();

    // Filter providers
    await dialog.getByLabel(/Search/i).fill("Apex");
    await expect(dialog.getByText("Apex Digital Marketing")).toBeVisible();

    // Open provider profile modal
    await dialog.getByRole("button", { name: /^View$/i }).first().click();
    await expect(
      page.getByRole("dialog", { name: /Provider profile/i })
    ).toBeVisible();
  });
});
