"use client";

import { useSimulationState } from "@/components/simulation-state";

export function SimulationToggle() {
  const { enabled, canManage, busy, requestChange } = useSimulationState();
  const simulationOn = enabled;
  const label = simulationOn ? "Simulation" : "LIVE";
  const detail = simulationOn ? "Simulation aktiv" : "Echter Versand aktiv";
  const appearance = simulationOn
    ? "border-[#D4AF37] bg-[#D4AF37] text-[#1A1A1A]"
    : "border-[#16a34a] bg-[#14532d] text-white";
  const knob = simulationOn ? "bg-[#1A1A1A]" : "bg-white";
  const track = simulationOn ? (
    <span
      className="flex h-5 w-9 shrink-0 items-center justify-end rounded-full bg-[#1A1A1A]/20 px-0.5"
      aria-hidden="true"
    >
      <span className={`h-4 w-4 rounded-full ${knob}`} />
    </span>
  ) : (
    <span
      className="inline-flex h-5 items-center rounded-full bg-white/15 px-1.5 text-[10px] font-bold tracking-wide"
      aria-hidden="true"
    >
      AN
    </span>
  );

  if (!canManage) {
    return (
      <p
        role="status"
        className={`inline-flex max-w-full shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-semibold sm:text-sm ${appearance}`}
      >
        {track}
        <span className="truncate">{label}</span>
      </p>
    );
  }

  return (
    <button
      type="button"
      role={simulationOn ? "switch" : "status"}
      aria-checked={simulationOn ? true : undefined}
      aria-label={detail}
      disabled={busy}
      onClick={requestChange}
      className={`inline-flex max-w-full shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60 sm:text-sm ${appearance}`}
    >
      {track}
      <span className="truncate">{label}</span>
    </button>
  );
}
