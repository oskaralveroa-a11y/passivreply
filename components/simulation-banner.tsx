"use client";

import { useSimulationState } from "@/components/simulation-state";

export default function SimulationBanner() {
  const { enabled, lockedByEnv } = useSimulationState();
  if (!enabled && !lockedByEnv) return null;
  return (
    <p className="rounded border border-[#D4AF37] bg-[#1A1A1A] px-4 py-3 text-sm font-medium text-[#D4AF37]">
      Simulationsmodus aktiv – es werden keine echten DMs verschickt
    </p>
  );
}
