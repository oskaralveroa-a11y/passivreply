export const REAL_SEND_CONFIRM =
  "Ab jetzt werden echte Nachrichten an Instagram gesendet. Fortfahren?";

export type SimulationPatch =
  | { ok: true; enabled: boolean }
  | { ok: false; status: number };

/** Same endpoint as the settings switch. A 403 leaves the workspace unchanged. */
export async function patchSimulationMode(
  enabled: boolean,
  fetchImpl: typeof fetch = fetch
): Promise<SimulationPatch> {
  const response = await fetchImpl("/api/workspace/simulation", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success || typeof payload.data?.enabled !== "boolean") {
    return { ok: false, status: response.status };
  }
  return { ok: true, enabled: payload.data.enabled };
}

/** Simulation on needs a confirmation before real sending. Turning it back on does not. */
export function simulationClick(enabled: boolean): "confirm" | "enable" {
  return enabled ? "confirm" : "enable";
}
