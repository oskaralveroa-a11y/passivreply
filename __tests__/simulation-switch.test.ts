import { beforeEach, describe, expect, it, vi } from "vitest";

const { update, state } = vi.hoisted(() => ({
  update: vi.fn(async ({ data }: { data: { simulationMode: boolean } }) => ({
    simulationMode: data.simulationMode,
  })),
  state: { role: "MEMBER" as string },
}));

vi.mock("@/lib/db/client", () => ({
  prisma: { workspace: { update } },
}));

vi.mock("@/lib/workspace-access", () => ({
  getCurrentWorkspaceContext: async () => {
    if (state.role === "none") return null;
    return {
      userId: "user",
      workspaceId: "ws",
      role: state.role,
      workspace: { id: "ws", simulationMode: true },
    };
  },
  canManageWorkspace: (role: string) => role === "OWNER" || role === "ADMIN",
}));

import { PATCH } from "../app/api/workspace/simulation/route";
import { decideRegistration, isInviteOnlyRegistration } from "../lib/registration-policy";
import { pickActiveMembership } from "../lib/workspace-policy";

function patch(enabled: boolean) {
  return PATCH(
    new Request("http://localhost/api/workspace/simulation", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    })
  );
}

describe("simulation switch", () => {
  beforeEach(() => {
    update.mockClear();
    state.role = "MEMBER";
  });

  it("rejects members and viewers", async () => {
    expect((await patch(false)).status).toBe(403);
    state.role = "VIEWER";
    expect((await patch(false)).status).toBe(403);
    expect(update).not.toHaveBeenCalled();
  });

  it("lets an owner turn simulation off and an admin turn it on", async () => {
    state.role = "OWNER";
    const off = await patch(false);
    expect(off.status).toBe(200);
    expect(update).toHaveBeenCalledWith({
      where: { id: "ws" },
      data: { simulationMode: false },
      select: { simulationMode: true },
    });

    state.role = "ADMIN";
    const on = await patch(true);
    expect(on.status).toBe(200);
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { simulationMode: true } })
    );
  });

  it("rejects a signed-out caller", async () => {
    state.role = "none";
    expect((await patch(false)).status).toBe(401);
  });
});

describe("open registration stays inside the caller's own workspace", () => {
  it("allows a new user when invitations are off and ignores a foreign workspace id", () => {
    expect(isInviteOnlyRegistration("false")).toBe(false);
    expect(isInviteOnlyRegistration(undefined)).toBe(true);
    expect(
      decideRegistration({
        email: "neu@example.com",
        passesAllowlist: true,
        inviteOnly: false,
        isExistingUser: false,
        hasValidInvite: false,
        isPlatformOwner: false,
      })
    ).toBe("allow");
    expect(pickActiveMembership([{ workspaceId: "own" }], "someone-elses")?.workspaceId).toBe("own");
  });
});
