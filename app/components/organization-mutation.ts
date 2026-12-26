export type DashboardRefreshResult =
  | { status: "refreshed" }
  | { status: "failed"; error: unknown };

export type MutationRefreshResult =
  | { status: "write-failed"; error: unknown }
  | { status: "saved" }
  | { status: "refresh-failed"; error: unknown };

export async function runDashboardRefresh(
  refresh: () => Promise<void>,
): Promise<DashboardRefreshResult> {
  try {
    await refresh();
    return { status: "refreshed" };
  } catch (error) {
    return { status: "failed", error };
  }
}

export async function runMutationWithRefresh(
  write: () => Promise<void>,
  refresh: () => Promise<void>,
): Promise<MutationRefreshResult> {
  try {
    await write();
  } catch (error) {
    return { status: "write-failed", error };
  }

  const refreshResult = await runDashboardRefresh(refresh);
  return refreshResult.status === "failed"
    ? { status: "refresh-failed", error: refreshResult.error }
    : { status: "saved" };
}
