"use client";

import { useSimulationState } from "@/components/simulation-state";

export function SimulationToggle() {
  const { enabled, canManage, busy, requestChange } = useSimulationState();
  const label = enabled ? "Simulation aktiv" : "Echter Versand aktiv";
  const appearance = enabled
    ? "border-[#D4AF37] bg-[#D4AF37] text-[#1A1A1A]"
    : "border-[#dc2626] bg-[#1A1A1A] text-white";
  const knob = enabled ? "bg-[#1A1A1A]" : "bg-[#dc2626]";
  const track = (
    <span
      className={`flex h-5 w-9 shrink-0 items-center rounded-full px-0.5 ${enabled ? "justify-end bg-[#1A1A1A]/20" : "justify-start bg-white/10"}`}
      aria-hidden="true"
    >
      <span className={`h-4 w-4 rounded-full ${knob}`} />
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
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      disabled={busy}
      onClick={requestChange}
      className={`inline-flex max-w-full shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60 sm:text-sm ${appearance}`}
    >
      {track}
      <span className="truncate">{label}</span>
    </button>
  );
}
