import assert from "node:assert/strict";
import test from "node:test";
import type * as OrganizationMutation from "./organization-mutation";

const {
  mergeCreatedOrganization,
  mergeCreatedOrganizations,
  runDashboardRefresh,
  runMutationWithRefresh,
  runOrganizationCreation,
  selectionHasNotChanged,
} = (await import(
  new URL("./organization-mutation.ts", import.meta.url).href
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

test("returns the created organization when list and dashboard reads succeed", async () => {
  const created = { id: 12, name: "New organization", currency: "LKR" };
  let creates = 0;
  let listReads = 0;
  let dashboardReads = 0;

  const result = await runOrganizationCreation(
    async () => {
      creates += 1;
      return created;
    },
    async () => {
      listReads += 1;
    },
  );
  const dashboardResult = await runDashboardRefresh(async () => {
    dashboardReads += 1;
  });

  assert.deepEqual(result, {
    status: "created",
    organization: created,
    organizationListRefresh: { status: "refreshed" },
  });
  assert.deepEqual(dashboardResult, { status: "refreshed" });
  assert.equal(creates, 1);
  assert.equal(listReads, 1);
  assert.equal(dashboardReads, 1);
});

test("keeps creation successful when the organization-list refresh fails", async () => {
  const created = { id: 13, name: "Recovered organization", currency: "USD" };
  const listError = new Error("organization list unavailable");
  let creates = 0;

  const result = await runOrganizationCreation(
    async () => {
      creates += 1;
      return created;
    },
    async () => {
      throw listError;
    },
  );

  assert.deepEqual(result, {
    status: "created",
    organization: created,
    organizationListRefresh: { status: "failed", error: listError },
  });
  assert.equal(creates, 1);
});

test("keeps creation successful when the selected dashboard refresh fails", async () => {
  const created = { id: 14, name: "Dashboard failure case", currency: "LKR" };
  const dashboardError = new Error("dashboard unavailable");
  let creates = 0;

  const result = await runOrganizationCreation(
    async () => {
      creates += 1;
      return created;
    },
    async () => undefined,
  );
  const dashboardResult = await runDashboardRefresh(async () => {
    throw dashboardError;
  });

  assert.equal(result.status, "created");
  assert.deepEqual(dashboardResult, {
    status: "failed",
    error: dashboardError,
  });
  assert.equal(creates, 1);
});

test("returns a creation failure without attempting organization-list refresh", async () => {
  const createError = new Error("creation rejected");
  let listReads = 0;

  const result = await runOrganizationCreation(
    async () => {
      throw createError;
    },
    async () => {
      listReads += 1;
    },
  );

  assert.deepEqual(result, { status: "creation-failed", error: createError });
  assert.equal(listReads, 0);
});

test("a list retry after successful creation performs reads without another create", async () => {
  const created = { id: 15, name: "Retry case", currency: "LKR" };
  let creates = 0;
  let listReads = 0;

  const result = await runOrganizationCreation(
    async () => {
      creates += 1;
      return created;
    },
    async () => {
      listReads += 1;
      if (listReads === 1) throw new Error("temporary list failure");
    },
  );
  const retryResult = await runDashboardRefresh(async () => {
    listReads += 1;
  });

  assert.equal(result.status, "created");
  assert.deepEqual(retryResult, { status: "refreshed" });
  assert.equal(creates, 1);
  assert.equal(listReads, 2);
});

test("local organization recovery replaces matching IDs instead of adding duplicates", () => {
  const existing = [{ id: 1, name: "Existing", currency: "LKR" }];
  const created = { id: 16, name: "Created organization", currency: "EUR" };

  const recovered = mergeCreatedOrganization(existing, created);
  const recoveredAgain = mergeCreatedOrganization(recovered, created);

  assert.deepEqual(recovered, [
    { id: 1, name: "Existing", currency: "LKR" },
    created,
  ]);
  assert.deepEqual(recoveredAgain, recovered);
  assert.equal(
    recoveredAgain.filter((organization) => organization.id === 16).length,
    1,
  );
});

test("merges multiple locally recovered organizations without duplicates", () => {
  const listed = [{ id: 1, name: "Listed", currency: "LKR" }];
  const recovered = [
    { id: 2, name: "First recovered", currency: "USD" },
    { id: 3, name: "Second recovered", currency: "EUR" },
  ];

  const merged = mergeCreatedOrganizations(listed, recovered);

  assert.deepEqual(merged, [...listed, ...recovered]);
  assert.deepEqual(mergeCreatedOrganizations(merged, recovered), merged);
  assert.equal(new Set(merged.map((organization) => organization.id)).size, 3);
});

test("selection version prevents a pending creation from overriding a newer selection", () => {
  assert.equal(selectionHasNotChanged(4, 4), true);
  assert.equal(selectionHasNotChanged(4, 5), false);
});
