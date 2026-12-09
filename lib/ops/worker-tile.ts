export type WorkerTile =
  | { kind: "inline"; tone: "ok"; title: string; detail: string }
  | { kind: "healthy"; tone: "ok" }
  | { kind: "attention"; tone: "warning" };

/** Inline processing does not run a separate worker, so a missing heartbeat is not a fault. */
export function describeWorkerTile(input: { required: boolean; healthy: boolean }): WorkerTile {
  if (!input.required) {
    return {
      kind: "inline",
      tone: "ok",
      title: "Nicht nötig – läuft direkt",
      detail: "Nachrichten werden sofort verarbeitet",
    };
  }
  if (input.healthy) return { kind: "healthy", tone: "ok" };
  return { kind: "attention", tone: "warning" };
}
