import { describe, expect, it } from "vitest";
import {
  canCreateAdditionalWorkspace,
  normalizeWorkspaceName,
  pickActiveMembership,
  workspaceNameForNewUser,
} from "../lib/workspace-policy";

describe("workspace names", () => {
  it("uses DEFAULT_WORKSPACE_NAME only for the platform owner", () => {
    expect(
      workspaceNameForNewUser({
        email: "oskar.alver.oa@gmail.com",
        isPlatformOwner: true,
        defaultName: "passivstrategie",
      })
    ).toBe("passivstrategie");
    expect(
      workspaceNameForNewUser({
        email: "gast@example.com",
        isPlatformOwner: false,
        defaultName: "passivstrategie",
      })
    ).toBe("gast's workspace");
    expect(
      workspaceNameForNewUser({
        email: "oskar.alver.oa@gmail.com",
        isPlatformOwner: true,
        defaultName: "  ",
      })
    ).toBe("oskar.alver.oa's workspace");
  });

  it("rejects blank and oversized names", () => {
    expect(normalizeWorkspaceName("  Passivstrategie  ")).toBe("Passivstrategie");
    expect(normalizeWorkspaceName("")).toBeNull();
    expect(normalizeWorkspaceName("a".repeat(81))).toBeNull();
  });
});

describe("workspace access policy", () => {
  it("lets only a platform admin create another workspace", () => {
    expect(canCreateAdditionalWorkspace("PLATFORM_ADMIN")).toBe(true);
    expect(canCreateAdditionalWorkspace("NONE")).toBe(false);
    expect(canCreateAdditionalWorkspace("OWNER")).toBe(false);
  });

  it("switches only to a workspace the user belongs to", () => {
    const memberships = [
      { workspaceId: "first", name: "passivstrategie" },
      { workspaceId: "second", name: "kunde" },
    ];
    expect(pickActiveMembership(memberships, "second")?.workspaceId).toBe("second");
    expect(pickActiveMembership(memberships, "foreign")?.workspaceId).toBe("first");
    expect(pickActiveMembership(memberships, null)?.workspaceId).toBe("first");
  });
});
