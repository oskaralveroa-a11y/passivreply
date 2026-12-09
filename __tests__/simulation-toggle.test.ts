import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
  usePathname: () => "/dashboard",
}));

import { SimulationStateProvider } from "../components/simulation-state";
import SimulationBanner from "../components/simulation-banner";
import TopBar from "../components/top-bar";
import { patchSimulationMode, REAL_SEND_CONFIRM, simulationClick } from "../lib/simulation-client";

function view(props: {
  enabled: boolean;
  canManage: boolean;
  locked?: boolean;
}) {
  return renderToStaticMarkup(
    createElement(SimulationStateProvider, {
      workspaceId: "ws",
      initialEnabled: props.enabled,
      initialCanManage: props.canManage,
      initialLocked: props.locked ?? false,
      children: createElement(
        "div",
        null,
        createElement(TopBar, {
          onMenuClick: () => undefined,
          instagramUsername: "passivstrategie",
          instagramAccountCount: 1,
        }),
        createElement(SimulationBanner)
      ),
    })
  );
}

describe("header simulation switch", () => {
  it("shows a gold switch for an owner while simulation is on", () => {
    const html = view({ enabled: true, canManage: true });
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain('aria-label="Simulation aktiv"');
    expect(html).toContain("bg-[#D4AF37]");
    expect(html).toContain("Simulationsmodus aktiv");
    expect(html.match(/role="switch"/g)).toHaveLength(1);
  });

  it("shows a distinct live-sending state and no banner", () => {
    const html = view({ enabled: false, canManage: true });
    expect(html).toContain('aria-checked="false"');
    expect(html).toContain('aria-label="Echter Versand aktiv"');
    expect(html).toContain("bg-[#dc2626]");
    expect(html).not.toContain("Simulationsmodus aktiv");
  });

  it("lets members see the state without a switch", () => {
    const html = view({ enabled: true, canManage: false });
    expect(html).toContain('role="status"');
    expect(html).toContain("Simulation aktiv");
    expect(html).not.toContain('role="switch"');
  });

  it("asks before turning simulation off and turns it on directly", () => {
    expect(simulationClick(true)).toBe("confirm");
    expect(simulationClick(false)).toBe("enable");
    expect(REAL_SEND_CONFIRM).toBe(
      "Ab jetzt werden echte Nachrichten an Instagram gesendet. Fortfahren?"
    );
  });

  it("keeps the previous state when the API refuses the role", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ success: false, error: "Forbidden" }), { status: 403 })
    );
    await expect(patchSimulationMode(false, fetchImpl as unknown as typeof fetch)).resolves.toEqual({
      ok: false,
      status: 403,
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/workspace/simulation",
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ enabled: false }) })
    );
  });

  it("returns the saved workspace flag", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ success: true, data: { enabled: false } }), { status: 200 })
    );
    await expect(patchSimulationMode(false, fetchImpl as unknown as typeof fetch)).resolves.toEqual({
      ok: true,
      enabled: false,
    });
  });
});
