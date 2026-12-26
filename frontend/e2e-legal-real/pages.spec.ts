import { expect, test } from "@playwright/test";
import { open, signIn } from "../e2e-legal/helpers";

// Follows every Legal link each role can reach, so all pages are checked against
// the real server: no refused or failed call, no error on the page.
for (const [role, start] of [
  ["OWNER", ["/legal", "/legal/templates", "/legal/settings"]],
  ["CURATOR", ["/legal/curator", "/legal/settings"]],
  ["ADMIN", ["/legal/review", "/legal/settings"]],
] as const) {
  test(`every page the ${role} can reach loads from the server`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await signIn(page, "a", role);
    const problems: string[] = [];
    let at = "";
    let calls = 0;
    page.on("response", (response) => {
      if (!response.url().includes("/api/legal/")) return;
      calls++;
      // The seeded demo evidence has details but no file, which the page says.
      const noFile =
        response.status() === 404 && response.url().endsWith("/file");
      if (response.status() >= 400 && !noFile)
        problems.push(`${at}: ${response.status()} ${response.url()}`);
    });
    page.on("pageerror", (error) => problems.push(`${at}: ${error.message}`));

    const queue: string[] = [...start];
    // One page of each kind and record is enough; the address without its query names it.
    const seen = new Set(queue);
    while (queue.length > 0) {
      at = queue.shift()!;
      await open(page, at);
      const failed = page
        .locator("main")
        .getByText(/Something went wrong|don't have access|cannot be reached/i);
      if ((await failed.count()) > 0) problems.push(`${at}: shows an error`);
      const links = await page
        .locator('[data-legal] a[href^="/legal"]')
        .evaluateAll((all) => all.map((a) => a.getAttribute("href")!));
      for (const link of links) {
        const address = link.split(/[?#]/)[0];
        if (seen.has(address)) continue;
        seen.add(address);
        queue.push(link);
      }
    }
    expect(problems).toEqual([]);
    expect(calls).toBeGreaterThan(0);
    console.log(`${role}: ${seen.size} pages, ${calls} server calls`);
  });
}
