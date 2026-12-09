import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/zernio/client", () => ({
  zernioRequest: vi.fn(),
}));

import { zernioRequest } from "@/lib/zernio/client";
import { cleanupExclusiveZernio } from "@/lib/admin/zernio-cleanup";

describe("Zernio account disconnect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ZERNIO_DRY_RUN;
    delete process.env.INSTAGRAM_PROVIDER;
    process.env.ZERNIO_API_KEY = "key";
  });

  it("does not call Zernio while the dry-run is on", async () => {
    process.env.INSTAGRAM_PROVIDER = "zernio";
    process.env.ZERNIO_DRY_RUN = "true";
    const result = await cleanupExclusiveZernio({ accountIds: ["za-solo"], profileIds: ["profile-solo"] });
    expect(result.simulated).toBe(true);
    expect(zernioRequest).not.toHaveBeenCalled();
  });

  it("disconnects an exclusive account and treats 404 as already gone", async () => {
    process.env.ZERNIO_DRY_RUN = "false";
    vi.mocked(zernioRequest)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(Object.assign(new Error("missing"), { code: 404 }));
    const result = await cleanupExclusiveZernio({ accountIds: ["za-1", "za-2"], profileIds: [] });
    expect(zernioRequest).toHaveBeenNthCalledWith(1, expect.objectContaining({ method: "DELETE", path: "/accounts/za-1" }));
    expect(result.disconnectedAccountIds).toEqual(["za-1", "za-2"]);
    expect(result.failed).toEqual([]);
  });
});
