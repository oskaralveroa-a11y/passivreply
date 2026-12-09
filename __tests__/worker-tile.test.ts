import { describe, expect, it } from "vitest";
import { describeWorkerTile } from "../lib/ops/worker-tile";

describe("diagnostics worker tile", () => {
  it("stays calm when inline processing does not need a worker", () => {
    expect(describeWorkerTile({ required: false, healthy: false })).toEqual({
      kind: "inline",
      tone: "ok",
      title: "Nicht nötig – läuft direkt",
      detail: "Nachrichten werden sofort verarbeitet",
    });
  });

  it("warns only when a worker is required and silent", () => {
    expect(describeWorkerTile({ required: true, healthy: false }).kind).toBe("attention");
    expect(describeWorkerTile({ required: true, healthy: true }).kind).toBe("healthy");
  });
});
