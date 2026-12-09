import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Sidebar from "../components/sidebar";

const signOut = vi.fn();

vi.mock("@/lib/auth", () => ({
  signOut: (...args: unknown[]) => signOut(...args),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ refresh: () => undefined, push: () => undefined }),
}));

vi.mock("next/image", () => ({
  default: (props: { alt?: string }) => props.alt ?? null,
}));

describe("sign out", () => {
  beforeEach(() => {
    signOut.mockReset();
  });

  it("signs out through Auth.js and redirects to the login page", async () => {
    const { signOutToLogin } = await import("../lib/auth-sign-out");
    await signOutToLogin();
    expect(signOut).toHaveBeenCalledWith({ redirectTo: "/login" });
  });

  it("shows Abmelden at the bottom of the sidebar", () => {
    const html = renderToStaticMarkup(
      createElement(Sidebar, {
        isOpen: true,
        onClose: () => undefined,
        workspaceName: "passivstrategie",
        workspaces: [{ id: "ws", name: "passivstrategie", role: "OWNER" }],
        activeWorkspaceId: "ws",
        canCreateWorkspace: false,
        isPlatformAdmin: false,
      })
    );
    const button = html.indexOf(">Abmelden<");
    const sponsor = html.indexOf("Supported by");
    expect(button).toBeGreaterThan(sponsor);
    expect(html).toContain("border-[#D4AF37]");
    expect(html).toContain("bg-[#1A1A1A]");
    expect(html).toContain('type="submit"');
  });
});
