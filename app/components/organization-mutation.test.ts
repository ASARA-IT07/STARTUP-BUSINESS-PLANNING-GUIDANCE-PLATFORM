import assert from "node:assert/strict";
import test from "node:test";
import type * as OrganizationMutation from "./organization-mutation";

const { runDashboardRefresh, runMutationWithRefresh } = (await import(
  new URL("./organization-mutation.ts", import.meta.url).href,
)) as typeof OrganizationMutation;

test("returns saved after a successful write and dashboard refresh", async () => {
  let writes = 0;
  let refreshes = 0;

  const result = await runMutationWithRefresh(
    async () => {
      writes += 1;
    },
    async () => {
      refreshes += 1;
    },
  );

  assert.deepEqual(result, { status: "saved" });
  assert.equal(writes, 1);
  assert.equal(refreshes, 1);
});

test("keeps a successful write successful when dashboard refresh fails", async () => {
  const refreshError = new Error("dashboard is unavailable");
  let writes = 0;

  const result = await runMutationWithRefresh(
    async () => {
      writes += 1;
    },
    async () => {
      throw refreshError;
    },
  );

  assert.deepEqual(result, { status: "refresh-failed", error: refreshError });
  assert.equal(writes, 1);
});

test("does not refresh when the write fails", async () => {
  const writeError = new Error("write rejected");
  let writes = 0;
  let refreshes = 0;

  const result = await runMutationWithRefresh(
    async () => {
      writes += 1;
      throw writeError;
    },
    async () => {
      refreshes += 1;
    },
  );

  assert.deepEqual(result, { status: "write-failed", error: writeError });
  assert.equal(writes, 1);
  assert.equal(refreshes, 0);
});

test("refresh retry runs the read callback without repeating the write", async () => {
  let writes = 0;
  let reads = 0;

  const firstResult = await runMutationWithRefresh(
    async () => {
      writes += 1;
    },
    async () => {
      reads += 1;
      throw new Error("temporary dashboard failure");
    },
  );
  const retryResult = await runDashboardRefresh(async () => {
    reads += 1;
  });

  assert.equal(firstResult.status, "refresh-failed");
  assert.deepEqual(retryResult, { status: "refreshed" });
  assert.equal(writes, 1);
  assert.equal(reads, 2);
});
