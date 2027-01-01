import { describe, expect, it } from "vitest";
import { zurichMonthStart } from "../lib/billing/month";
import { formatClickMetric, formatCtrMetric } from "../lib/tracking/display";

describe("usage month in Europe/Zurich", () => {
  it("starts December 2026 at Zurich midnight, not server local midnight", () => {
    const start = zurichMonthStart(new Date("2026-12-30T15:00:00.000Z"));
    expect(start.toISOString()).toBe("2026-11-30T23:00:00.000Z");
  });

  it("keeps a 30 December send inside the December Zurich month", () => {
    const start = zurichMonthStart(new Date("2026-12-31T10:00:00.000Z"));
    const sent = new Date("2026-12-30T12:00:00.000Z");
    expect(sent.getTime()).toBeGreaterThanOrEqual(start.getTime());
  });
});

describe("unavailable click metrics", () => {
  it("does not render a missing click count as zero", () => {
    expect(formatClickMetric(null, false)).toBe("nicht verfügbar");
    expect(formatCtrMetric(null, false)).toBe("nicht verfügbar");
    expect(formatClickMetric(0, true)).toBe("0");
  });
});
