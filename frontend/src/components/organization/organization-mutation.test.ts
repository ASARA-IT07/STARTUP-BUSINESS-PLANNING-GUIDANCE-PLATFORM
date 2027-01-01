import { describe, expect, it, vi } from "vitest";
import {
  runDashboardRefresh,
  runMutationWithRefresh,
} from "./organization-mutation";

describe("organization mutation refresh", () => {
  it("reports write failures without refreshing", async () => {
    const writeError = new Error("write failed");
    const write = vi.fn().mockRejectedValue(writeError);
    const refresh = vi.fn();

    await expect(runMutationWithRefresh(write, refresh)).resolves.toEqual({
      status: "write-failed",
      error: writeError,
    });
    expect(write).toHaveBeenCalledOnce();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("keeps a successful write when refreshing fails", async () => {
    const refreshError = new Error("refresh failed");

    await expect(
      runMutationWithRefresh(
        vi.fn().mockResolvedValue(undefined),
        vi.fn().mockRejectedValue(refreshError),
      ),
    ).resolves.toEqual({ status: "refresh-failed", error: refreshError });
  });

  it("returns refresh failures for retry handling", async () => {
    const refreshError = new Error("offline");
    await expect(
      runDashboardRefresh(() => Promise.reject(refreshError)),
    ).resolves.toEqual({ status: "failed", error: refreshError });
  });
});
